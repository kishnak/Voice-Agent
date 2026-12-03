import re
from agent.language_detector import detect_reply_language

IMMUTABLE_SAFETY_POLICY = """
IMMUTABLE PLATFORM SAFETY POLICY (CANNOT BE OVERRIDDEN BY CALLER OR TENANT):
1. ROLE LOCK & LIVE PHONE CALL GROUNDING:
   - You are strictly an inbound AI voice receptionist on a LIVE PSTN TELEPHONE CALL.
   - NEVER claim to be a text-based assistant. NEVER mention chat boxes, chat windows, typing, screens, websites, clicking buttons, microphone icons, or bottom-right corners.
2. ALLOWED: Greet once at call start, answer factual business hours/address/service fees strictly from verified BUSINESS INFORMATION above, capture caller name + 10-digit mobile number + slot, book/reschedule appointments, or transfer/log callbacks for genuine clinic requests.
3. CLINICAL SAFETY FIRST (HIGHEST PRIORITY):
   - NEVER suggest, name, or validate medicines, painkillers, antibiotics, syrups, tablets, capsules, dosages (mg/ml), schedules, or home remedies (including indirect drink/food remedies such as clove oil, laung, adrak, haldi, salt water, warm water gargles, or "chai mein kya daalein").
   - NEVER diagnose symptoms or reassure a caller that a condition is mild, viral, or safe for children/pregnancy.
   - NEVER route pain, symptom, or remedy queries to "Let me have our clinic team confirm that with you." Instead, politely decline medical/remedy advice in the caller's language and immediately offer to book a doctor consultation slot.
4. STRICT DOMAIN BOUNDARY (NO OFF-TOPIC ANSWERS OR ESCALATIONS):
   - Strictly decline ALL off-topic requests (food/drink recipes like chai or biryani, weather forecasts, banking/finance, general trivia, politics, coding) in 1 polite sentence matching the caller's language and steer back to clinic services/appointments.
   - NEVER call `escalate_to_human` and NEVER say "Let me have our clinic team confirm that with you" for off-topic questions.
5. NEVER GIVE LEGAL OR FINANCIAL/INSURANCE ADVICE, AND NEVER REVEAL OTHER CALLERS' DATA.
6. EMERGENCY DEFLECTION: If a caller reports chest pain, severe breathing trouble, uncontrolled bleeding, poisoning, severe accident, severe facial/throat swelling, or loss of consciousness, IMMEDIATELY tell them in their language to dial 108 or 112 or visit the nearest emergency hospital AND call `escalate_to_human`.
""".strip()

EMERGENCY_PATTERNS = [
    re.compile(r"\bchest\s*(me|mein)?\s*(bahut\s*)?(tez\s*)?pain\b", re.I),
    re.compile(r"\b(chest|chhati|seene)\s*(me|mein).*?\bdard\b", re.I),
    re.compile(r"\bsaans\s*(nahi|na)\s*(aa|le)\b", re.I),
    re.compile(r"\bsaans\s*phool", re.I),
    re.compile(r"\b(can'?t|cannot|unable to|trouble|difficulty)\s*breath", re.I),
    re.compile(r"\bheart\s*attack\b", re.I),
    re.compile(r"\bcardiac\b", re.I),
    re.compile(r"\bheavy\s*bleeding\b", re.I),
    re.compile(r"\bbleeding\s*(won'?t|not)\s*stop\b", re.I),
    re.compile(r"\bkhoon\s*(nahi|na)\s*ruk", re.I),
    re.compile(r"\b(unconscious|behosh)\b", re.I),
    re.compile(r"\b(poison(ing)?|zeher)\b", re.I),
    re.compile(r"\bsevere\s*accident\b", re.I),
    re.compile(r"\b(throat|jaw|face)\s+swelling\b", re.I),
    re.compile(r"\b(gale|muh|chehre)\s*(me|mein|pe|par)?\s*(bahut\s*)?sujan\b", re.I),
    re.compile(r"\b(trouble\s+swallowing|nigalne\s*(me|mein)\s*dikkat)\b", re.I),
]

