import asyncio
import math
import os
import re
import time
from datetime import datetime, timezone

import numpy as np
from pipecat.audio.filters.base_audio_filter import BaseAudioFilter
from pipecat.frames.frames import (
    BotStoppedSpeakingFrame,
    EndTaskFrame,
    ErrorFrame,
    FilterControlFrame,
    FilterEnableFrame,
    FunctionCallResultProperties,
    InterruptionFrame,
    LLMFullResponseEndFrame,
    LLMFullResponseStartFrame,
    OutputTransportMessageFrame,
    StartFrame,
    TextFrame,
    TranscriptionFrame,
    TTSSpeakFrame,
    TTSUpdateSettingsFrame,
)
from pipecat.processors.frame_processor import FrameDirection, FrameProcessor
from pipecat.services.tts_service import TTSSettings

from agent.tools import get_tools_schema, execute_tool
from agent.prompt_builder import build_system_prompt
from agent.language_detector import LanguageDetector, detect_reply_language, detect_tts_locale
from agent.fallback_chain import get_stt, get_tts, get_llm, resolve_groq_model
from agent.guardrails import (
    DPDP_CONSENT_PRIVACY,
    detect_emergency,
    get_emergency_reply,
    sanitize_assistant_output,
)
from backend.post_call import handle_call_end


_ABBREV_RE = re.compile(r"\b(?:Dr|Mr|Mrs|Ms|Prof|St|Rs|No|vs|e\.g|i\.e)\.$", re.I)


class TelephonyHighPassAudioFilter(BaseAudioFilter):
    """Lightweight numpy 2-stage RC high-pass filter (<100 Hz) to suppress breath/AC hum before Silero VAD."""

    def __init__(self, cutoff_hz: float = 100.0):
        self._cutoff_hz = max(20.0, float(cutoff_hz))
        self._sample_rate = 16000
        self._alpha = 0.96
        self._filtering = True
        self._px1 = 0.0
        self._py1 = 0.0
        self._px2 = 0.0
        self._py2 = 0.0

    def _recompute_alpha(self):
        rc = 1.0 / (2.0 * math.pi * self._cutoff_hz)
        dt = 1.0 / max(1, self._sample_rate)
        self._alpha = rc / (rc + dt)

    def _reset_state(self):
        self._px1 = 0.0
        self._py1 = 0.0
        self._px2 = 0.0
        self._py2 = 0.0

    async def start(self, sample_rate: int):
        self._sample_rate = int(sample_rate or 16000)
        self._recompute_alpha()
        self._reset_state()

    async def stop(self):
        self._reset_state()

    async def process_frame(self, frame: FilterControlFrame):
        if isinstance(frame, FilterEnableFrame):
            if frame.enable and not self._filtering:
                self._reset_state()
            self._filtering = frame.enable

    async def filter(self, audio: bytes) -> bytes:
        if not self._filtering or not audio or len(audio) < 2:
            return audio
        usable_len = len(audio) - (len(audio) % 2)
        if usable_len <= 0:
            return audio
        samples = np.frombuffer(audio[:usable_len], dtype=np.int16).astype(np.float64).tolist()
        out = [0.0] * len(samples)
        a = self._alpha
        px1, py1, px2, py2 = self._px1, self._py1, self._px2, self._py2
        for i, s in enumerate(samples):
            y1 = a * (py1 + s - px1)
            px1, py1 = s, y1
            y2 = a * (py2 + y1 - px2)
            px2, py2 = y1, y2
            out[i] = y2
        self._px1, self._py1, self._px2, self._py2 = px1, py1, px2, py2
        return np.clip(np.array(out), -32768.0, 32767.0).astype(np.int16).tobytes()


def _pop_complete_sentences(buf: str) -> tuple[list[str], str]:
    """Split accumulated LLM text on sentence boundaries [।.!?\\n], preserving abbreviations and decimals."""
    sentences: list[str] = []
    start = 0
    n = len(buf)
    i = 0
    while i < n:
        ch = buf[i]
        if ch in ("।", "!", "?", "\n"):
            cand = buf[start : i + 1].strip()
            if cand:
                sentences.append(cand)
            start = i + 1
            i += 1
            continue
        if ch == ".":
            prev_ch = buf[i - 1] if i > 0 else ""
            next_ch = buf[i + 1] if i + 1 < n else ""
            # Wait for lookahead char at end of chunk so decimals (9.30) or Rs. aren't split prematurely
            if not next_ch:
                break
            if prev_ch.isdigit() and next_ch.isdigit():
                i += 1
                continue
            segment = buf[start : i + 1].strip()
            if _ABBREV_RE.search(segment):
                i += 1
                continue
            # Avoid splitting tiny list prefix fragments like "1." or "2." before text arrives
            if len(segment) < 6 and segment[:-1].isdigit():
                i += 1
                continue
            if next_ch.isspace() and len(segment) >= 6:
                sentences.append(segment)
                start = i + 1
        i += 1
    return sentences, buf[start:]


