// web/src/lib/multilingualEngine.js
// Multilingual Code-Switching Engine: As per Customer & As per Model

export const ADAPTATION_STRATEGIES = [
  {
    id: 'auto_mirror',
    badge: 'RECOMMENDED',
    name: 'Adaptive Auto-Mirroring',
    subtitle: 'Customer-First Dynamic Mirroring',
    desc: 'Listens to caller in real time; instantly switches and replies in the exact language & dialect the customer is using (Hindi, Hinglish, English, or Regional Indic).',
  },
  {
    id: 'bilingual_hinglish',
    badge: 'URBAN INDIA',
    name: 'Bilingual Hinglish Fusion',
    subtitle: 'Modern Conversational Blend',
    desc: 'Fluidly blends Hindi & English for natural relatability, regardless of whether the customer begins in Hindi or English.',
  },
  {
    id: 'enforce_primary',
    badge: 'FORMAL',
    name: 'Primary Language Anchor',
    subtitle: 'Strict Language Enforcement',
    desc: 'Understands customer in any of the 14 Indian languages, but consistently responds in your designated primary business language.',
  },
];

export const HINDI_MODELS = [
  { id: 'sarvam_bulbul_v2', name: 'Sarvam AI — Bulbul v2 (Female)', desc: 'Warm, natural Indian female accent tuned for clinic & salon reception.', tag: 'Primary Indic' },
  { id: 'sarvam_saaras_v2', name: 'Sarvam AI — Saaras v2 (Male)', desc: 'Authoritative, calm Indian male voice suited for enterprise & finance.', tag: 'Enterprise Indic' },
  { id: 'el_21m00Tcm4TlvDq8ikWAM', name: 'ElevenLabs — Multilingual v2', desc: 'Hyper-expressive studio grade cross-lingual synthesis.', tag: 'Studio HD' },
];

export const ENGLISH_MODELS = [
  { id: 'aura-asteria-en', name: 'Deepgram Aura — Asteria (Female)', desc: 'Ultra-low latency (<300ms) clear conversational tone.', tag: '<300ms Latency' },
  { id: 'aura-orion-en', name: 'Deepgram Aura — Orion (Male)', desc: 'Deep, reassuring male voice for professional services.', tag: '<300ms Latency' },
  { id: 'aura-luna-en', name: 'Deepgram Aura — Luna (Female)', desc: 'Brisk and energetic voice for fast customer intake.', tag: '<300ms Latency' },
  { id: 'el_21m00Tcm4TlvDq8ikWAM', name: 'ElevenLabs — Rachel (Female)', desc: 'Hyper-expressive studio grade conversational voice.', tag: 'Studio HD' },
];

export const REGIONAL_INDIC_MODELS = [
  { id: 'sarvam_indic', name: 'Sarvam Multi-Indic Neural Engine', desc: 'Native models for Tamil, Telugu, Kannada, Marathi, Bengali, Gujarati, Punjabi.', tag: '10+ Languages' },
  { id: 'deepgram_indic', name: 'Deepgram Nova-2 Indic + Sarvam TTS', desc: 'Hybrid pipeline: Deepgram regional STT coupled with Sarvam voice synthesis.', tag: 'Hybrid Pipeline' },
];

export const SAMPLE_CUSTOMER_PROMPTS = [
  {
    lang: 'Hindi',
    flag: '🇮🇳',
    text: 'नमस्ते डॉक्टर साहब, क्या कल दोपहर में 3 बजे का अपॉइंटमेंट मिल सकता है? फीस कितनी होगी?',
    label: 'Customer speaks Pure Hindi',
  },
  {
    lang: 'Hinglish',
    flag: '🔄',
    text: 'Mujhe Dr. Meera se consult karna hai for root canal pain. Saturday clinic khula rahega kya?',
    label: 'Customer speaks Hinglish Blend',
  },
  {
    lang: 'English',
    flag: '🌐',
    text: 'Hi there, could you tell me your consultation charges and whether you accept Star Health insurance?',
    label: 'Customer speaks English',
  },
  {
    lang: 'Gujarati',
    flag: '🏛️',
    text: 'નમસ્તે, કાલ માટે ડોક્ટરની એપોઇન્ટમેન્ટ બુક થઈ શકે છે? કન્સલ્ટેશન ફી કેટલી છે?',
    label: 'Customer speaks Gujarati (Indic)',
  },
];

const SCRIPT_REGEXES = {
  Hindi: /[\u0900-\u097F]/, // Devanagari
  Bengali: /[\u0980-\u09FF]/,
  Punjabi: /[\u0A00-\u0A7F]/,
  Gujarati: /[\u0A80-\u0AFF]/,
  Tamil: /[\u0B80-\u0BFF]/,
  Telugu: /[\u0C00-\u0C7F]/,
  Kannada: /[\u0C80-\u0CFF]/,
};

const HINDI_ROMAN_KEYWORDS = new Set([
  'namaste', 'namaskar', 'pranam', 'kripya',
  'haan', 'nahi', 'nahin', 'na', 'kya', 'kyun', 'kaise', 'kab', 'kahan', 'kitna', 'kitne', 'kitni',
  'aap', 'tum', 'hum', 'main', 'mera', 'meri', 'mere', 'apka', 'apki', 'apke',
  'karna', 'kariye', 'kijiye', 'chahiye', 'hoga', 'hogi', 'hota', 'hoti',
  'batao', 'bataiye', 'dekho', 'suno', 'boliye', 'madad',
  'shukriya', 'dhanyawad', 'theek', 'accha', 'achha', 'sahi',
  'kal', 'aaj', 'parso', 'subah', 'shaam', 'dopahar', 'raat', 'baje',
  'doctor', 'appointment', 'booking', 'ke', 'liye', 'se', 'ko', 'hai', 'hain', 'ho',
  'paisa', 'rupaye', 'fees', 'shulk', 'khula', 'band'
]);