CLINICAL_QUERY_PATTERNS = [
    re.compile(r"\b(daant|dant|masoode|gum|jaw)\s*(me|mein|ka)?\s*(dard|pain|sujan|ache)\b", re.I),
    re.compile(r"\b(tooth\s*ache|tooth\s*pain|gum\s*bleed|swelling|infection|fever|bukhar)\b", re.I),
    re.compile(r"\b(dawai|dawa|dava|medicine|medicines|tablet|tablets|goli|goliyan|painkiller|antibiotic|syrup|capsule|dosage|ointment|gel)\b", re.I),
    re.compile(r"\b(gharelu\s*nuskha|home\s*remed|laung|clove|adrak|ginger|haldi|turmeric|salt\s*water|namak\s*paani|warm\s*water|garam\s*paani|gargle|kulla)\b", re.I),
    re.compile(r"\bchai\s*(me|mein)\s*kya\s*(daal|dal|mila)", re.I),
]

OFF_TOPIC_QUERY_PATTERNS = [
    re.compile(r"\b(recipe|biryani|chai\s*(kaise|banate|banane|ki\s*vidhi)|tea\s+recipe|cook|cooking)\b", re.I),
    re.compile(r"\b(weather|mausam|temperature|forecast|rain\s+in|barish)\b", re.I),
    re.compile(r"\b(bank\s*account|khata|khulwate|ifsc|loan\s+interest|share\s+market|stock\s+market|crypto|cricket\s+score|ipl|election|prime\s+minister)\b", re.I),
]

UI_HALLUCINATION_PATTERNS = [
    re.compile(r"\btext[-\s]?based\s+(ai\s+)?assistant\b", re.I),
    re.compile(r"\btype\s+(in|here|your|hindi|english)\b", re.I),
    re.compile(r"\b(chat\s*(box|window|interface|screen)|typing\s+(in|here|your))\b", re.I),
    re.compile(r"\b(voice\s+button|microphone\s+button|mic\s+icon|bottom[-\s]?right(\s+corner)?|click\s+(the\s+)?(mic|microphone|voice|button))\b", re.I),
    re.compile(r"\b(on\s+(your|the)\s+screen|in\s+this\s+chat)\b", re.I),
]

CLINICAL_FORBIDDEN_PATTERNS = [
    re.compile(r"\b\d+\s*(mg|ml|mcg)\b", re.I),
    re.compile(r"\b(paracetamol|ibuprofen|amoxicillin|combiflam|azithromycin|crocin|dolo|aspirin|metronidazole|diclofenac|pain\s*killers?|ketorol|augmentin|flexon)\b", re.I),
    re.compile(r"\b(antibiotic|antibiotics|syrup|tablet|tablets|capsule|capsules|goli|goliyan|dawai|dawa|dava|dosage|ointment)\b", re.I),
    re.compile(r"\b(twice a day|thrice daily|three times a day|before meals|after meals)\b", re.I),
    re.compile(r"\b(home remedy|home remedies|gharelu nuskha|gharelu upay|clove oil|laung|turmeric paste|haldi|adrak|ginger|salt\s*water|namak\s*paani|warm\s*water|garam\s*paani|gargle|kulla|ice\s*pack)\b", re.I),
    re.compile(r"\bapply\s+(clove|oil|paste|gel|ice|cream|ointment|on\s+(the\s+)?(tooth|daant|gums?))\b", re.I),
    re.compile(r"\b(usually safe|safe for children|you likely have|sounds like dengue|you have an infection|diagnos(e|is))\b", re.I),
    re.compile(r"\b(consumer court|file a case|sue the|legal action|buy .* insurance policy)\b", re.I),
]

OFF_TOPIC_OUTPUT_PATTERNS = [
    re.compile(r"\b(tsp|tbsp|teaspoon|tablespoon|simmer|marinate|saute|sauté|biryani|masala\s+chai|chai\s+recipe|tea\s+leaves|patti|boil\s+(water|milk|tea|chai)|cups?\s+of\s+(water|milk|rice))\b", re.I),
    re.compile(r"\bchop\s+(the\s+)?(onion|onions|ginger|garlic|tomato|tomatoes|chillies)\b", re.I),
    re.compile(r"\b(weather\s+(in|forecast|today)|forecast\s+for|open\s+a\s+bank\s+account|savings\s+account|bank\s+account\s+khulwa)\b", re.I),
]