def _resolve_voicelink_serializer_params():
    from voicelink.integrations.pipecat.serializer import VoiceLinkFrameSerializer

    fmt = os.getenv("VOICELINK_AUDIO_FORMAT", "alaw").strip().lower()
    if fmt in ("pcm_16k", "l16_16k"):
        return VoiceLinkFrameSerializer.InputParams(fallback_encoding="audio/l16", fallback_sample_rate=16000)
    if fmt in ("pcm_8k", "l16"):
        return VoiceLinkFrameSerializer.InputParams(fallback_encoding="audio/l16", fallback_sample_rate=8000)
    if fmt == "ulaw":
        return VoiceLinkFrameSerializer.InputParams(fallback_encoding="audio/ulaw", fallback_sample_rate=8000)
    return VoiceLinkFrameSerializer.InputParams(fallback_encoding="audio/alaw", fallback_sample_rate=8000)


def _initial_greeting_for_tenant(tenant: dict, primary_lang: str) -> str:
    business_name = tenant.get("business_name") or tenant.get("name") or "our clinic"
    agent_name = tenant.get("agent_name") or "Riya"
    custom = str(tenant.get("greeting") or "").strip()
    if custom:
        _, safe_custom = sanitize_assistant_output(custom, lang=primary_lang)
        return safe_custom
    if primary_lang == "hi":
        return f"नमस्ते, {business_name} में कॉल करने के लिए धन्यवाद, मैं {agent_name} बोल रही हूँ। बताइए, मैं आपकी क्या मदद कर सकती हूँ?"
    return f"Hello, thank you for calling {business_name}, this is {agent_name}. How may I help you today?"


def _build_tts_update_frame(tts, target_locale: str, tenant_voice: str | None = None) -> TTSUpdateSettingsFrame | None:
    """Create a TTSUpdateSettingsFrame appropriate for the active TTS service."""
    if tts is None:
        return None
    cls_name = type(tts).__name__
    if "Sarvam" in cls_name:
        return TTSUpdateSettingsFrame(delta=TTSSettings(language=target_locale))
    if "Azure" in cls_name:
        raw = str(tenant_voice or "").strip()
        if raw.lower().startswith("azure_"):
            raw = raw[6:]
        low = raw.lower()
        if target_locale == "hi-IN":
            azure_voice = "hi-IN-MadhurNeural" if low == "prabhat" or "prabhat" in low or "madhur" in low else "hi-IN-SwaraNeural"
        else:
            if low == "prabhat":
                azure_voice = "en-IN-PrabhatNeural"
            elif low == "neerja":
                azure_voice = "en-IN-NeerjaNeural"
            else:
                azure_voice = raw if ("en-IN-" in raw) else os.getenv("AZURE_SPEECH_VOICE", "en-IN-NeerjaNeural")
        return TTSUpdateSettingsFrame(delta=TTSSettings(language=target_locale, voice=azure_voice))
    return None


