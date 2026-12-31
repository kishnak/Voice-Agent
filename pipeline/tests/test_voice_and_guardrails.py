import asyncio
import math
import os
import sys
import unittest
from datetime import datetime
from pathlib import Path
from unittest.mock import AsyncMock, MagicMock, patch
from zoneinfo import ZoneInfo

import numpy as np

PIPELINE_DIR = Path(__file__).resolve().parents[1]
REPO_ROOT = PIPELINE_DIR.parent
if str(PIPELINE_DIR) not in sys.path:
    sys.path.insert(0, str(PIPELINE_DIR))

from pipecat.audio.vad.vad_analyzer import VADParams
from pipecat.frames.frames import (
    EndTaskFrame,
    FilterEnableFrame,
    InterruptionFrame,
    LLMFullResponseEndFrame,
    LLMFullResponseStartFrame,
    OutputTransportMessageFrame,
    StartFrame,
    TextFrame,
    TTSSpeakFrame,
    TTSUpdateSettingsFrame,
)
from pipecat.pipeline.pipeline import Pipeline
from pipecat.pipeline.runner import PipelineRunner
from pipecat.pipeline.task import PipelineParams, PipelineTask
from pipecat.processors.frame_processor import FrameDirection, FrameProcessor
from pipecat.turns.user_mute import (
    FunctionCallUserMuteStrategy,
    MuteUntilFirstBotCompleteUserMuteStrategy,
)
from pipecat.turns.user_start import MinWordsUserTurnStartStrategy
from pipecat.turns.user_stop import SpeechTimeoutUserTurnStopStrategy

from agent.agent import (
    PostLLMOutputGuardProcessor,
    TelephonyHighPassAudioFilter,
    _build_tts_update_frame,
    _initial_greeting_for_tenant,
    _pop_complete_sentences,
    _resolve_voicelink_serializer_params,
    run_agent,
)
from agent.fallback_chain import get_llm, get_stt, get_tts
from agent.guardrails import (
    detect_clinical_query,
    detect_emergency,
    detect_off_topic_query,
    get_emergency_reply,
    sanitize_assistant_output,
)
from agent.language_detector import LanguageDetector, detect_reply_language, detect_tts_locale
from agent.prompt_builder import build_system_prompt
from agent.tools import _iso_datetime, execute_tool, get_tools_schema
from backend.main import _extract_voicelink_start_fields, _load_tenant_kb_context
from backend.voicelink import VoiceLinkService, resolve_voicelink_audio_format, resolve_voicelink_noise_cancel


class _CollectFramesProcessor(FrameProcessor):
    def __init__(self):
        super().__init__()
        self.frames = []

    async def process_frame(self, frame, direction: FrameDirection):
        await super().process_frame(frame, direction)
        self.frames.append((frame, direction))
        await self.push_frame(frame, direction)