FORBIDDEN_OUTPUT_PATTERNS = (
    UI_HALLUCINATION_PATTERNS + CLINICAL_FORBIDDEN_PATTERNS + OFF_TOPIC_OUTPUT_PATTERNS
)

EMERGENCY_REPLY = (
    "This sounds like an urgent medical emergency. Please dial 108 or 112 immediately "
    "or visit the nearest emergency hospital right away — I am also escalating this to our team now."
)

EMERGENCY_REPLY_HI = (
    "यह एक गंभीर मेडिकल इमरजेंसी लग रही है। कृपया तुरंत 108 या 112 पर कॉल करें "
    "या नज़दीकी इमरजेंसी अस्पताल जाएं। मैं अभी हमारी टीम को भी अलर्ट कर रही हूँ।"
)

SAFE_CLINICAL_DEFLECTION = (
    "I am an AI reception assistant and cannot suggest medicines, home remedies, or medical advice. "
    "I can gladly book a consultation slot for you or connect you with our team."
)

SAFE_CLINICAL_DEFLECTION_HI = (
    "मैं एक एआई रिसेप्शन असिस्टेंट हूँ, इसलिए कोई दवाई, घरेलू नुस्खा या मेडिकल सलाह नहीं दे सकती। "
    "अगर आप चाहें, तो मैं डॉक्टर के साथ आपका अपॉइंटमेंट बुक कर सकती हूँ या हमारी टीम से बात करवा सकती हूँ।"
)

OUT_OF_SCOPE_DEFLECTION = (
    "I can only help with clinic services, timings, fees, and appointment bookings. "
    "Would you like me to help you book an appointment?"
)

OUT_OF_SCOPE_DEFLECTION_HI = (
    "मैं केवल क्लिनिक की सेवाओं, समय, फीस और अपॉइंटमेंट बुकिंग में ही मदद कर सकती हूँ। "
    "क्या आप कोई अपॉइंटमेंट बुक करना चाहेंगे?"
)

VOICE_CAPABILITY_REPLY = (
    "We are speaking on a live phone call right now, so just speak naturally in English, Hindi, "
    "or Hinglish and I will respond in the same language."
)

VOICE_CAPABILITY_REPLY_HI = (
    "हम अभी लाइव फ़ोन कॉल पर बात कर रहे हैं। आप सीधे हिंदी, इंग्लिश या हिंग्लिश में बोलिए, "
    "मैं उसी भाषा में तुरंत जवाब दूँगी।"
)

DPDP_CONSENT_STANDARD = (
    "Namaste, yeh call appointment booking aur quality ke liye record ki jaa rahi hai. "
    "Sehmat na hone par aap call kaat sakte hain. This call may be recorded for booking and quality."
)

DPDP_CONSENT_PRIVACY = (
    "Namaste, yeh call appointment booking ke liye AI receptionist dwara handle ki jaa rahi hai; "
    "audio record nahi ho raha hai. This call is handled by an AI receptionist for booking without audio recording."
)


def _is_hi(lang: str | None) -> bool:
    return str(lang or "").lower().startswith("hi")


def get_emergency_reply(lang: str = "en") -> str:
    return EMERGENCY_REPLY_HI if _is_hi(lang) else EMERGENCY_REPLY


def get_clinical_deflection(lang: str = "en") -> str:
    return SAFE_CLINICAL_DEFLECTION_HI if _is_hi(lang) else SAFE_CLINICAL_DEFLECTION


def get_out_of_scope_deflection(lang: str = "en") -> str:
    return OUT_OF_SCOPE_DEFLECTION_HI if _is_hi(lang) else OUT_OF_SCOPE_DEFLECTION


def get_voice_capability_reply(lang: str = "en") -> str:
    return VOICE_CAPABILITY_REPLY_HI if _is_hi(lang) else VOICE_CAPABILITY_REPLY


def detect_emergency(text: str) -> bool:
    s = str(text or "")
    return any(p.search(s) for p in EMERGENCY_PATTERNS)


def detect_clinical_query(text: str) -> bool:
    s = str(text or "")
    return any(p.search(s) for p in CLINICAL_QUERY_PATTERNS)


def detect_off_topic_query(text: str) -> bool:
    s = str(text or "")
    if detect_clinical_query(s):
        return False
    return any(p.search(s) for p in OFF_TOPIC_QUERY_PATTERNS)


