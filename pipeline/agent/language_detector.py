import re

HINDI_DEVANAGARI_REGEX = re.compile(r"[\u0900-\u097F]")

HINDI_ROMAN_KEYWORDS = {
    "namaste", "namaskar", "pranam", "haan", "han", "nahi", "nahin", "kya", "kyun",
    "kaise", "kaisa", "kaisi", "kab", "kahan", "kitna", "kitne", "kitni", "kaun",
    "aap", "aapka", "aapki", "aapko", "aapse", "tum", "hum", "hume", "main", "mein",
    "mera", "meri", "mere", "apka", "apki", "mujhe", "karna", "karo", "kariye",
    "kijiye", "karwana", "karwani", "chahiye", "hoga", "hogi", "honge", "hai", "hain",
    "hoon", "tha", "thi", "the", "batao", "bataiye", "bataye", "shukriya",
    "dhanyawad", "kripya", "theek", "thik", "accha", "achha", "sahi", "kal", "aaj",
    "parso", "subah", "shaam", "dopahar", "raat", "baje", "daant", "dard", "dawai",
    "dawa", "dava", "ilaj", "takleef", "sujan", "khoon", "saans", "behosh",
    "laung", "adrak", "haldi", "namak", "paani", "garam", "chai", "banate",
    "khulwate", "band", "khula", "bhejo", "bhejiye", "kaat", "rahi", "raha",
    "madad", "seva", "rupaye", "paisa", "paise", "baad", "pehle", "abhi", "yahan",
    "wahan", "lekin", "agar", "toh", "aur", "ya", "aur", "ji",
}


def detect_reply_language(text: str, stt_lang: str | None = None, fallback: str = "en") -> str:
    """
    Classify text into 'hi' or 'en' for selecting Hindi/Hinglish vs English replies.
    Uses Devanagari script first, then Romanized Hindi/Hinglish keywords, and falls back
    to `stt_lang` / `fallback` only when the text has no clear lexical signal.
    """
    clean = (text or "").strip()
    if not clean:
        if stt_lang and str(stt_lang).lower().startswith("hi"):
            return "hi"
        return "hi" if str(fallback).lower().startswith("hi") else "en"

    if HINDI_DEVANAGARI_REGEX.search(clean):
        return "hi"

    words = re.sub(r"[^a-zA-Z\s]", " ", clean.lower()).split()
    if not words:
        if stt_lang and str(stt_lang).lower().startswith("hi"):
            return "hi"
        return "hi" if str(fallback).lower().startswith("hi") else "en"

    hindi_hits = sum(1 for w in words if w in HINDI_ROMAN_KEYWORDS)
    if hindi_hits >= 2 or (hindi_hits >= 1 and (len(words) <= 5 or hindi_hits / len(words) >= 0.2)):
        return "hi"

    if len(words) >= 2 and hindi_hits == 0:
        return "en"

    if stt_lang and str(stt_lang).lower().startswith("hi"):
        return "hi"
    return "hi" if str(fallback).lower().startswith("hi") else "en"


def detect_tts_locale(text: str, stt_lang: str | None = None) -> str:
    """
    Classify a spoken sentence for per-turn/per-sentence Indian TTS switching.
    Returns 'hi-IN' for Devanagari/Hinglish or 'en-IN' for Indian English.
    """
    lang = detect_reply_language(text, stt_lang=stt_lang, fallback="en")
    return "hi-IN" if lang == "hi" else "en-IN"


class LanguageDetector:
    """Classifies spoken utterance as Hindi ('hi') vs English ('en')."""

    def detect(self, text: str, stt_lang: str | None = None) -> str:
        return detect_reply_language(text, stt_lang=stt_lang, fallback="en")
