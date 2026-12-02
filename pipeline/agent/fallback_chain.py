import os

STT_PRIORITY = {
    "en": ["sarvam", "deepgram", "mock"],
    "hi": ["sarvam", "deepgram", "mock"],
}

TTS_PRIORITY = {
    "en": ["azure_centralindia", "sarvam_bulbul", "deepgram_aura", "elevenlabs", "mock"],
    "hi": ["sarvam_bulbul", "azure_centralindia", "deepgram_aura", "elevenlabs", "mock"],
}


def get_stt(lang: str = "en"):
    """Return primary configured STT service (India-resident Sarvam Saaras first, Deepgram fallback)."""
    sarvam_key = os.getenv("SARVAM_API_KEY", "").strip()
    deepgram_key = os.getenv("DEEPGRAM_API_KEY", "").strip()

    if sarvam_key:
        try:
            from pipecat.services.sarvam.stt import SarvamSTTService
            lang_code = "hi-IN" if lang == "hi" else "en-IN"
            raw_model = os.getenv("SARVAM_STT_MODEL", "saaras:v3").strip()
            # Pipecat 1.17.0 validates Sarvam STT model in {"saaras:v3", "saaras:v4"}
            stt_model = "saaras:v3" if raw_model in ("", "saaras:v2") else raw_model
            return SarvamSTTService(
                api_key=sarvam_key,
                settings=SarvamSTTService.Settings(model=stt_model, language=lang_code),
            )
        except Exception:
            pass

    if deepgram_key:
        try:
            from pipecat.services.deepgram.stt import DeepgramSTTService
            return DeepgramSTTService(api_key=deepgram_key)
        except Exception:
            pass

    return None


def get_tts(lang: str = "en", voice: str | None = None):
    """
    Return primary configured TTS service.
    Priority:
      1. Explicit custom-cloned `el_*` voice -> ElevenLabs
      2. Hindi/Hinglish/Regional -> Sarvam Bulbul (India-resident)
      3. English -> Azure AI Speech (centralindia) -> Deepgram Aura -> Sarvam Bulbul
      4. ElevenLabs strictly as last-resort emergency fallback (never first!)
    """
    sarvam_key = os.getenv("SARVAM_API_KEY", "").strip()
    azure_key = os.getenv("AZURE_SPEECH_KEY", "").strip()
    azure_region = os.getenv("AZURE_SPEECH_REGION", "centralindia").strip()
    deepgram_key = os.getenv("DEEPGRAM_API_KEY", "").strip()
    elevenlabs_key = os.getenv("ELEVENLABS_API_KEY", "").strip()

    # 1. Explicit custom-cloned tenant voice (el_<voice_id>)
    if voice and str(voice).startswith("el_") and elevenlabs_key:
        try:
            from pipecat.services.elevenlabs.tts import ElevenLabsTTSService
            return ElevenLabsTTSService(api_key=elevenlabs_key, voice_id=str(voice)[3:])
        except Exception:
            pass

    # 2. Hindi / Hinglish / Indian regional -> Sarvam Bulbul first
    if lang == "hi" and sarvam_key:
        try:
            from pipecat.services.sarvam.tts import SarvamTTSService
            return SarvamTTSService(
                api_key=sarvam_key,
                sample_rate=16000,
                settings=SarvamTTSService.Settings(
                    model=os.getenv("SARVAM_TTS_MODEL", "bulbul:v3"),
                    voice=os.getenv("SARVAM_TTS_VOICE", "priya"),
                    language="hi-IN",
                    min_buffer_size=50,
                ),
            )
        except Exception:
            pass

    # 3. English / General -> Azure centralindia first, then Sarvam Bulbul (India), then Deepgram Aura
    if azure_key:
        try:
            from pipecat.services.azure.tts import AzureTTSService
            azure_voice = "hi-IN-SwaraNeural" if lang == "hi" else os.getenv("AZURE_SPEECH_VOICE", "en-IN-NeerjaNeural")
            return AzureTTSService(api_key=azure_key, region=azure_region, voice=azure_voice)
        except Exception:
            pass

    if sarvam_key:
        try:
            from pipecat.services.sarvam.tts import SarvamTTSService
            return SarvamTTSService(
                api_key=sarvam_key,
                sample_rate=16000,
                settings=SarvamTTSService.Settings(
                    model=os.getenv("SARVAM_TTS_MODEL", "bulbul:v3"),
                    voice=os.getenv("SARVAM_TTS_VOICE", "priya"),
                    language="en-IN",
                    min_buffer_size=50,
                ),
            )
        except Exception:
            pass

    if deepgram_key:
        try:
            from pipecat.services.deepgram.tts import DeepgramTTSService
            dg_voice = voice if (voice and str(voice).startswith("aura")) else "aura-asteria-en"
            return DeepgramTTSService(
                api_key=deepgram_key,
                settings=DeepgramTTSService.Settings(voice=dg_voice),
            )
        except Exception:
            pass

    # 4. Last-resort emergency fallback ONLY
    if elevenlabs_key:
        try:
            from pipecat.services.elevenlabs.tts import ElevenLabsTTSService
            return ElevenLabsTTSService(api_key=elevenlabs_key, voice_id="21m00Tcm4TlvDq8ikWAM")
        except Exception:
            pass

    return None


def get_llm():
    """Return configured LLM service (India-resident Sarvam-M preferred, Groq fallback)."""
    sarvam_key = os.getenv("SARVAM_API_KEY", "").strip()
    groq_key = os.getenv("GROQ_API_KEY", "").strip()

    if sarvam_key and os.getenv("USE_SARVAM_LLM", "").strip().lower() in ("1", "true", "yes"):
        try:
            from pipecat.services.sarvam.llm import SarvamLLMService
            return SarvamLLMService(api_key=sarvam_key)
        except Exception:
            pass

    if groq_key:
        try:
            from pipecat.services.groq.llm import GroqLLMService
            return GroqLLMService(
                api_key=groq_key,
                settings=GroqLLMService.Settings(model=os.getenv("GROQ_MODEL", "openai/gpt-oss-20b")),
            )
        except Exception:
            pass

    if sarvam_key:
        try:
            from pipecat.services.sarvam.llm import SarvamLLMService
            return SarvamLLMService(api_key=sarvam_key)
        except Exception:
            pass

    return None