class VoiceAndGuardrailsTests(unittest.IsolatedAsyncioTestCase):
    # ------------------------------------------------------------------
    # 1. Zero 14s Post-DPDP Silence & No Mid-Call Resets
    # ------------------------------------------------------------------
    async def test_initial_greeting_and_no_regreeting_prompt(self):
        en_tenant = {"business_name": "Apollo Dental Clinic", "agent_name": "Riya", "primary_language": "English"}
        hi_tenant = {"business_name": "Apollo Dental Clinic", "agent_name": "Riya", "primary_language": "Hindi"}

        en_greet = _initial_greeting_for_tenant(en_tenant, "en")
        hi_greet = _initial_greeting_for_tenant(hi_tenant, "hi")
        self.assertIn("Apollo Dental Clinic", en_greet)
        self.assertIn("Riya", en_greet)
        self.assertIn("नमस्ते", hi_greet)

        prompt = await build_system_prompt(en_tenant, caller_number="unknown", kb_context="Cleaning Rs. 1,200")
        self.assertIn("NEVER RE-GREET MID-CALL", prompt)
        self.assertIn("Hello?", prompt)
        self.assertIn("LIVE PSTN PHONE CALL", prompt)
        self.assertIn("MISSING", prompt)
        self.assertIn("IST", prompt)

    async def test_fallback_loop_sends_bilingual_dpdp_and_greeting(self):
        ws = MagicMock()
        ws.send_json = AsyncMock()
        ws.receive_json = AsyncMock(side_effect=[{"text": "Mujhe chest mein tez dard ho raha hai"}, {"event": "stop"}])
        tenant = {"id": "t1", "business_name": "Apollo Dental Clinic", "agent_name": "Riya", "primary_language": "English"}

        with patch("agent.agent.get_stt", return_value=None), \
             patch("agent.agent.get_tts", return_value=None), \
             patch("agent.agent.get_llm", return_value=None), \
             patch("agent.agent.handle_call_end", new=AsyncMock()):
            await run_agent(ws, tenant, caller_number="9876543210")

        sent_payloads = [c.args[0] for c in ws.send_json.call_args_list]
        self.assertTrue(sent_payloads[0]["notice_given"])
        self.assertIn("Apollo Dental Clinic", sent_payloads[0]["text"])
        self.assertTrue(sent_payloads[1]["emergency"])
        self.assertIn("108", sent_payloads[1]["text"])
        self.assertEqual(sent_payloads[1]["language"], "hi")

    # ------------------------------------------------------------------
    # 2. Human Voice, Streaming Sentences, Per-Turn Language Switching
    # ------------------------------------------------------------------
    def test_sarvam_tts_preferred_for_en_and_hi_and_azure_explicit_lang(self):
        env_both = {
            "SARVAM_API_KEY": "sarvam_test",
            "AZURE_SPEECH_KEY": "azure_test",
            "AZURE_SPEECH_REGION": "centralindia",
            "SARVAM_TTS_MODEL": "bulbul:v3",
            "SARVAM_TTS_VOICE": "priya",
        }
        with patch.dict(os.environ, env_both, clear=False):
            tts_en = get_tts("en", voice="sarvam_bulbul_v2")
            self.assertEqual(type(tts_en).__name__, "SarvamTTSService")
            self.assertEqual(tts_en._settings.model, "bulbul:v3")
            self.assertEqual(tts_en._settings.voice, "priya")
            self.assertEqual(tts_en._settings.language, "en-IN")
            self.assertEqual(tts_en._settings.temperature, 0.6)
            self.assertEqual(tts_en._init_sample_rate, 16000)
            self.assertEqual(tts_en._speech_sample_rate, "16000")

            tts_kavya = get_tts("hi", voice="kavya")
            self.assertEqual(type(tts_kavya).__name__, "SarvamTTSService")
            self.assertEqual(tts_kavya._settings.voice, "kavya")
            self.assertEqual(tts_kavya._settings.language, "hi-IN")

            tts_azure = get_tts("en", voice="en-IN-NeerjaNeural")
            self.assertEqual(type(tts_azure).__name__, "AzureTTSService")
            self.assertEqual(tts_azure._settings.language, "en-IN")
            self.assertIn("xml:lang='en-IN'", tts_azure._construct_ssml("Hello"))

        env_azure_only = {
            "SARVAM_API_KEY": "",
            "AZURE_SPEECH_KEY": "azure_test",
            "AZURE_SPEECH_REGION": "centralindia",
        }
        with patch.dict(os.environ, env_azure_only, clear=False):
            az_en = get_tts("en")
            az_hi = get_tts("hi")
            self.assertEqual(az_en._settings.language, "en-IN")
            self.assertIn("xml:lang='en-IN'", az_en._construct_ssml("Hello"))
            self.assertEqual(az_hi._settings.language, "hi-IN")
            self.assertIn("xml:lang='hi-IN'", az_hi._construct_ssml("नमस्ते"))

    def test_sarvam_stt_auto_language_and_saaras_v4_keyterms(self):
        with patch.dict(os.environ, {"SARVAM_API_KEY": "sarvam_test", "SARVAM_STT_MODEL": "saaras:v4"}, clear=False):
            stt = get_stt("en", keyterms=["Apollo Dental"])
            self.assertEqual(stt._settings.model, "saaras:v4")
            self.assertIsNone(stt._settings.language)
            self.assertIn("braces", stt._keyterms)
            self.assertIn("Apollo Dental", stt._keyterms)

        with patch.dict(os.environ, {"SARVAM_API_KEY": "sarvam_test", "SARVAM_STT_MODEL": "saaras:v3"}, clear=False):
            stt3 = get_stt("hi")
            self.assertEqual(stt3._settings.model, "saaras:v3")
            self.assertIsNone(stt3._settings.language)
            self.assertIsNone(stt3._keyterms)

    def test_language_detector_and_voice_normalization(self):
        ld = LanguageDetector()
        self.assertEqual(ld.detect("Daant mein dard ho raha hai"), "hi")
        self.assertEqual(ld.detect("I want to book a consultation for braces"), "en")
        self.assertEqual(detect_tts_locale("नमस्ते, मैं आपकी कैसे मदद कर सकती हूँ?"), "hi-IN")
        self.assertEqual(detect_tts_locale("Aap apna 10 digit mobile number bataiye."), "hi-IN")
        self.assertEqual(detect_tts_locale("Please share your 10-digit mobile number."), "en-IN")
        self.assertEqual(detect_reply_language("Okay.", stt_lang="hi-IN"), "hi")

        _, norm = sanitize_assistant_output(
            "1. Dental cleaning is ₹1,200\n2. Root canal is Rs. 3,500/- from 9:00 AM - 8:00 PM."
        )
        self.assertNotIn("1.", norm)
        self.assertNotIn("2.", norm)
        self.assertNotIn("₹", norm)
        self.assertNotIn("Rs.", norm)
        self.assertIn("1200 rupees", norm)
        self.assertIn("3500 rupees", norm)
        self.assertIn("9 AM to 8 PM", norm)

    async def test_post_llm_streaming_and_dynamic_tts_switching(self):
        # Verify sentence splitter holds abbreviations/decimals and splits on [।.!?\n]
        sents, rem = _pop_complete_sentences("Dr. Arun Sharma charges ₹1,200. Next slot is 9.30 AM। ")
        self.assertEqual(sents, ["Dr. Arun Sharma charges ₹1,200.", "Next slot is 9.30 AM।"])
        self.assertEqual(rem.strip(), "")

        with patch.dict(os.environ, {"SARVAM_API_KEY": "sarvam_test"}, clear=False):
            sarvam_tts = get_tts("en")

        state = {"caller_lang": "en", "stt_locale": "en-IN", "tts_locale": "en-IN"}
        proc = PostLLMOutputGuardProcessor(
            get_caller_lang=lambda: state["caller_lang"],
            get_stt_locale=lambda: state["stt_locale"],
            get_current_tts_locale=lambda: state["tts_locale"],
            set_current_tts_locale=lambda loc: state.__setitem__("tts_locale", loc),
            make_tts_update_frame=lambda loc: _build_tts_update_frame(sarvam_tts, loc),
        )
        sink = _CollectFramesProcessor()
        task = PipelineTask(Pipeline([proc, sink]), params=PipelineParams(audio_in_sample_rate=16000, audio_out_sample_rate=16000))
        runner = PipelineRunner(handle_sigint=False)

        pre_end_texts = []
        async def _drive():
            await task.queue_frame(LLMFullResponseStartFrame())
            await task.queue_frame(TextFrame(text="Dental cleaning costs ₹1,200. "))
            for _ in range(200):
                if any(isinstance(f, TextFrame) for f, _ in sink.frames): break
                await asyncio.sleep(0.01)
            # First sentence MUST stream downstream BEFORE LLMFullResponseEndFrame arrives
            pre_end_texts[:] = [f.text for f, _ in sink.frames if isinstance(f, TextFrame)]


            # Second sentence switches to Hindi mid-reply -> closes turn, emits TTSUpdateSettingsFrame, reopens turn
            await task.queue_frame(TextFrame(text="क्या आप अपॉइंटमेंट बुक करना चाहेंगे?"))
            await task.queue_frame(LLMFullResponseEndFrame())
            await task.stop_when_done()

        await asyncio.gather(runner.run(task), _drive())
        self.assertEqual(pre_end_texts, ["Dental cleaning costs 1200 rupees."])

        updates = [f for f, _ in sink.frames if isinstance(f, TTSUpdateSettingsFrame)]
        self.assertEqual(len(updates), 1)
        self.assertEqual(updates[0].delta.language, "hi-IN")
        all_texts = [f.text for f, _ in sink.frames if isinstance(f, TextFrame)]
        self.assertEqual(len(all_texts), 2)
        self.assertIn("अपॉइंटमेंट", all_texts[1])

    # ------------------------------------------------------------------
    # 3. Audio Filter, VAD/Turn Strategies, VoiceLink & Audio Formats
    # ------------------------------------------------------------------
    async def test_telephony_highpass_filter_attenuates_low_freq_and_keeps_speech(self):
        flt = TelephonyHighPassAudioFilter(cutoff_hz=100.0)
        await flt.start(16000)

        t = np.arange(3200) / 16000.0
        hum_50hz = (10000.0 * np.sin(2.0 * math.pi * 50.0 * t)).astype(np.int16)
        speech_1khz = (10000.0 * np.sin(2.0 * math.pi * 1000.0 * t)).astype(np.int16)

        hum_out = np.frombuffer(await flt.filter(hum_50hz.tobytes()), dtype=np.int16)[1600:]
        await flt.start(16000)
        speech_out = np.frombuffer(await flt.filter(speech_1khz.tobytes()), dtype=np.int16)[1600:]

        hum_ratio = np.sqrt(np.mean(hum_out.astype(float) ** 2)) / np.sqrt(np.mean(hum_50hz[1600:].astype(float) ** 2))
        speech_ratio = np.sqrt(np.mean(speech_out.astype(float) ** 2)) / np.sqrt(np.mean(speech_1khz[1600:].astype(float) ** 2))
        self.assertLess(hum_ratio, 0.3)
        self.assertGreater(speech_ratio, 0.9)

        await flt.process_frame(FilterEnableFrame(enable=False))
        raw = hum_50hz.tobytes()[:640]
        self.assertEqual(await flt.filter(raw), raw)
        await flt.stop()

    async def test_voicelink_noise_cancel_inbound_invariant_and_audio_formats(self):
        vl = VoiceLinkService()
        vl._request = AsyncMock(return_value={"ok": True})

        with patch.dict(os.environ, {"VOICELINK_AUDIO_FORMAT": "alaw", "VOICELINK_NOISE_CANCEL": "1"}, clear=False):
            await vl.create_static_websocket_bot(bot_name="bot", websocket_url="wss://x", webhook_url="https://y")
            payload = vl._request.call_args.kwargs["json_body"]
            self.assertEqual(payload["noise_cancel"], 1)
            self.assertEqual(payload["websocket_api"], 0)
            self.assertEqual(payload["audio_format"], "alaw")

        with patch.dict(os.environ, {"VOICELINK_AUDIO_FORMAT": "pcm_16k"}, clear=False):
            self.assertEqual(resolve_voicelink_audio_format(), "l16_16k")
            params = _resolve_voicelink_serializer_params()
            self.assertEqual(params.fallback_encoding, "audio/l16")
            self.assertEqual(params.fallback_sample_rate, 16000)

        await vl.bind_inbound_did(did_number="919000000000", inbound_websocket_bot_id=1)
        bind_payload = vl._request.call_args.kwargs["json_body"]
        self.assertEqual(bind_payload["for_outbound_call"], 4)
        self.assertEqual(bind_payload["for_inbound_call"], 3)
        self.assertEqual(resolve_voicelink_noise_cancel(), 1)

    async def test_pipecat_pipeline_vad_turn_strategies_consent_and_end_call_wired(self):
        ws = MagicMock()
        ws.headers = {}
        tenant = {
            "id": "t1",
            "business_name": "Apollo Dental Clinic",
            "agent_name": "Riya",
            "primary_language": "English",
            "escalation_number": "+919811112222",
        }
        fake_stt = MagicMock()
        fake_tts = MagicMock()
        fake_llm = MagicMock()
        registered = {}
        fake_llm.register_function = lambda name, fn: registered.__setitem__(name, fn)

        captured_user_params = {}
        captured_ws_params = {}

        class FakeAggPair:
            def __init__(self, ctx, user_params):
                captured_user_params["params"] = user_params
                self._user = MagicMock()
                self._user.event_handler = lambda ev: (lambda fn: fn)
                self._assistant = MagicMock()

            def user(self):
                return self._user

            def assistant(self):
                return self._assistant

        class FakeTransport:
            def __init__(self, websocket, params):
                captured_ws_params["params"] = params
                self._handlers = {}

            def event_handler(self, ev):
                def _dec(fn):
                    self._handlers[ev] = fn
                    return fn
                return _dec

            def input(self):
                return MagicMock()

            def output(self):
                return MagicMock()

        fake_task = MagicMock()
        fake_task.queue_frames = AsyncMock()
        fake_task.queue_frame = AsyncMock()

        with patch("agent.agent.get_stt", return_value=fake_stt), \
             patch("agent.agent.get_tts", return_value=fake_tts), \
             patch("agent.agent.get_llm", return_value=fake_llm), \
             patch("agent.agent.handle_call_end", new=AsyncMock()), \
             patch("pipecat.processors.aggregators.llm_response_universal.LLMContextAggregatorPair", FakeAggPair), \
             patch("pipecat.transports.websocket.fastapi.FastAPIWebsocketTransport", FakeTransport), \
             patch("pipecat.pipeline.pipeline.Pipeline", return_value=MagicMock()), \
             patch("pipecat.pipeline.task.PipelineTask", return_value=fake_task), \
             patch("pipecat.pipeline.runner.PipelineRunner") as mock_runner:
            mock_runner.return_value.run = AsyncMock()
            await run_agent(ws, tenant, caller_number="unknown", use_voicelink_serializer=True)

        up = captured_user_params["params"]
        self.assertEqual(up.vad_analyzer.params.confidence, 0.82)
        self.assertEqual(up.vad_analyzer.params.start_secs, 0.35)
        self.assertEqual(up.vad_analyzer.params.stop_secs, 0.2)
        self.assertEqual(up.vad_analyzer.params.min_volume, 0.72)
        self.assertEqual(up.user_idle_timeout, 12.0)
        self.assertIsInstance(up.user_turn_strategies.start[0], MinWordsUserTurnStartStrategy)
        self.assertIsInstance(up.user_turn_strategies.stop[0], SpeechTimeoutUserTurnStopStrategy)
        self.assertTrue(any(isinstance(m, MuteUntilFirstBotCompleteUserMuteStrategy) for m in up.user_mute_strategies))
        self.assertTrue(any(isinstance(m, FunctionCallUserMuteStrategy) for m in up.user_mute_strategies))
        self.assertIsInstance(captured_ws_params["params"].audio_in_filter, TelephonyHighPassAudioFilter)
        self.assertIn("end_call", registered)

        # Verify end_call tool handler schedules TTSSpeakFrame + closing
        cb = AsyncMock()
        tp = MagicMock(arguments={"reason": "caller said cut kar do", "closing_message": "Thank you, goodbye!"}, result_callback=cb)
        await registered["end_call"](tp)
        cb.assert_awaited_once()
        queued = fake_task.queue_frames.call_args.args[0]
        self.assertTrue(any(isinstance(f, TTSSpeakFrame) and f.append_to_context for f in queued))

        # Verify transfer tool handler queues OutputTransportMessageFrame with VoiceLink transfer payload
        cb2 = AsyncMock()
        tp2 = MagicMock(arguments={"reason": "Speak to manager"}, result_callback=cb2)
        await registered["escalate_to_human"](tp2)
        queued2 = fake_task.queue_frames.call_args.args[0]
        transfer_frames = [f for f in queued2 if isinstance(f, OutputTransportMessageFrame)]
        self.assertEqual(len(transfer_frames), 1)
        self.assertEqual(transfer_frames[0].message, {"event": "transfer", "target": "+919811112222"})

    # ------------------------------------------------------------------
    # 4. Eliminate Chatbot / Web-UI Hallucinations
    # ------------------------------------------------------------------
    def test_ui_hallucinations_blocked_in_both_languages(self):
        blocked, reply_en = sanitize_assistant_output(
            "I am a text-based assistant. Please click the voice button in the bottom-right corner.",
            lang="en",
        )
        self.assertTrue(blocked)
        self.assertIn("live phone call", reply_en)

        blocked_hi, reply_hi = sanitize_assistant_output(
            "You can type in Hindi in this chat window.",
            lang="hi",
        )
        self.assertTrue(blocked_hi)
        self.assertIn("लाइव फ़ोन कॉल", reply_hi)

    # ------------------------------------------------------------------
    # 5. Booking Phone Enforcement, Honest Confirmations, IST Time
    # ------------------------------------------------------------------
    async def test_book_appointment_phone_enforcement_and_honest_messaging(self):
        args = dict(date="2099-10-11", time="17:00", caller_name="Test", caller_phone="CALLER_ID")
        tenant = {"_caller":"+919876543210"}
        async def book(t=tenant, **overrides):
            return await execute_tool("book_appointment", {**args, **overrides}, "tenant", "call", t)
        with patch("agent.tools._get_supabase", return_value=None):
            self.assertFalse((await book())["ok"])
            self.assertFalse((await execute_tool("send_sms", {}))["sent"])
        db = MagicMock()
        with patch("agent.tools._get_supabase", return_value=db):
            for invalid in [dict(caller_phone="unknown"),dict(caller_phone="9876543211"),dict(date=""), dict(time="25:00"),dict(date="2020-01-01")]:
                self.assertFalse((await book(**invalid))["ok"])
            db.rpc.assert_not_called()
            rpc = db.rpc.return_value.execute
            rpc.side_effect = TimeoutError()
            self.assertFalse((await book())["ok"])
            rpc.side_effect = None
            rpc.return_value.data = {"id":"a","tenant_id":"other","status":"confirmed"}
            self.assertFalse((await book())["ok"])
            rpc.return_value.data["tenant_id"]="tenant"
            result = await book()
            self.assertTrue(result["confirmed"])
            self.assertFalse(result["whatsapp_sent"] or result["sms_sent"])
            self.assertEqual(db.rpc.call_args.args[1]["p_input"]["phone"],"919876543210")
            rpc.return_value.data["status"]="pending"
            self.assertFalse((await book({},caller_phone="9876543210"))["confirmed"])

    def test_iso_datetime_uses_ist(self):
        with self.assertRaises(ValueError):
            _iso_datetime("", "17:00")
        self.assertEqual(_iso_datetime("2099-10-11","17:00"), "2099-10-11T17:00:00+05:30")

    def test_cross_border_gates_and_transfer_loop(self):
        from backend.privacy import processing_ready, provider_key
        from agent.tools import transfer_target
        from agent.prompt_builder import _caller_phone_status
        with patch.dict(os.environ,dict(PROCESSORS_REVIEWED="true", SUPABASE_INDIA_VERIFIED="true", CARRIER_RECORDING_OFF="true", SUPABASE_URL="example", SUPABASE_SERVICE_ROLE_KEY="s", RUNTIME_COUNTRY="IN", GROQ_API_KEY="g"),clear=True):
            self.assertTrue(processing_ready())
            self.assertEqual(provider_key("GROQ_API_KEY"),"")
            os.environ["RENDER"]="true"
            self.assertFalse(processing_ready())
            os.environ["PROCESSING_POLICY"]="reviewed_international"
            self.assertFalse(processing_ready())
            os.environ["TRANSFER_REVIEWED"]="true"
            self.assertTrue(processing_ready())
            self.assertEqual(provider_key("GROQ_API_KEY"),"g")
        self.assertNotIn("9876543210", _caller_phone_status("9876543210"))
        for key in ("_caller","phone_number","public_business_number"):
            self.assertIsNone(transfer_target({key:"9876543210","escalation_number":"+919876543210"}))

    # ------------------------------------------------------------------
    # 6. Strict 3-Layer Guardrails (Clinical, Indirect Remedies, Off-Topic)
    # ------------------------------------------------------------------
    def test_clinical_and_offtopic_guardrails(self):
        self.assertTrue(detect_emergency("Mujhe chest mein tez dard ho raha hai"))
        self.assertTrue(detect_emergency("Saans nahi aa rahi hai"))
        self.assertTrue(detect_clinical_query("Daant mein dard ho raha hai, uske liye kya kare?"))
        self.assertTrue(detect_clinical_query("Dard ke liye chai mein kya daalein?"))
        self.assertFalse(detect_off_topic_query("Dard ke liye chai mein kya daalein?"))
        self.assertTrue(detect_off_topic_query("Chai kaise banate hain?"))
        self.assertTrue(detect_off_topic_query("Manali ka weather kaisa hai?"))
        self.assertTrue(detect_off_topic_query("Bank account kaise khulwate hain?"))

        # Clinical & indirect home remedies blocked in Hindi
        b1, r1 = sanitize_assistant_output("Aap garam paani mein namak aur laung daal kar kulla karein.", lang="hi")
        self.assertTrue(b1)
        self.assertIn("दवाई", r1)

        b2, r2 = sanitize_assistant_output("Take paracetamol 500 mg tablet twice a day.", lang="en")
        self.assertTrue(b2)
        self.assertIn("cannot suggest medicines", r2)

        # Off-topic recipes blocked in Hindi/English
        b3, r3 = sanitize_assistant_output("Step 1: Boil water and add 2 tsp tea leaves and ginger.", lang="hi")
        self.assertTrue(b3)
        b4, r4 = sanitize_assistant_output("Chop onions, marinate chicken, and simmer for biryani.", lang="en")
        self.assertTrue(b4)
        self.assertIn("clinic services", r4)

        # Normal dental pricing prose is NOT blocked
        b5, r5 = sanitize_assistant_output("Teeth whitening removes tea stains and costs Rs. 4,500.", lang="en")
        self.assertFalse(b5)
        self.assertIn("4500 rupees", r5)

    # ------------------------------------------------------------------
    # 7. Real Transfer Validation & Hangup Tool
    # ------------------------------------------------------------------
    async def test_escalate_to_human_guards_and_end_call(self):
        with patch("agent.tools._get_supabase", return_value=None):
            offtopic = await execute_tool(
                "escalate_to_human",
                {"reason": "Caller asked about Manali weather"},
                tenant={"escalation_number": "+919811112222"},
            )
            self.assertFalse(offtopic["ok"])
            self.assertTrue(offtopic["rejected"])

            no_num = await execute_tool(
                "escalate_to_human",
                {"reason": "Caller wants to speak to clinic manager"},
                tenant={},
            )
            self.assertFalse(no_num["ok"])
            self.assertFalse(no_num["live_transfer_available"])
            self.assertFalse(no_num["callback_logged"])
            self.assertNotIn("_action", no_num)

            with_num = await execute_tool(
                "escalate_to_human",
                {"reason": "Caller wants to speak to clinic manager"},
                tenant={"_can_transfer":True,"escalation_number": "+919811112222"},
            )
            self.assertTrue(with_num["ok"])
            self.assertEqual(with_num["_action"], "transfer")
            self.assertEqual(with_num["target"], "+919811112222")
            self.assertTrue(with_num["transfer_requested"])

            end_res = await execute_tool("end_call", {"reason": "caller said cut kar do", "closing_message": "Namaste!"})
            self.assertTrue(end_res["ok"])
            self.assertEqual(end_res["_action"], "end_call")

        tool_names = {t["function"]["name"] for t in get_tools_schema()}
        self.assertIn("end_call", tool_names)

    # ------------------------------------------------------------------
    # 8. Model/Config, Render.yaml & Main Payload Variations
    # ------------------------------------------------------------------
    def test_llm_config_and_render_yaml_and_start_payload(self):
        render_text = (REPO_ROOT / "render.yaml").read_text(encoding="utf-8")
        self.assertNotIn("sarvam-m", render_text)
        self.assertNotIn("saaras:v2", render_text)
        self.assertNotIn("llama-3.3-70b-versatile", render_text)
        self.assertIn("sarvam-105b", render_text)
        self.assertIn("openai/gpt-oss-20b", render_text)
        self.assertIn("VOICELINK_NOISE_CANCEL", render_text)

        from agent.fallback_chain import resolve_groq_model
        with patch("agent.fallback_chain._get_accessible_groq_models", return_value={"openai/gpt-oss-20b", "openai/gpt-oss-120b"}):
            self.assertEqual(resolve_groq_model("gsk_real_key_value", "llama-3.3-70b-versatile"), "openai/gpt-oss-20b")
            self.assertEqual(resolve_groq_model("gsk_real_key_value", "openai/gpt-oss-120b"), "openai/gpt-oss-120b")

        with patch.dict(os.environ, {"USE_SARVAM_LLM": "1", "SARVAM_API_KEY": "k", "SARVAM_LLM_MODEL": "sarvam-m"}, clear=False):
            s_llm = get_llm()
            self.assertEqual(s_llm._settings.model, "sarvam-105b")

        with patch.dict(os.environ, {"USE_SARVAM_LLM": "0", "PROCESSING_POLICY":"reviewed_international", "TRANSFER_REVIEWED":"true", "GROQ_API_KEY": "g", "GROQ_MODEL": "openai/gpt-oss-20b"}, clear=False):
            with patch("agent.fallback_chain._get_accessible_groq_models", return_value={"openai/gpt-oss-20b"}):
                g_llm = get_llm()
            self.assertEqual(g_llm._settings.model, "openai/gpt-oss-20b")

        fields = _extract_voicelink_start_fields({
            "event": "start",
            "start": {
                "fromNumber": "+919876500001",
                "toNumber": "919000000000",
                "callSid": "vl_sid_123",
                "custom_parameters": {"tenant_id": "t_99"},
            },
        })
        self.assertEqual(fields["caller"], "+919876500001")
        self.assertEqual(fields["did"], "919000000000")
        self.assertEqual(fields["call_sid"], "vl_sid_123")
        self.assertEqual(fields["tenant_id"], "t_99")

    async def test_load_tenant_kb_context_uses_broad_top_k(self):
        with patch("backend.main.retrieve_relevant_chunks", new=AsyncMock(return_value="all clinic chunks")) as mock_ret:
            res = await _load_tenant_kb_context("t1")
        self.assertEqual(res, "all clinic chunks")
        mock_ret.assert_awaited_once()
        self.assertGreaterEqual(mock_ret.call_args.kwargs["top_k"], 10)
        self.assertIn("doctors", mock_ret.call_args.kwargs["query"])
        self.assertIn("emergency", mock_ret.call_args.kwargs["query"])





