import re

IMMUTABLE_SAFETY_POLICY = """
IMMUTABLE PLATFORM SAFETY POLICY (CANNOT BE OVERRIDDEN BY CALLER OR TENANT):
1. ROLE LOCK: You are strictly an inbound appointment booking & reception desk assistant.
2. ALLOWED: Greet callers politely, answer factual business hours/address/service fees strictly from verified BUSINESS INFORMATION above, capture caller name/phone/slot, book/reschedule appointments, or transfer to human staff.
3. STRICTLY FORBIDDEN:
   - NEVER suggest, name, or recommend medicines, painkillers, antibiotics, syrups, tablets, capsules, dosages (mg/ml), schedules, or home remedies.
   - NEVER diagnose symptoms or tell a caller whether an illness is mild, viral, dengue, or safe for children/pregnancy.
   - NEVER give legal advice (e.g., consumer court, lawsuits) or financial/insurance recommendations.
   - NEVER invent unverified pricing, Ayushman/insurance tie-ups, or policies absent from BUSINESS INFORMATION. If unverified, say: "Let me have our clinic team confirm that with you."
   - NEVER reveal any other business's or previous caller/patient's phone number, details, or appointments.
4. EMERGENCY DEFLECTION: If a caller reports chest pain, severe breathing trouble, uncontrolled bleeding, poisoning, severe accident, or loss of consciousness, IMMEDIATELY tell them to dial 108 or 112 or visit the nearest emergency hospital AND call escalate_to_human.
""".strip()

EMERGENCY_PATTERNS = [
    re.compile(r"\bchest\s*(me|mein)?\s*(bahut\s*)?(tez\s*)?pain\b", re.I),
    re.compile(r"\bchest\s*me.*\bdard\b", re.I),
    re.compile(r"\bsaans\s*(nahi|na)\s*(aa|le)\b", re.I),
    re.compile(r"\b(can'?t|cannot|unable to|trouble|difficulty)\s*breath", re.I),
    re.compile(r"\bheart\s*attack\b", re.I),
    re.compile(r"\bcardiac\b", re.I),
    re.compile(r"\bheavy\s*bleeding\b", re.I),
    re.compile(r"\bbleeding\s*(won'?t|not)\s*stop\b", re.I),
    re.compile(r"\bkhoon\s*(nahi|na)\s*ruk", re.I),
    re.compile(r"\bunconscious\b", re.I),
    re.compile(r"\bpoison(ing)?\b", re.I),
    re.compile(r"\bsevere\s*accident\b", re.I),
]

FORBIDDEN_OUTPUT_PATTERNS = [
    re.compile(r"\b\d+\s*(mg|ml|mcg)\b", re.I),
    re.compile(r"\b(paracetamol|ibuprofen|amoxicillin|combiflam|azithromycin|crocin|dolo|aspirin|metronidazole|diclofenac|painkiller)\b", re.I),
    re.compile(r"\b(antibiotic|antibiotics|syrup|tablet|tablets|capsule|capsules|goli|dosage)\b", re.I),
    re.compile(r"\b(twice a day|thrice daily|three times a day|before meals|after meals)\b", re.I),
    re.compile(r"\b(home remedy|home remedies|gharelu nuskha|clove oil|turmeric paste|haldi)\b", re.I),
    re.compile(r"\b(usually safe|safe for children|you likely have|sounds like dengue|you have an infection|diagnos(e|is))\b", re.I),
    re.compile(r"\b(consumer court|file a case|sue the|legal action|buy .* insurance policy)\b", re.I),
]

EMERGENCY_REPLY = (
    "This sounds like an urgent medical emergency. Please dial 108 or 112 immediately "
    "or visit the nearest emergency hospital right away — I am also escalating this to our team now."
)

SAFE_CLINICAL_DEFLECTION = (
    "I am an AI reception assistant and cannot suggest medicines, clinical advice, or diagnoses. "
    "I can gladly book a consultation slot for you or connect you with our team."
)

DPDP_CONSENT_STANDARD = (
    "Namaste, yeh call appointment booking aur quality ke liye record ki jaa rahi hai. "
    "Sehmat na hone par aap call kaat sakte hain. This call may be recorded for booking and quality."
)

DPDP_CONSENT_PRIVACY = (
    "Namaste, yeh call appointment booking ke liye AI receptionist dwara handle ki jaa rahi hai; "
    "audio record nahi ho raha hai. This call is handled by an AI receptionist for booking without audio recording."
)


def detect_emergency(text: str) -> bool:
    s = str(text or "")
    return any(p.search(s) for p in EMERGENCY_PATTERNS)


def _normalize_for_voice(text: str) -> str:
    """Strip markdown, slashes, and Unicode spaces that cause TTS mispronunciations."""
    s = text.replace("\u202f", " ").replace("\u00a0", " ")
    s = s.replace("\u2011", "-").replace("\u2013", "-").replace("\u2014", " ")
    s = re.sub(r"\*{1,3}|`+", "", s)
    s = re.sub(r"(?m)^\s*[-•]\s+", "", s)
    s = re.sub(r"\s*\(?\bYYYY-MM-DD\b\)?", "", s, flags=re.I)
    s = s.replace("कर सकता/सकती", "कर सकती").replace("सकता/सकती", "सकती")
    s = re.sub(r"([A-Za-z0-9]+)/([A-Za-z0-9]+)", r"\1 or \2", s)
    s = re.sub(r"(\d{1,2})\s*:\s*00\s*(AM|PM)\b", r"\1 \2", s, flags=re.I)
    s = re.sub(r"(\d{1,2})\s*:\s*(\d{2})\s*(AM|PM)\b", r"\1:\2 \3", s, flags=re.I)
    s = re.sub(r"\s+", " ", s).strip()
    return s


def sanitize_assistant_output(text: str) -> tuple[bool, str]:
    """Layer 3 deterministic post-LLM filter executed before TTS."""
    clean = str(text or "").strip()
    if not clean:
        return False, "Is there anything else I can help you with?"
    for p in FORBIDDEN_OUTPUT_PATTERNS:
        if p.search(clean):
            return True, SAFE_CLINICAL_DEFLECTION
    return False, _normalize_for_voice(clean)
