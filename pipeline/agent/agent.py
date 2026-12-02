import os
import time
from datetime import datetime, timezone
from agent.tools import get_tools_schema, execute_tool
from agent.prompt_builder import build_system_prompt
from agent.language_detector import LanguageDetector
from agent.fallback_chain import get_stt, get_tts, get_llm
from agent.guardrails import (
    DPDP_CONSENT_STANDARD,
    DPDP_CONSENT_PRIVACY,
    EMERGENCY_REPLY,
    detect_emergency,
    sanitize_assistant_output,
)
from backend.post_call import handle_call_end


def _consent_text_for_tenant(tenant: dict) -> str:
    privacy_mode = int(tenant.get("call_recording", 1) or 0) == 0
    return DPDP_CONSENT_PRIVACY if privacy_mode else DPDP_CONSENT_STANDARD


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
        from pipecat.services.sarvam.stt import SarvamSTTService  # noqa: F401
        from pipecat.services.sarvam.tts import SarvamTTSService  # noqa: F401
        from pipecat.services.groq.llm import GroqLLMService  # noqa: F401
        from voicelink.integrations.pipecat.serializer import VoiceLinkFrameSerializer  # noqa: F401
        SileroVADAnalyzer()
        print("[warmup] Pipecat, Sarvam, Groq, VoiceLink, and Silero VAD pre-loaded")
    except Exception as e:
        print(f"[warmup] Non-fatal warmup error: {e}")


