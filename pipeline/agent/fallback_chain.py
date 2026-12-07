import os

STT_PRIORITY = {
    "en": ["sarvam", "deepgram", "mock"],
    "hi": ["sarvam", "deepgram", "mock"],
}

TTS_PRIORITY = {
    "en": ["sarvam_bulbul", "azure_centralindia", "deepgram_aura", "elevenlabs", "mock"],
    "hi": ["sarvam_bulbul", "azure_centralindia", "deepgram_aura", "elevenlabs", "mock"],
}

DEFAULT_CLINIC_KEYTERMS = [
    "braces",
    "aligners",
    "root canal",
    "dental cleaning",
    "scaling",
    "teeth whitening",
    "consultation",
    "appointment",
    "emergency",
    "crown",
    "implant",
    "extraction",
    "orthodontist",
]

_SARVAM_V3_SPEAKERS = {
    "aditya", "ritu", "priya", "neha", "rahul", "pooja", "rohan", "simran",
    "kavya", "amit", "dev", "ishita", "shreya", "ratan", "varun", "manan",
    "sumit", "roopa", "kabir", "aayan", "shubh", "ashutosh", "advait",
    "amelia", "sophia",
}

_SUPPORTED_SARVAM_LLM_MODELS = {
    "sarvam-105b",
    "sarvam-105b-conversations",
    "gemma4",
    "deepseekv4.1-flash",
    "glm5.3",
}


_SARVAM_VOICE_ALIASES = {
    "saaras_v2": "shubh",
    "saaras": "shubh",
    "bulbul_v2": "priya",
    "bulbul_v3": "priya",
    "bulbul:v2": "priya",
    "bulbul:v3": "priya",
    "indic": "priya",
}

_GROQ_PREFERRED_MODELS = (
    "openai/gpt-oss-20b",
    "openai/gpt-oss-120b",
    "qwen/qwen3.8-27b",
    "llama-3.3-70b-versatile",
    "llama-3.1-8b-instant",
)
_GROQ_MODELS_CACHE: dict[str, set[str]] = {}


def _get_accessible_groq_models(groq_key: str) -> set[str]:
    key = str(groq_key or "").strip()
    if len(key) < 12 or "test" in key.lower():
        return set()
    cache_key = key[-8:]
    if cache_key in _GROQ_MODELS_CACHE:
        return _GROQ_MODELS_CACHE[cache_key]
    try:
        import httpx

        r = httpx.get(
            "https://api.groq.com/openai/v1/models",
            headers={"Authorization": f"Bearer {key}"},
            timeout=2.5,
        )
        if r.is_success:
            ids = {m.get("id") for m in r.json().get("data", []) if isinstance(m, dict) and m.get("id")}
            if ids:
                _GROQ_MODELS_CACHE[cache_key] = ids
                return ids
    except Exception:
        pass
    return set()


def resolve_groq_model(groq_key: str, requested_model: str | None = None) -> str:
    req = (requested_model or os.getenv("GROQ_MODEL", "openai/gpt-oss-20b") or "openai/gpt-oss-20b").strip()
    if not req:
        req = "openai/gpt-oss-20b"
    accessible = _get_accessible_groq_models(groq_key)
    if not accessible or req in accessible:
        return req
    for cand in _GROQ_PREFERRED_MODELS:
        if cand in accessible:
            print(f"[llm] Requested Groq model {req!r} unavailable on key; auto-selected {cand!r}")
            return cand
    for cand in sorted(accessible):
        if "whisper" not in cand and "guard" not in cand and "orpheus" not in cand:
            print(f"[llm] Requested Groq model {req!r} unavailable on key; auto-selected {cand!r}")
            return cand
    return req


def _resolve_sarvam_speaker(voice: str | None = None) -> str:
    default_speaker = os.getenv("SARVAM_TTS_VOICE", "priya").strip().lower() or "priya"
    if default_speaker not in _SARVAM_V3_SPEAKERS:
        default_speaker = "priya"
    raw = str(voice or "").strip().lower()
    if not raw:
        return default_speaker
    if raw in _SARVAM_VOICE_ALIASES:
        return _SARVAM_VOICE_ALIASES[raw]
    if raw.startswith("sarvam_"):
        candidate = raw[len("sarvam_"):]
        if candidate in _SARVAM_VOICE_ALIASES:
            return _SARVAM_VOICE_ALIASES[candidate]
        if candidate in _SARVAM_V3_SPEAKERS:
            return candidate
        return default_speaker
    if raw in _SARVAM_V3_SPEAKERS:
        return raw
    return default_speaker