/**
 * Simulates real-time customer language detection and neural model routing.
 */
export function simulateLanguageRouting(customerText, settings = {}) {
  const clean = String(customerText || '').trim();
  if (!clean) {
    return null;
  }

  const mode = settings.multilingual_mode || 'auto_mirror';
  const hindiModelId = settings.hindi_model || 'sarvam_bulbul_v2';
  const englishModelId = settings.english_model || 'aura-asteria-en';
  const regionalModelId = settings.regional_model || 'sarvam_indic';

  // 1. Check Indic Scripts
  for (const [lang, rx] of Object.entries(SCRIPT_REGEXES)) {
    if (rx.test(clean)) {
      const isHindi = lang === 'Hindi';
      const routedModelId = isHindi ? hindiModelId : regionalModelId;
      const routedModelName = isHindi
        ? HINDI_MODELS.find((m) => m.id === routedModelId)?.name || 'Sarvam AI Bulbul v2'
        : REGIONAL_INDIC_MODELS.find((m) => m.id === routedModelId)?.name || 'Sarvam Multi-Indic Engine';

      return {
        detectedLanguage: lang,
        confidence: 99,
        scriptType: `${lang} Native Script`,
        customerIntent: 'Inquiry & Schedule Booking',
        routedModelId,
        routedModelName,
        audioVoiceId: isHindi ? 'sarvam_bulbul_v2' : 'sarvam_bulbul_v2',
        appliedStrategy: mode === 'auto_mirror' ? `Auto-Mirror in ${lang}` : mode === 'bilingual_hinglish' ? 'Respond in Hinglish Fusion' : `Anchor in ${settings.primary_language || 'English'}`,
        agentReply: isHindi
          ? 'नमस्ते! जी हाँ, कल दोपहर 3:00 बजे का स्लॉट उपलब्ध है। हमारी कंसल्टेशन फीस मात्र ₹300 है। क्या मैं आपका अपॉइंटमेंट कन्फर्म कर दूँ?'
          : `નમસ્તે! હા, કાલ માટે એપોઇન્ટમેન્ટ ઉપલબ્ધ છે. કન્સલ્ટેશન ફી ₹300 છે. શું હું તમારું બુકિંગ કન્ફર્મ કરું?`,
      };
    }
  }

  // 2. Check Romanized Keywords
  const words = clean.toLowerCase().replace(/[^a-z\s]/g, '').split(/\s+/).filter(Boolean);
  let hindiCount = 0;
  for (const w of words) {
    if (HINDI_ROMAN_KEYWORDS.has(w)) hindiCount++;
  }

  const ratio = words.length > 0 ? hindiCount / words.length : 0;

  if (ratio >= 0.40 || hindiCount >= 3) {
    return {
      detectedLanguage: 'Hindi (Romanized)',
      confidence: Math.round(Math.min(99, 75 + ratio * 30)),
      scriptType: 'Romanized Hindi (Latin)',
      customerIntent: 'Inquiry & Slot Booking',
      routedModelId: hindiModelId,
      routedModelName: HINDI_MODELS.find((m) => m.id === hindiModelId)?.name || 'Sarvam AI Bulbul v2',
      audioVoiceId: hindiModelId,
      appliedStrategy: mode === 'auto_mirror' ? 'Auto-Mirror in Hindi' : mode === 'bilingual_hinglish' ? 'Respond in Hinglish' : `Anchor in ${settings.primary_language || 'English'}`,
      agentReply: 'Namaste! Haan ji, kal doctor se consultation bilkul possible hai. Clinic consultation charges ₹300 hain. Kya main aapka naam note kar loon?',
    };
  }

  if (ratio >= 0.12 || hindiCount >= 1) {
    return {
      detectedLanguage: 'Hinglish (Code-Switched)',
      confidence: Math.round(Math.min(96, 80 + ratio * 20)),
      scriptType: 'Hinglish Mixed Code',
      customerIntent: 'Slot Check & Clinic Timings',
      routedModelId: hindiModelId,
      routedModelName: HINDI_MODELS.find((m) => m.id === hindiModelId)?.name || 'Sarvam AI Bulbul v2',
      audioVoiceId: hindiModelId,
      appliedStrategy: mode === 'auto_mirror' ? 'Auto-Mirror in Natural Hinglish' : 'Respond in Hinglish Fusion',
      agentReply: 'Hello! Yes, Dr. Meera Saturday ko available hain from 10 AM to 7 PM. Root canal consultation charges ₹300 hain. Should I book your slot for 6 PM?',
    };
  }

  // Default: English
  return {
    detectedLanguage: 'English',
    confidence: 98,
    scriptType: 'Standard English (Latin)',
    customerIntent: 'Pricing & Insurance Inbound',
    routedModelId: englishModelId,
    routedModelName: ENGLISH_MODELS.find((m) => m.id === englishModelId)?.name || 'Deepgram Aura Asteria',
    audioVoiceId: englishModelId,
    appliedStrategy: mode === 'auto_mirror' ? 'Auto-Mirror in English' : 'Enforce English Anchor',
    agentReply: 'Hello! Thank you for inquiring. Our consultation fee is ₹300, and we are empanelled with Star Health, HDFC Ergo, and ICICI Lombard for cashless claims. Would you like to schedule an appointment?',
  };
}