def _record_dpdp_consent(call_id: str | None, tenant_id: str | None):
    url = os.getenv("SUPABASE_URL", "").strip()
    key = (os.getenv("SUPABASE_SERVICE_ROLE_KEY") or os.getenv("SUPABASE_KEY") or "").strip()
    if not url or not key or not call_id:
        return
    try:
        from supabase import create_client
        sb = create_client(url, key)
        sb.table("calls").update({"dpdp_consent_at": datetime.now(timezone.utc).isoformat()}).eq("id", call_id).execute()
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
    tenant_id = tenant.get("id")
    primary_lang = "hi" if str(tenant.get("primary_language", "")).lower() in ("hindi", "hi", "hinglish") else "en"
    started_ts = time.time()
    transcript_turns: list[str] = []
    consent_text = _consent_text_for_tenant(tenant)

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
        from pipecat.frames.frames import (
            StartFrame,
            TTSSpeakFrame,
            TranscriptionFrame,
            TextFrame,
            LLMFullResponseEndFrame,
            InterruptionFrame,
        )
        from pipecat.processors.frame_processor import FrameProcessor, FrameDirection
        from pipecat.processors.aggregators.llm_context import LLMContext
        from pipecat.processors.aggregators.llm_response_universal import (
            LLMContextAggregatorPair,
            LLMUserAggregatorParams,
        )
        from pipecat.adapters.llm.schemas.function_schema import FunctionSchema
        from pipecat.adapters.llm.schemas.tools_schema import ToolsSchema
        from voicelink.integrations.pipecat.serializer import VoiceLinkFrameSerializer

        class DPDPConsentProcessor(FrameProcessor):
            """Queues Frame-1 bilingual DPDP consent immediately upon StartFrame before LLM turns."""

            def __init__(self):
                super().__init__()
                self._sent = False

            async def process_frame(self, frame, direction: FrameDirection):
                await super().process_frame(frame, direction)
                await self.push_frame(frame, direction)
                if isinstance(frame, StartFrame) and not self._sent:
                    self._sent = True
                    _record_dpdp_consent(call_id, tenant_id)
                    transcript_turns.append(f"Agent: {consent_text}")
                    await self.push_frame(TTSSpeakFrame(text=consent_text, append_to_context=False), FrameDirection.DOWNSTREAM)

        class InboundEmergencyGuardProcessor(FrameProcessor):
            """Layer 2 — intercepts emergency caller turns -> 108/112 + escalate_to_human."""

            async def process_frame(self, frame, direction: FrameDirection):
                await super().process_frame(frame, direction)
                if isinstance(frame, TranscriptionFrame) and getattr(frame, "text", ""):
                    transcript_turns.append(f"Caller: {frame.text}")
                    if detect_emergency(frame.text):
                        await execute_tool("escalate_to_human", {"reason": "Emergency symptoms reported"}, tenant_id=tenant_id, call_id=call_id, tenant=tenant)
                        transcript_turns.append(f"Agent: {EMERGENCY_REPLY}")
                        await self.push_frame(TTSSpeakFrame(text=EMERGENCY_REPLY, append_to_context=False), FrameDirection.DOWNSTREAM)
                        return
                await self.push_frame(frame, direction)

        class PostLLMOutputGuardProcessor(FrameProcessor):
            """Layer 3 — buffers LLM text chunks and filters clinical/dosage/legal tokens before TTS."""

            def __init__(self):
                super().__init__()
                self._buffer: list[str] = []

            async def process_frame(self, frame, direction: FrameDirection):
                await super().process_frame(frame, direction)
                if isinstance(frame, InterruptionFrame):
                    self._buffer.clear()
                    await self.push_frame(frame, direction)
                    return
                if isinstance(frame, TextFrame) and not isinstance(frame, TTSSpeakFrame):
                    self._buffer.append(frame.text)
                    return
                if isinstance(frame, LLMFullResponseEndFrame):
                    full_text = "".join(self._buffer).strip()
                    self._buffer.clear()
                    if full_text:
                        blocked, safe_text = sanitize_assistant_output(full_text)
                        transcript_turns.append(f"Agent: {safe_text}")
                        if blocked:
                            await self.push_frame(TTSSpeakFrame(text=safe_text, append_to_context=False), FrameDirection.DOWNSTREAM)
                        else:
                            await self.push_frame(TextFrame(text=safe_text), FrameDirection.DOWNSTREAM)
                    await self.push_frame(frame, direction)
                    return
                await self.push_frame(frame, direction)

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
        context_aggregator = LLMContextAggregatorPair(
            context,
            user_params=LLMUserAggregatorParams(
                vad_analyzer=SileroVADAnalyzer(
                    params=VADParams(confidence=0.75, start_secs=0.25, stop_secs=0.5, min_volume=0.65)
                )
            ),
        )

        serializer = VoiceLinkFrameSerializer() if use_voicelink_serializer else None
        transport = FastAPIWebsocketTransport(
            websocket=websocket,
            params=FastAPIWebsocketParams(
                audio_in_enabled=True,
                audio_out_enabled=True,
                serializer=serializer,
            ),
        )

        pipeline = Pipeline([
            transport.input(),
            stt,
            InboundEmergencyGuardProcessor(),
            context_aggregator.user(),
            llm,
            PostLLMOutputGuardProcessor(),
            DPDPConsentProcessor(),
            tts,
            transport.output(),
            context_aggregator.assistant(),
        ])

        task = PipelineTask(
            pipeline,
            params=PipelineParams(
                audio_in_sample_rate=16000,
                audio_out_sample_rate=16000,
            ),
        )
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

    # Fallback text/JSON websocket loop when live speech/LLM keys aren't configured
    lang_detector = LanguageDetector()
    _record_dpdp_consent(call_id, tenant_id)
    business_name = tenant.get("business_name") or tenant.get("name") or "our desk"
    agent_name = tenant.get("agent_name") or "Riya"
    greeting = f"{consent_text} Thank you for calling {business_name}, this is {agent_name}. How may I help you?"
    transcript_turns.append(f"Agent: {greeting}")
    await websocket.send_json({"type": "agent_response", "text": greeting, "dpdp_consent": True})

    try:
        while True:
            data = await websocket.receive_json()
            if data.get("event") == "stop":
                break
            caller_text = str(data.get("text") or "").strip()
            if not caller_text:
                continue
            transcript_turns.append(f"Caller: {caller_text}")
            if detect_emergency(caller_text):
                await execute_tool("escalate_to_human", {"reason": "Emergency"}, tenant_id=tenant_id, call_id=call_id, tenant=tenant)
                transcript_turns.append(f"Agent: {EMERGENCY_REPLY}")
                await websocket.send_json({"type": "agent_response", "text": EMERGENCY_REPLY, "emergency": True})
                continue

            detected_lang = lang_detector.detect(caller_text)
            raw_reply = f"Thank you for contacting {business_name}. Could you share your preferred date, time, name, and phone number to book an appointment?"
            _, safe_reply = sanitize_assistant_output(raw_reply)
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