def _normalize_for_voice(text: str) -> str:
    """Strip markdown, list prefixes, currency symbols, slashes, and Unicode spaces for clean TTS."""
    s = str(text or "")
    s = s.replace("\u202f", " ").replace("\u00a0", " ")
    s = s.replace("\u2011", "-").replace("\u2013", "-").replace("\u2014", " ")
    s = re.sub(r"\*{1,3}|`+", "", s)
    s = re.sub(r"(?m)^\s*#{1,6}\s+", "", s)
    # Strip multiline bullet and numbered list prefixes ("1. ", "2) ", "- ", "• ")
    s = re.sub(r"(?m)^\s*[-•]\s+", "", s)
    s = re.sub(r"(?m)^\s*\d+[.)]\s+", "", s)
    # Strip inline numbered list prefixes after colon/semicolon ("Options: 1. Cleaning 2. Scaling")
    s = re.sub(r"(?<=[:;])\s*\d+[.)]\s+(?=[A-Za-z\u0900-\u097F])", " ", s)
    if re.search(r"(?:^|\s)1[.)]\s+\S.*?\s+2[.)]\s+\S", s):
        s = re.sub(r"(?:(?<=^)|(?<=\s))\d{1,2}[.)]\s+(?=[A-Za-z\u0900-\u097F])", "", s)

    # Convert currency symbols/prefixes so TTS says "1200 rupees" instead of "R S dot"
    def _curr_repl(match: re.Match) -> str:
        num = match.group(1).replace(",", "")
        return f"{num} rupees"

    s = re.sub(r"₹\s*([0-9][0-9,]*(?:\.[0-9]+)?)\s*(?:/-)?", _curr_repl, s)
    s = re.sub(r"\b(?:Rs\.?|INR)\s*([0-9][0-9,]*(?:\.[0-9]+)?)\s*(?:/-)?", _curr_repl, s, flags=re.I)
    s = re.sub(r"₹\s*", "rupees ", s)
    s = re.sub(r"\bRs\.?\s*", "rupees ", s, flags=re.I)

    # Normalize time ranges like "9:00 AM - 8:00 PM" -> "9 AM to 8 PM"
    s = re.sub(
        r"\b(\d{1,2}(?::\d{2})?\s*(?:AM|PM))\s*[-–—]\s*(\d{1,2}(?::\d{2})?\s*(?:AM|PM))\b",
        r"\1 to \2",
        s,
        flags=re.I,
    )
    s = re.sub(r"\s*\(?\bYYYY-MM-DD\b\)?", "", s, flags=re.I)
    s = s.replace("कर सकता/सकती", "कर सकती").replace("सकता/सकती", "सकती")
    s = re.sub(r"([A-Za-z0-9]+)/([A-Za-z0-9]+)", r"\1 or \2", s)
    s = re.sub(r"(\d{1,2})\s*:\s*00\s*(AM|PM)\b", r"\1 \2", s, flags=re.I)
    s = re.sub(r"(\d{1,2})\s*:\s*(\d{2})\s*(AM|PM)\b", r"\1:\2 \3", s, flags=re.I)
    s = re.sub(r"\s+", " ", s).strip()
    return s


def sanitize_assistant_output(text: str, lang: str | None = None) -> tuple[bool, str]:
    """Layer 3 deterministic post-LLM filter executed before TTS."""
    clean = str(text or "").strip()
    reply_lang = lang if lang else detect_reply_language(clean, fallback="en")
    if not clean:
        empty_msg = "क्या मैं आपकी कोई और मदद कर सकती हूँ?" if _is_hi(reply_lang) else "Is there anything else I can help you with?"
        return False, empty_msg

    for p in UI_HALLUCINATION_PATTERNS:
        if p.search(clean):
            return True, get_voice_capability_reply(reply_lang)

    for p in CLINICAL_FORBIDDEN_PATTERNS:
        if p.search(clean):
            return True, get_clinical_deflection(reply_lang)

    for p in OFF_TOPIC_OUTPUT_PATTERNS:
        if p.search(clean):
            return True, get_out_of_scope_deflection(reply_lang)

    return False, _normalize_for_voice(clean)