def _is_explicit_non_sarvam_voice(voice: str | None) -> str | None:
    """Return explicit non-Sarvam provider ('elevenlabs' | 'deepgram' | 'azure') when requested."""
    raw = str(voice or "").strip()
    low = raw.lower()
    if not raw:
        return None
    if low.startswith("el_"):
        return "elevenlabs"
    if low.startswith("aura"):
        return "deepgram"
    if low.startswith("azure_") or "-in-" in low or low.endswith("neural"):
        return "azure"
    return None


def _normalize_keyterms(keyterms: list[str] | None) -> list[str]:
    merged: list[str] = []
    seen: set[str] = set()
    for term in (keyterms or []) + DEFAULT_CLINIC_KEYTERMS:
        clean = str(term or "").strip()
        if not clean:
            continue
        clean = clean[:64]
        low = clean.lower()
        if low not in seen:
            seen.add(low)
            merged.append(clean)
        if len(merged) >= 50:
            break
    return merged


def get_stt(lang: str = "en", keyterms: list[str] | None = None):
    """Return primary configured STT service (Sarvam Saaras auto HI/EN/Hinglish first, Deepgram fallback)."""
    sarvam_key = os.getenv("SARVAM_API_KEY", "").strip()
    deepgram_key = os.getenv("DEEPGRAM_API_KEY", "").strip()

    if sarvam_key:
        try:
            from pipecat.services.sarvam.stt import SarvamSTTService

            raw_model = os.getenv("SARVAM_STT_MODEL", "saaras:v3").strip()
            # Pipecat 1.17.0 validates Sarvam STT model in {"saaras:v3", "saaras:v4"}
            stt_model = raw_model if raw_model in ("saaras:v3", "saaras:v4") else "saaras:v3"
            mode = os.getenv("SARVAM_STT_MODE", "").strip() or None
            kwargs = {
                "api_key": sarvam_key,
                # language=None triggers Sarvam auto-detection across Hindi, English, and Hinglish per turn
                "settings": SarvamSTTService.Settings(model=stt_model, language=None),
            }
            if mode:
                kwargs["mode"] = mode
            if stt_model == "saaras:v4":
                kwargs["keyterms"] = _normalize_keyterms(keyterms)
            return SarvamSTTService(**kwargs)
        except Exception:
            pass

    if deepgram_key:
        try:
            from pipecat.services.deepgram.stt import DeepgramSTTService
            return DeepgramSTTService(api_key=deepgram_key)
        except Exception:
            pass

    return None


def _build_sarvam_tts(sarvam_key: str, lang: str, voice: str | None = None):
    from pipecat.services.sarvam.tts import SarvamTTSService

    raw_model = os.getenv("SARVAM_TTS_MODEL", "bulbul:v3").strip()
    tts_model = "bulbul:v3" if raw_model in ("", "bulbul:v2") else raw_model
    speaker = _resolve_sarvam_speaker(voice)
    pace = float(os.getenv("SARVAM_TTS_PACE", "0.95"))
    temperature = float(os.getenv("SARVAM_TTS_TEMPERATURE", "0.6"))
    locale = "hi-IN" if lang == "hi" else "en-IN"
    return SarvamTTSService(
        api_key=sarvam_key,
        sample_rate=16000,
        settings=SarvamTTSService.Settings(
            model=tts_model,
            voice=speaker,
            language=locale,
            pace=pace,
            temperature=temperature,
            min_buffer_size=30,
        ),
    )


def _build_azure_tts(azure_key: str, azure_region: str, lang: str, voice: str | None = None):
    from pipecat.services.azure.tts import AzureTTSService

    locale = "hi-IN" if lang == "hi" else "en-IN"
    default_voice = "hi-IN-SwaraNeural" if lang == "hi" else os.getenv("AZURE_SPEECH_VOICE", "en-IN-NeerjaNeural")
    raw = str(voice or "").strip()
    if raw.lower().startswith("azure_"):
        raw = raw[6:]
    low = raw.lower()
    if low == "neerja":
        azure_voice = "hi-IN-SwaraNeural" if lang == "hi" else "en-IN-NeerjaNeural"
    elif low == "prabhat":
        azure_voice = "hi-IN-MadhurNeural" if lang == "hi" else "en-IN-PrabhatNeural"
    else:
        azure_voice = raw if ("-IN-" in raw or raw.endswith("Neural")) else default_voice
    # Explicit AzureTTSService.Settings(language=..., voice=...) avoids xml:lang='en-US' mismatch
    return AzureTTSService(
        api_key=azure_key,
        region=azure_region,
        sample_rate=16000,
        settings=AzureTTSService.Settings(language=locale, voice=azure_voice),
    )