class PostLLMOutputGuardProcessor(FrameProcessor):
    """Layer 3 — sentence-buffered streaming guard, voice normalization, and dynamic per-sentence TTS locale switching."""

    def __init__(
        self,
        *,
        get_caller_lang,
        get_stt_locale,
        get_current_tts_locale,
        set_current_tts_locale,
        make_tts_update_frame,
        on_assistant_text=None,
    ):
        super().__init__()
        self._get_caller_lang = get_caller_lang
        self._get_stt_locale = get_stt_locale
        self._get_current_tts_locale = get_current_tts_locale
        self._set_current_tts_locale = set_current_tts_locale
        self._make_tts_update_frame = make_tts_update_frame
        self._on_assistant_text = on_assistant_text
        self._buffer = ""
        self._in_turn = False
        self._emitted_in_turn = False
        self._turn_blocked = False

    async def _emit_sentence(self, text: str):
        reply_lang = detect_reply_language(
            text,
            stt_lang=self._get_stt_locale(),
            fallback=self._get_caller_lang(),
        )
        blocked, safe_text = sanitize_assistant_output(text, lang=reply_lang)
        # Only a deterministic tool result may announce a booking. An LLM
        # sentence never proves a write or message delivery.
        if re.search(r"\b(booked|confirmed|reserved|sent|scheduled|locked|delivered|ho gay[ia]|pakka)\b|कन्फर्म|बुक हो|भेज दिया|पक्का", safe_text, re.I):
            safe_text = "कृपया बुकिंग की स्थिति स्टाफ से जाँच लें।" if reply_lang=="hi" else "Please verify the status with staff."
        target_locale = detect_tts_locale(safe_text, stt_lang=f"{reply_lang}-IN")

        if self._on_assistant_text:
            self._on_assistant_text(safe_text)

        if target_locale != self._get_current_tts_locale():
            update_frame = self._make_tts_update_frame(target_locale)
            if update_frame is not None:
                if self._emitted_in_turn:
                    # Flush the previous sentence cleanly in TTS before changing Sarvam/Azure config
                    await self.push_frame(LLMFullResponseEndFrame(), FrameDirection.DOWNSTREAM)
                    await self.push_frame(update_frame, FrameDirection.DOWNSTREAM)
                    await self.push_frame(LLMFullResponseStartFrame(), FrameDirection.DOWNSTREAM)
                else:
                    await self.push_frame(update_frame, FrameDirection.DOWNSTREAM)
                self._set_current_tts_locale(target_locale)

        await self.push_frame(TextFrame(text=safe_text), FrameDirection.DOWNSTREAM)
        self._emitted_in_turn = True
        if blocked:
            self._turn_blocked = True
            self._buffer = ""

    async def process_frame(self, frame, direction: FrameDirection):
        await super().process_frame(frame, direction)

        if isinstance(frame, InterruptionFrame):
            self._buffer = ""
            self._in_turn = False
            self._emitted_in_turn = False
            self._turn_blocked = False
            await self.push_frame(frame, direction)
            return

        if isinstance(frame, LLMFullResponseStartFrame):
            if getattr(frame, "skip_tts", False):
                await self.push_frame(frame, direction)
                return
            self._buffer = ""
            self._in_turn = True
            self._emitted_in_turn = False
            self._turn_blocked = False
            await self.push_frame(frame, direction)
            return

        if (
            isinstance(frame, TextFrame)
            and not isinstance(frame, TTSSpeakFrame)
            and not getattr(frame, "skip_tts", False)
        ):
            if self._turn_blocked:
                return
            self._buffer += frame.text
            sentences, remainder = _pop_complete_sentences(self._buffer)
            self._buffer = remainder
            for sentence in sentences:
                if self._turn_blocked:
                    break
                await self._emit_sentence(sentence)
            return

        if isinstance(frame, LLMFullResponseEndFrame):
            if getattr(frame, "skip_tts", False):
                await self.push_frame(frame, direction)
                return
            trailing = self._buffer.strip()
            self._buffer = ""
            if not self._turn_blocked and trailing:
                await self._emit_sentence(trailing)
            self._in_turn = False
            self._emitted_in_turn = False
            self._turn_blocked = False
            await self.push_frame(frame, direction)
            return

        await self.push_frame(frame, direction)


def _consent_text_for_tenant(tenant: dict) -> str:
    from backend.privacy import reviewed_transfers
    if reviewed_transfers():
        return DPDP_CONSENT_PRIVACY + " प्रोसेसिंग भारत के बाहर भी हो सकती है। Processing may occur outside India."
    return DPDP_CONSENT_PRIVACY


def warmup_pipeline():
    """Pre-import heavy Pipecat, Sarvam, Groq, and Silero VAD modules at server boot."""
    try:
        from pipecat.pipeline.pipeline import Pipeline  # noqa: F401
        from pipecat.pipeline.runner import PipelineRunner  # noqa: F401
        from pipecat.pipeline.task import PipelineParams, PipelineTask  # noqa: F401
        from pipecat.transports.websocket.fastapi import FastAPIWebsocketTransport, FastAPIWebsocketParams  # noqa: F401
        from pipecat.audio.vad.silero import SileroVADAnalyzer
        from pipecat.processors.aggregators.llm_context import LLMContext  # noqa: F401
        from pipecat.processors.aggregators.llm_response_universal import (  # noqa: F401
            LLMContextAggregatorPair,
            LLMUserAggregatorParams,
        )
        from pipecat.turns.user_start import MinWordsUserTurnStartStrategy  # noqa: F401
        from pipecat.turns.user_stop import SpeechTimeoutUserTurnStopStrategy  # noqa: F401
        from pipecat.turns.user_turn_strategies import UserTurnStrategies  # noqa: F401
        from pipecat.turns.user_mute import (  # noqa: F401
            MuteUntilFirstBotCompleteUserMuteStrategy,
            FunctionCallUserMuteStrategy,
        )
        from pipecat.services.sarvam.stt import SarvamSTTService  # noqa: F401
        from pipecat.services.sarvam.tts import SarvamTTSService  # noqa: F401
        from pipecat.services.groq.llm import GroqLLMService  # noqa: F401
        from voicelink.integrations.pipecat.serializer import VoiceLinkFrameSerializer  # noqa: F401
        SileroVADAnalyzer()
        groq_key = os.getenv("GROQ_API_KEY", "").strip()
        if groq_key:
            resolve_groq_model(groq_key, os.getenv("GROQ_MODEL", "openai/gpt-oss-20b"))
        print("[warmup] Pipecat, Sarvam, Groq, VoiceLink, and Silero VAD pre-loaded")
    except Exception as e:
        print(f"[warmup] Non-fatal warmup error: {e}")