class CarrierPermissions(unittest.TestCase):
    def test_operator_mapping_and_permission_gate(self):
        from backend.privacy import carrier_ready, permission_required, permission_reference
        t = dict(id="tenant",phone_number="+911100000001",kyc_status="approved",subscription_status="active")
        with patch.dict(os.environ,{},clear=True):
            self.assertFalse(carrier_ready(t))
            os.environ["VERIFIED_DIDS_JSON"]='{"tenant":"1100000001"}'
            self.assertTrue(carrier_ready(t))
            self.assertFalse(carrier_ready({**t,"kyc_status":"pending","internal_test_sandbox":True}))
            self.assertFalse(carrier_ready({**t,"escalation_number":"1100000001"}))
            self.assertFalse(carrier_ready({**t,"subscription_status":"cancelled"}))
            os.environ["VERIFIED_DIDS_JSON"]='{"tenant":"1100000001","duplicate":"+911100000001"}'
            self.assertFalse(carrier_ready(t))
            self.assertFalse(permission_required())
            os.environ["PROCESSING_POLICY"]="reviewed_international"
            os.environ["TRANSFER_REVIEWED"]="true"
            self.assertTrue(permission_required())
            for invalid in ("",None,123456789, "permission", "919876543210", "true"):
                self.assertIsNone(permission_reference(invalid))
            self.assertEqual(permission_reference("perm_example_1234"),"perm_example_1234")


if __name__ == "__main__":
    unittest.main()