def get_tts(lang: str = "en", voice: str | None = None):
    """
    Return primary configured TTS service.
    Priority:
      1. Explicit custom-cloned `el_*` voice -> ElevenLabs
      2. Explicit `aura*` voice -> Deepgram Aura; explicit Azure voice -> Azure Central India
      3. Sarvam Bulbul v3 (India-resident, natural Indian English + Hindi/Hinglish) for BOTH `en` and `hi`
      4. Azure AI Speech (centralindia) with explicit locale -> Deepgram Aura -> ElevenLabs emergency fallback
    """
    sarvam_key = os.getenv("SARVAM_API_KEY", "").strip()
    azure_key = os.getenv("AZURE_SPEECH_KEY", "").strip()
    azure_region = os.getenv("AZURE_SPEECH_REGION", "centralindia").strip()
    deepgram_key = os.getenv("DEEPGRAM_API_KEY", "").strip()
    elevenlabs_key = os.getenv("ELEVENLABS_API_KEY", "").strip()

    explicit_provider = _is_explicit_non_sarvam_voice(voice)

    # 1. Explicit custom-cloned tenant voice (el_<voice_id>)
    if explicit_provider == "elevenlabs" and elevenlabs_key:
        try:
            from pipecat.services.elevenlabs.tts import ElevenLabsTTSService
            return ElevenLabsTTSService(api_key=elevenlabs_key, voice_id=str(voice)[3:])
        except Exception:
            pass

    # 2. Explicit Deepgram or Azure voice selection on tenant
    if explicit_provider == "deepgram" and deepgram_key:
        try:
            from pipecat.services.deepgram.tts import DeepgramTTSService
            return DeepgramTTSService(
                api_key=deepgram_key,
                settings=DeepgramTTSService.Settings(voice=str(voice)),
            )
        except Exception:
            pass

    if explicit_provider == "azure" and azure_key:
        try:
            return _build_azure_tts(azure_key, azure_region, lang, voice=voice)
        except Exception:
            pass

    # 3. Default / Indian tenants -> Sarvam Bulbul v3 for BOTH English and Hindi
    if sarvam_key:
        try:
            return _build_sarvam_tts(sarvam_key, lang, voice=voice)
        except Exception:
            pass

    # 4. Fallbacks: Azure Central India (with explicit en-IN/hi-IN language) -> Deepgram -> ElevenLabs
    if azure_key:
        try:
            return _build_azure_tts(azure_key, azure_region, lang, voice=voice)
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

    if elevenlabs_key:
        try:
            from pipecat.services.elevenlabs.tts import ElevenLabsTTSService
            return ElevenLabsTTSService(api_key=elevenlabs_key, voice_id="21m00Tcm4TlvDq8ikWAM")
        except Exception:
            pass

    return None


def _build_sarvam_llm(sarvam_key: str):
    from pipecat.services.sarvam.llm import SarvamLLMService

    raw_model = os.getenv("SARVAM_LLM_MODEL", "sarvam-105b").strip()
    model = raw_model if raw_model in _SUPPORTED_SARVAM_LLM_MODELS else "sarvam-105b"
    temp = float(os.getenv("SARVAM_LLM_TEMPERATURE", "0.3"))
    return SarvamLLMService(
        api_key=sarvam_key,
        settings=SarvamLLMService.Settings(model=model, temperature=temp),
    )


def _build_groq_llm(groq_key: str):
    from pipecat.services.groq.llm import GroqLLMService

    model = resolve_groq_model(groq_key, os.getenv("GROQ_MODEL", "openai/gpt-oss-20b"))
    temp = float(os.getenv("GROQ_TEMPERATURE", "0.3"))
    settings_kwargs: dict = {"model": model, "temperature": temp}
    low = model.lower()
    if "gpt-oss" in low:
        settings_kwargs["reasoning_effort"] = os.getenv("GROQ_REASONING_EFFORT", "low").strip() or "low"
    elif "qwen" in low:
        settings_kwargs["reasoning_effort"] = os.getenv("GROQ_REASONING_EFFORT", "none").strip() or "none"
    return GroqLLMService(
        api_key=groq_key,
        settings=GroqLLMService.Settings(**settings_kwargs),
    )


def get_llm():
    """Return configured LLM service (Groq default or valid Sarvam LLM when opted in)."""
    sarvam_key = os.getenv("SARVAM_API_KEY", "").strip()
    groq_key = os.getenv("GROQ_API_KEY", "").strip()

    if sarvam_key and os.getenv("USE_SARVAM_LLM", "").strip().lower() in ("1", "true", "yes"):
        try:
            return _build_sarvam_llm(sarvam_key)
        except Exception:
            pass

    if groq_key:
        try:
            return _build_groq_llm(groq_key)
        except Exception:
            pass

    if sarvam_key:
        try:
            return _build_sarvam_llm(sarvam_key)
        except Exception:
            pass

    return None