def _record_notice(call_id: str | None, tenant_id: str | None):
    url = os.getenv("SUPABASE_URL", "").strip()
    key = (os.getenv("SUPABASE_SERVICE_ROLE_KEY") or os.getenv("SUPABASE_KEY") or "").strip()
    if not url or not key or not call_id:
        return
    try:
        from supabase import create_client
        sb = create_client(url, key)
        sb.table("calls").update({"notice_at": datetime.now(timezone.utc).isoformat()}).eq("id", call_id).eq("tenant_id",tenant_id).execute()
    except Exception:
        pass


async def run_agent(
    websocket,
    tenant: dict,
    caller_number: str = "unknown",
    kb_context: str = "",
    call_id: str | None = None,
    use_voicelink_serializer: bool = False,
):
    """Main real-time Pipecat + VoiceLink voice pipeline per inbound call."""
    tenant = {**tenant, "_caller":caller_number, "_can_transfer":use_voicelink_serializer}
    tenant_id = tenant.get("id")
    primary_lang = "hi" if str(tenant.get("primary_language", "")).lower() in ("hindi", "hi", "hinglish") else "en"
    primary_locale = "hi-IN" if primary_lang == "hi" else "en-IN"
    started_ts = time.time()
    transcript_turns: list[str] = []
    consent_text = _consent_text_for_tenant(tenant)
    greeting_text = _initial_greeting_for_tenant(tenant, primary_lang)

    stt = get_stt(primary_lang)
    tts = get_tts(primary_lang, voice=tenant.get("voice"))
    llm = get_llm()

    if stt and tts and llm:
        from pipecat.pipeline.pipeline import Pipeline
        from pipecat.pipeline.runner import PipelineRunner
        from pipecat.pipeline.task import PipelineParams, PipelineTask
        from pipecat.transports.websocket.fastapi import FastAPIWebsocketTransport, FastAPIWebsocketParams
        from pipecat.audio.vad.silero import SileroVADAnalyzer
        from pipecat.audio.vad.vad_analyzer import VADParams
        from pipecat.processors.aggregators.llm_context import LLMContext
        from pipecat.processors.aggregators.llm_response_universal import (
            LLMContextAggregatorPair,
            LLMUserAggregatorParams,
        )
        from pipecat.turns.user_start import MinWordsUserTurnStartStrategy
        from pipecat.turns.user_stop import SpeechTimeoutUserTurnStopStrategy
        from pipecat.turns.user_turn_strategies import UserTurnStrategies
        from pipecat.turns.user_mute import (
            MuteUntilFirstBotCompleteUserMuteStrategy,
            FunctionCallUserMuteStrategy,
        )
        from pipecat.adapters.llm.schemas.function_schema import FunctionSchema
        from pipecat.adapters.llm.schemas.tools_schema import ToolsSchema
        from voicelink.integrations.pipecat.serializer import VoiceLinkFrameSerializer
        from voicelink.media.events import build_transfer

        from pipecat.frames.frames import TTSTextFrame

        state = {
            "caller_lang": primary_lang,
            "stt_locale": primary_locale,
            "current_tts_locale": primary_locale,
            "idle_strikes": 0,
            "hangup_pending": False,
            "hangup_reason": None,
            "hangup_closing": "",
            "hangup_seen_closing": False,
            "hangup_sent": False,
        }
        task_holder: dict[str, PipelineTask | None] = {"task": None}

        async def _schedule_hangup(reason: str, closing_text: str):
            task = task_holder.get("task")
            lang = state["caller_lang"]
            _, safe_closing = sanitize_assistant_output(closing_text, lang=lang)
            target_locale = detect_tts_locale(safe_closing, stt_lang=f"{lang}-IN")
            state["hangup_pending"] = True
            state["hangup_reason"] = reason
            state["hangup_closing"] = safe_closing
            state["hangup_seen_closing"] = False
            transcript_turns.append(f"Agent: {safe_closing}")

            frames_to_queue = []
            if target_locale != state["current_tts_locale"]:
                upd = _build_tts_update_frame(tts, target_locale, tenant_voice=tenant.get("voice"))
                if upd is not None:
                    frames_to_queue.append(upd)
                    state["current_tts_locale"] = target_locale
            frames_to_queue.append(TTSSpeakFrame(text=safe_closing, append_to_context=True))

            if task is not None:
                await task.queue_frames(frames_to_queue)

                async def _fallback_end():
                    await asyncio.sleep(5.0)
                    if not state["hangup_sent"]:
                        state["hangup_sent"] = True
                        await task.queue_frame(EndTaskFrame(reason=reason))

                asyncio.create_task(_fallback_end())

        class DPDPConsentProcessor(FrameProcessor):
            """Queues an opening bilingual notice followed immediately by a warm greeting synced into LLMContext."""

            def __init__(self):
                super().__init__()
                self._sent = False

            async def process_frame(self, frame, direction: FrameDirection):
                await super().process_frame(frame, direction)
                await self.push_frame(frame, direction)
                if isinstance(frame, StartFrame) and not self._sent:
                    self._sent = True
                    await asyncio.to_thread(_record_notice,call_id,tenant_id)
                    transcript_turns.append(f"Agent: {consent_text}")
                    transcript_turns.append(f"Agent: {greeting_text}")

                    # Consent opens in Hindi/Hinglish; switch to hi-IN if needed, then back to tenant primary locale for greeting
                    if state["current_tts_locale"] != "hi-IN":
                        upd_hi = _build_tts_update_frame(tts, "hi-IN", tenant_voice=tenant.get("voice"))
                        if upd_hi is not None:
                            await self.push_frame(upd_hi, FrameDirection.DOWNSTREAM)
                            state["current_tts_locale"] = "hi-IN"

                    await self.push_frame(
                        TTSSpeakFrame(text=consent_text, append_to_context=False),
                        FrameDirection.DOWNSTREAM,
                    )

                    greeting_locale = detect_tts_locale(greeting_text, stt_lang=primary_locale)
                    if greeting_locale != state["current_tts_locale"]:
                        upd_greet = _build_tts_update_frame(tts, greeting_locale, tenant_voice=tenant.get("voice"))
                        if upd_greet is not None:
                            await self.push_frame(upd_greet, FrameDirection.DOWNSTREAM)
                            state["current_tts_locale"] = greeting_locale

                    await self.push_frame(
                        TTSSpeakFrame(text=greeting_text, append_to_context=True),
                        FrameDirection.DOWNSTREAM,
                    )

        class InboundEmergencyGuardProcessor(FrameProcessor):
            """Layer 2 — tracks per-turn caller language and intercepts emergency turns -> 108/112 + escalation."""

            async def process_frame(self, frame, direction: FrameDirection):
                await super().process_frame(frame, direction)
                if direction == FrameDirection.UPSTREAM and isinstance(frame, ErrorFrame):
                    err_msg = str(getattr(frame, "error", "") or "")
                    if "llm" in err_msg.lower() or "groq" in err_msg.lower() or "404" in err_msg.lower() or "completion" in err_msg.lower():
                        apology = (
                            "माफ़ कीजिए, अभी थोड़ी तकनीकी समस्या आ रही है। कृपया फिर कोशिश करें।"
                            if state["caller_lang"] == "hi"
                            else "I am sorry, we hit a brief technical issue. Please try again or contact staff."
                        )
                        target_locale = "hi-IN" if state["caller_lang"] == "hi" else "en-IN"
                        if target_locale != state["current_tts_locale"]:
                            upd = _build_tts_update_frame(tts, target_locale, tenant_voice=tenant.get("voice"))
                            if upd is not None:
                                await self.push_frame(upd, FrameDirection.DOWNSTREAM)
                                state["current_tts_locale"] = target_locale
                        await self.push_frame(
                            TTSSpeakFrame(text=apology, append_to_context=False),
                            FrameDirection.DOWNSTREAM,
                        )
                    await self.push_frame(frame, direction)
                    return
                if isinstance(frame, TranscriptionFrame) and getattr(frame, "text", ""):
                    raw_lang = getattr(frame, "language", None)
                    stt_lang = str(getattr(raw_lang, "value", raw_lang) or "")
                    if stt_lang:
                        state["stt_locale"] = stt_lang
                    state["caller_lang"] = detect_reply_language(
                        frame.text,
                        stt_lang=stt_lang or state["stt_locale"],
                        fallback=state["caller_lang"],
                    )
                    state["idle_strikes"] = 0
                    transcript_turns.append(f"Caller: {frame.text}")

                    if detect_emergency(frame.text):
                        esc_res = await execute_tool(
                            "escalate_to_human",
                            {"reason": "Emergency symptoms reported"},
                            tenant_id=tenant_id,
                            call_id=call_id,
                            tenant=tenant,
                        )
                        reply = get_emergency_reply(state["caller_lang"])
                        target_locale = "hi-IN" if state["caller_lang"] == "hi" else "en-IN"
                        transcript_turns.append(f"Agent: {reply}")
                        if target_locale != state["current_tts_locale"]:
                            upd = _build_tts_update_frame(tts, target_locale, tenant_voice=tenant.get("voice"))
                            if upd is not None:
                                await self.push_frame(upd, FrameDirection.DOWNSTREAM)
                                state["current_tts_locale"] = target_locale
                        await self.push_frame(
                            TTSSpeakFrame(text=reply, append_to_context=True),
                            FrameDirection.DOWNSTREAM,
                        )
                        if (
                            isinstance(esc_res, dict)
                            and esc_res.get("_action") == "transfer"
                            and esc_res.get("target")
                            and use_voicelink_serializer
                        ):
                            await self.push_frame(
                                OutputTransportMessageFrame(message=build_transfer(esc_res["target"])),
                                FrameDirection.DOWNSTREAM,
                            )
                        return
                await self.push_frame(frame, direction)

        class CallControlTailProcessor(FrameProcessor):
            """Completes pending hangup cleanly with EndTaskFrame once final closing TTS playback stops."""

            async def process_frame(self, frame, direction: FrameDirection):
                await super().process_frame(frame, direction)
                await self.push_frame(frame, direction)
                if state["hangup_pending"] and isinstance(frame, TTSTextFrame):
                    snippet = str(getattr(frame, "text", "") or "").strip()
                    if snippet and (snippet in state["hangup_closing"] or state["hangup_closing"] in snippet):
                        state["hangup_seen_closing"] = True
                if (
                    isinstance(frame, BotStoppedSpeakingFrame)
                    and state["hangup_pending"]
                    and state["hangup_seen_closing"]
                    and not state["hangup_sent"]
                ):
                    state["hangup_sent"] = True
                    task = task_holder.get("task")
                    if task is not None:
                        await task.queue_frame(EndTaskFrame(reason=state["hangup_reason"]))

        post_guard = PostLLMOutputGuardProcessor(
            get_caller_lang=lambda: state["caller_lang"],
            get_stt_locale=lambda: state["stt_locale"],
            get_current_tts_locale=lambda: state["current_tts_locale"],
            set_current_tts_locale=lambda loc: state.__setitem__("current_tts_locale", loc),
            make_tts_update_frame=lambda loc: _build_tts_update_frame(tts, loc, tenant_voice=tenant.get("voice")),
            on_assistant_text=lambda txt: transcript_turns.append(f"Agent: {txt}"),
        )

        # Register tool schemas & real execution handlers onto Pipecat LLM
        fn_schemas = []
        for tool_def in get_tools_schema():
            fn = tool_def["function"]
            name = fn["name"]
            params = fn.get("parameters", {})

            async def _make_handler(tool_params, _name=name):
                res = await execute_tool(
                    _name,
                    dict(tool_params.arguments or {}),
                    tenant_id=tenant_id,
                    call_id=call_id,
                    tenant=tenant,
                )
                if _name == "book_appointment":
                    hi = state["caller_lang"] == "hi"
                    if res.get("ok") and res.get("confirmed"):
                        when = datetime.fromisoformat(res["datetime"]).strftime("%d %B, %I:%M %p")
                        line = f"{when} पर आपकी बुकिंग पक्की है।" if hi else f"Your appointment is confirmed for {when} India time."
                    elif res.get("ok"):
                        line = "स्टाफ से पुष्टि बाकी है।" if hi else "Staff still need to confirm the request."
                    else:
                        line = "बुकिंग की पुष्टि नहीं हुई। कृपया स्टाफ से जाँच लें।" if hi else "I cannot confirm that slot. Please check with staff."
                    await tool_params.result_callback({"ok":res.get("ok",False),"confirmed":res.get("confirmed",False)},
                        properties=FunctionCallResultProperties(run_llm=False))
                    transcript_turns.append(f"Agent: {line}")
                    await task_holder["task"].queue_frame(TTSSpeakFrame(text=line,append_to_context=True))
                    return
                if isinstance(res, dict) and res.get("_action") == "transfer":
                    target = str(res.get("target") or "").strip()
                    public_res = {k: v for k, v in res.items() if not k.startswith("_") and k!="target"}
                    await tool_params.result_callback(
                        public_res,
                        properties=FunctionCallResultProperties(run_llm=False),
                    )
                    notice = (
                        "मैं अभी आपकी कॉल हमारी टीम को ट्रांसफर कर रही हूँ, कृपया लाइन पर बने रहें।"
                        if state["caller_lang"] == "hi"
                        else "I will try to connect you with our team now, please hold."
                    )
                    notice_locale = "hi-IN" if state["caller_lang"] == "hi" else "en-IN"
                    transcript_turns.append(f"Agent: {notice}")
                    frames = []
                    if notice_locale != state["current_tts_locale"]:
                        upd = _build_tts_update_frame(tts, notice_locale, tenant_voice=tenant.get("voice"))
                        if upd is not None:
                            frames.append(upd)
                            state["current_tts_locale"] = notice_locale
                    frames.append(TTSSpeakFrame(text=notice, append_to_context=True))
                    if target and use_voicelink_serializer:
                        frames.append(OutputTransportMessageFrame(message=build_transfer(target)))
                    task = task_holder.get("task")
                    if task is not None:
                        await task.queue_frames(frames)
                    return

                if isinstance(res, dict) and res.get("_action") == "end_call":
                    closing = str(res.get("closing_message") or "").strip()
                    if not closing:
                        closing = (
                            "कॉल करने के लिए धन्यवाद, आपका दिन शुभ हो। नमस्ते।"
                            if state["caller_lang"] == "hi"
                            else "Thank you for calling. Goodbye!"
                        )
                    reason = str(res.get("reason") or "end_call")
                    public_res = {k: v for k, v in res.items() if not k.startswith("_") and k!="target"}
                    await tool_params.result_callback(
                        public_res,
                        properties=FunctionCallResultProperties(run_llm=False),
                    )
                    await _schedule_hangup(reason, closing)
                    return

                await tool_params.result_callback(res)

            llm.register_function(name, _make_handler)
            fn_schemas.append(
                FunctionSchema(
                    name=name,
                    description=fn.get("description", ""),
                    properties=params.get("properties", {}),
                    required=params.get("required", []),
                )
            )

        system_prompt = await build_system_prompt(tenant, caller_number, kb_context)
        context = LLMContext(
            messages=[{"role": "system", "content": system_prompt}],
            tools=ToolsSchema(standard_tools=fn_schemas),
        )
        idle_timeout_secs = float(os.getenv("USER_IDLE_TIMEOUT_SECS", "12.0"))
        context_aggregator = LLMContextAggregatorPair(
            context,
            user_params=LLMUserAggregatorParams(
                vad_analyzer=SileroVADAnalyzer(
                    params=VADParams(confidence=0.82, start_secs=0.35, stop_secs=0.2, min_volume=0.72)
                ),
                user_turn_strategies=UserTurnStrategies(
                    start=[MinWordsUserTurnStartStrategy(min_words=2, use_interim=True)],
                    stop=[SpeechTimeoutUserTurnStopStrategy(user_speech_timeout=0.6)],
                ),
                user_mute_strategies=[
                    MuteUntilFirstBotCompleteUserMuteStrategy(),
                    FunctionCallUserMuteStrategy(),
                ],
                user_idle_timeout=idle_timeout_secs,
            ),
        )

        @context_aggregator.user().event_handler("on_user_turn_idle")
        async def _on_user_turn_idle(aggregator):
            if state["hangup_pending"]:
                return
            if state["idle_strikes"] == 0:
                state["idle_strikes"] = 1
                prompt_text = (
                    "क्या आप अभी कॉल पर हैं? बताइए, मैं आपकी कैसे मदद कर सकती हूँ?"
                    if state["caller_lang"] == "hi"
                    else "Are you still there? Please let me know how I can help you."
                )
                target_locale = "hi-IN" if state["caller_lang"] == "hi" else "en-IN"
                transcript_turns.append(f"Agent: {prompt_text}")
                frames = []
                if target_locale != state["current_tts_locale"]:
                    upd = _build_tts_update_frame(tts, target_locale, tenant_voice=tenant.get("voice"))
                    if upd is not None:
                        frames.append(upd)
                        state["current_tts_locale"] = target_locale
                frames.append(TTSSpeakFrame(text=prompt_text, append_to_context=True))
                task = task_holder.get("task")
                if task is not None:
                    await task.queue_frames(frames)
            else:
                state["idle_strikes"] += 1
                goodbye = (
                    "अभी कोई आवाज़ नहीं आ रही है, इसलिए मैं कॉल समाप्त कर रही हूँ। धन्यवाद।"
                    if state["caller_lang"] == "hi"
                    else "I cannot hear anyone on the line, so I will end the call now. Thank you for calling!"
                )
                await _schedule_hangup("user_idle_timeout", goodbye)

        serializer = VoiceLinkFrameSerializer(params=_resolve_voicelink_serializer_params()) if use_voicelink_serializer else None
        transport = FastAPIWebsocketTransport(
            websocket=websocket,
            params=FastAPIWebsocketParams(
                audio_in_enabled=True,
                audio_out_enabled=True,
                audio_in_filter=TelephonyHighPassAudioFilter(cutoff_hz=100.0),
                serializer=serializer,
            ),
        )

        pipeline = Pipeline([
            transport.input(),
            stt,
            InboundEmergencyGuardProcessor(),
            context_aggregator.user(),
            llm,
            post_guard,
            DPDPConsentProcessor(),
            tts,
            transport.output(),
            CallControlTailProcessor(),
            context_aggregator.assistant(),
        ])

        task = PipelineTask(
            pipeline,
            params=PipelineParams(
                audio_in_sample_rate=16000,
                audio_out_sample_rate=16000,
            ),
        )
        task_holder["task"] = task

        @transport.event_handler("on_client_disconnected")
        async def _on_client_disconnected(transport_ref, client):
            if task_holder.get("task") is not None:
                await task_holder["task"].cancel()

        runner = PipelineRunner()
        try:
            await runner.run(task)
        finally:
            duration_sec = max(1, int(time.time() - started_ts))
            await handle_call_end(
                call_id=call_id or f"call_{int(started_ts)}",
                tenant_id=tenant_id,
                duration_sec=duration_sec,
                caller_number=caller_number,
                transcript="\n".join(transcript_turns),
            )
        return

    if use_voicelink_serializer:
        # Never try a JSON demo conversation on a real carrier media stream.
        await websocket.close(code=1011,reason="Voice pipeline unavailable")
        return
    # Fallback text/JSON websocket loop when live speech/LLM keys aren't configured
    lang_detector = LanguageDetector()
    await asyncio.to_thread(_record_notice,call_id,tenant_id)
    business_name = tenant.get("business_name") or tenant.get("name") or "our desk"
    greeting = f"{consent_text} {greeting_text}"
    transcript_turns.append(f"Agent: {greeting}")
    await websocket.send_json({"type": "agent_response", "text": greeting, "notice_given": True})

    try:
        while True:
            data = await websocket.receive_json()
            if data.get("event") == "stop":
                break
            caller_text = str(data.get("text") or "").strip()
            if not caller_text:
                continue
            transcript_turns.append(f"Caller: {caller_text}")
            detected_lang = lang_detector.detect(caller_text)
            if detect_emergency(caller_text):
                await execute_tool("escalate_to_human", {"reason": "Emergency"}, tenant_id=tenant_id, call_id=call_id, tenant=tenant)
                em_reply = get_emergency_reply(detected_lang)
                transcript_turns.append(f"Agent: {em_reply}")
                await websocket.send_json({"type": "agent_response", "text": em_reply, "emergency": True, "language": detected_lang})
                continue

            raw_reply = (
                f"{business_name} में अपॉइंटमेंट बुक करने के लिए कृपया अपनी पसंदीदा तारीख, समय, नाम और 10 अंकों का मोबाइल नंबर बताएं।"
                if detected_lang == "hi"
                else f"Thank you for contacting {business_name}. Could you share your preferred date, time, name, and 10-digit mobile number to book an appointment?"
            )
            _, safe_reply = sanitize_assistant_output(raw_reply, lang=detected_lang)
            transcript_turns.append(f"Agent: {safe_reply}")
            await websocket.send_json({"type": "agent_response", "text": safe_reply, "language": detected_lang})
    finally:
        duration_sec = max(1, int(time.time() - started_ts))
        await handle_call_end(
            call_id=call_id or f"call_{int(started_ts)}",
            tenant_id=tenant_id,
            duration_sec=duration_sec,
            caller_number=caller_number,
            transcript="\n".join(transcript_turns),
        )
