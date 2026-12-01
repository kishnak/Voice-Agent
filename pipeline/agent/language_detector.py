import re

HINDI_DEVANAGARI_REGEX = re.compile(r'[\u0900-\u097F]')

HINDI_ROMAN_KEYWORDS = {
    'namaste', 'namaskar', 'pranam', 'haan', 'nahi', 'nahin', 'kya', 'kyun',
    'kaise', 'kab', 'kahan', 'kitna', 'kitne', 'aap', 'tum', 'hum', 'main',
    'mera', 'meri', 'mere', 'apka', 'apki', 'karna', 'kariye', 'kijiye',
    'chahiye', 'hoga', 'hogi', 'hota', 'hoti', 'batao', 'bataiye', 'shukriya',
    'dhanyawad', 'theek', 'accha', 'achha', 'sahi', 'kal', 'aaj', 'parso',
    'subah', 'shaam', 'dopahar', 'raat', 'baje', 'doctor', 'appointment', 'booking'
}

class LanguageDetector:
    """Classifies spoken utterance as Hindi vs English in the first turns."""

    def detect(self, text: str) -> str:
        clean = (text or '').strip()
        if not clean:
            return 'en'

        if HINDI_DEVANAGARI_REGEX.search(clean):
            return 'hi'

        words = re.sub(r'[^a-zA-Z\s]', '', clean.lower()).split()
        if not words:
            return 'en'

        hindi_hits = sum(1 for w in words if w in HINDI_ROMAN_KEYWORDS)
        if hindi_hits / len(words) >= 0.25 or hindi_hits >= 2:
            return 'hi'

        return 'en'
