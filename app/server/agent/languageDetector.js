// server/agent/languageDetector.js
// Multilingual Code-Switching Classifier: As per Customer & As per Model
// Detects Hindi, Hinglish, English, and regional Indic languages (Tamil, Telugu, Kannada, Gujarati, Bengali, Punjabi).

const SCRIPT_REGEXES = {
  hindi: /[\u0900-\u097F]/, // Devanagari (Hindi, Marathi)
  bengali: /[\u0980-\u09FF]/,
  punjabi: /[\u0A00-\u0A7F]/, // Gurmukhi
  gujarati: /[\u0A80-\u0AFF]/,
  tamil: /[\u0B80-\u0BFF]/,
  telugu: /[\u0C00-\u0C7F]/,
  kannada: /[\u0C80-\u0CFF]/,
};

const HINDI_ROMAN_KEYWORDS = new Set([
  'namaste', 'namaskar', 'pranam', 'kripya',
  'haan', 'nahi', 'nahin', 'na', 'kya', 'kyun', 'kaise', 'kab', 'kahan', 'kitna', 'kitne', 'kitni',
  'aap', 'tum', 'hum', 'main', 'mera', 'meri', 'mere', 'apka', 'apki', 'apke',
  'karna', 'kariye', 'kijiye', 'chahiye', 'hoga', 'hogi', 'hota', 'hoti', 'hote',
  'batao', 'bataiye', 'dekho', 'suno', 'boliye', 'madad',
  'shukriya', 'dhanyawad', 'theek', 'accha', 'achha', 'sahi',
  'kal', 'aaj', 'parso', 'subah', 'shaam', 'dopahar', 'raat', 'baje',
  'doctor', 'appointment', 'booking', 'ke', 'liye', 'se', 'ko', 'hai', 'hain', 'ho',
  'paisa', 'rupaye', 'fees', 'shulk', 'khula', 'band'
]);

const TAMIL_ROMAN_KEYWORDS = new Set(['vanakkam', 'epdi', 'irukinga', 'theriyuma', 'solunga', 'nandri', 'aama']);
const TELUGU_ROMAN_KEYWORDS = new Set(['namaskaram', 'ela', 'unnaru', 'cheppandi', 'dhanyavadalu', 'avunu']);

/**
 * Detect language from spoken/transcribed text.
 * @param {string} text
 * @returns {'hindi'|'english'|'hinglish'|'tamil'|'telugu'|'gujarati'|'bengali'|'punjabi'|'kannada'}
 */
export function detectLanguage(text = '') {
  const analysis = analyzeCustomerLanguage(text);
  return analysis.language;
}

/**
 * Comprehensive analysis of customer utterance: language, confidence, script, and recommended model routing.
 * @param {string} text
 * @param {object} tenantSettings
 */
export function analyzeCustomerLanguage(text = '', tenantSettings = {}) {
  const clean = String(text || '').trim();
  if (!clean) {
    return {
      language: (tenantSettings.primary_language || 'english').toLowerCase(),
      confidence: 1.0,
      script: 'latin',
      recommendedModel: tenantSettings.english_model || 'aura-asteria-en',
      responseStrategy: 'enforce_primary',
    };
  }

  // 1. Check Native Indic Unicode Scripts
  for (const [lang, rx] of Object.entries(SCRIPT_REGEXES)) {
    if (rx.test(clean)) {
      return {
        language: lang,
        confidence: 0.98,
        script: lang,
        recommendedModel:
          lang === 'hindi'
            ? tenantSettings.hindi_model || 'sarvam_bulbul_v2'
            : tenantSettings.regional_model || 'sarvam_indic',
        responseStrategy: 'auto_mirror',
      };
    }
  }

  // 2. Check Romanized regional keywords (Tamil, Telugu)
  const words = clean.toLowerCase().replace(/[^a-z\s]/g, '').split(/\s+/).filter(Boolean);
  if (!words.length) {
    return {
      language: 'english',
      confidence: 0.85,
      script: 'latin',
      recommendedModel: tenantSettings.english_model || 'aura-asteria-en',
      responseStrategy: 'auto_mirror',
    };
  }

  for (const w of words) {
    if (TAMIL_ROMAN_KEYWORDS.has(w)) {
      return {
        language: 'tamil',
        confidence: 0.92,
        script: 'latin',
        recommendedModel: tenantSettings.regional_model || 'sarvam_indic',
        responseStrategy: 'auto_mirror',
      };
    }
    if (TELUGU_ROMAN_KEYWORDS.has(w)) {
      return {
        language: 'telugu',
        confidence: 0.92,
        script: 'latin',
        recommendedModel: tenantSettings.regional_model || 'sarvam_indic',
        responseStrategy: 'auto_mirror',
      };
    }
  }

  // 3. Check Romanized Hindi / Hinglish keywords
  let hindiHits = 0;
  for (const w of words) {
    if (HINDI_ROMAN_KEYWORDS.has(w)) {
      hindiHits++;
    }
  }

  const ratio = hindiHits / words.length;

  if (ratio >= 0.45 || hindiHits >= 3) {
    return {
      language: 'hindi',
      confidence: Math.min(0.99, +(0.7 + ratio * 0.3).toFixed(2)),
      script: 'latin',
      recommendedModel: tenantSettings.hindi_model || 'sarvam_bulbul_v2',
      responseStrategy: 'auto_mirror',
    };
  }

  if (ratio >= 0.15 || hindiHits >= 1) {
    return {
      language: 'hinglish',
      confidence: Math.min(0.96, +(0.75 + ratio * 0.25).toFixed(2)),
      script: 'latin',
      recommendedModel: tenantSettings.hindi_model || 'sarvam_bulbul_v2',
      responseStrategy: 'auto_mirror',
    };
  }

  return {
    language: 'english',
    confidence: 0.95,
    script: 'latin',
    recommendedModel: tenantSettings.english_model || 'aura-asteria-en',
    responseStrategy: 'auto_mirror',
  };
}
