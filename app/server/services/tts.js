// server/services/tts.js
// Text-to-Speech (India-resident primary: Sarvam Bulbul v3 & Azure centralindia, Deepgram fallback).
// ElevenLabs is restricted strictly to explicit `el_*` custom voices or emergency fallback.
import { config, isReal } from '../config.js';

const SARVAM_SPEAKERS_V3 = new Set([
  'shubh', 'aditya', 'ritu', 'priya', 'neha', 'rahul', 'pooja', 'rohan',
  'simran', 'kavya', 'amit', 'dev', 'ishita', 'shreya', 'ratan', 'varun',
  'manan', 'sumit', 'roopa', 'kabir', 'aayan', 'ashutosh', 'advait',
  'amelia', 'sophia',
]);

const SARVAM_MALE_SPEAKERS = new Set([
  'shubh', 'aditya', 'rahul', 'rohan', 'amit', 'dev', 'ratan', 'varun',
  'manan', 'sumit', 'kabir', 'aayan', 'ashutosh', 'advait',
]);

const LANGUAGE_ALIASES = {
  hi: 'hi-IN',
  'hi-in': 'hi-IN',
  hindi: 'hi-IN',
  hinglish: 'hi-IN',
  'hindi (romanized)': 'hi-IN',
  'hinglish (code-switched)': 'hi-IN',
  en: 'en-IN',
  'en-in': 'en-IN',
  'en-us': 'en-IN',
  'en-gb': 'en-IN',
  english: 'en-IN',
  'english (indian)': 'en-IN',
  'indian english': 'en-IN',
  ta: 'ta-IN',
  'ta-in': 'ta-IN',
  tamil: 'ta-IN',
  te: 'te-IN',
  'te-in': 'te-IN',
  telugu: 'te-IN',
  kn: 'kn-IN',
  'kn-in': 'kn-IN',
  kannada: 'kn-IN',
  ml: 'ml-IN',
  'ml-in': 'ml-IN',
  malayalam: 'ml-IN',
  mr: 'mr-IN',
  'mr-in': 'mr-IN',
  marathi: 'mr-IN',
  gu: 'gu-IN',
  'gu-in': 'gu-IN',
  gujarati: 'gu-IN',
  bn: 'bn-IN',
  'bn-in': 'bn-IN',
  bengali: 'bn-IN',
  pa: 'pa-IN',
  'pa-in': 'pa-IN',
  punjabi: 'pa-IN',
  od: 'od-IN',
  'od-in': 'od-IN',
  or: 'od-IN',
  'or-in': 'od-IN',
  odia: 'od-IN',
};

const SCRIPT_LANG_DETECT = [
  ['ta-IN', /[\u0B80-\u0BFF]/],
  ['te-IN', /[\u0C00-\u0C7F]/],
  ['kn-IN', /[\u0C80-\u0CFF]/],
  ['ml-IN', /[\u0D00-\u0D7F]/],
  ['gu-IN', /[\u0A80-\u0AFF]/],
  ['bn-IN', /[\u0980-\u09FF]/],
  ['pa-IN', /[\u0A00-\u0A7F]/],
  ['hi-IN', /[\u0900-\u097F]/],
];

const AZURE_VOICES_BY_LANG = {
  'en-IN': { female: 'en-IN-NeerjaNeural', male: 'en-IN-PrabhatNeural' },
  'hi-IN': { female: 'hi-IN-SwaraNeural', male: 'hi-IN-MadhurNeural' },
  'ta-IN': { female: 'ta-IN-PallaviNeural', male: 'ta-IN-ValluvarNeural' },
  'te-IN': { female: 'te-IN-ShrutiNeural', male: 'te-IN-MohanNeural' },
  'kn-IN': { female: 'kn-IN-SapnaNeural', male: 'kn-IN-GaganNeural' },
  'ml-IN': { female: 'ml-IN-SobhanaNeural', male: 'ml-IN-MidhunNeural' },
  'mr-IN': { female: 'mr-IN-AarohiNeural', male: 'mr-IN-ManoharNeural' },
  'gu-IN': { female: 'gu-IN-DhwaniNeural', male: 'gu-IN-NiranjanNeural' },
  'bn-IN': { female: 'bn-IN-TanishaaNeural', male: 'bn-IN-BashkarNeural' },
  'pa-IN': { female: 'pa-IN-VaaniNeural', male: 'pa-IN-OjasNeural' },
};

/**
 * Normalize raw LLM / UI text so neural & browser TTS reads cleanly without
 * speaking markdown tokens, "R S dot", slash characters, or list numbers.
 * @param {string} text
 * @returns {string}
 */
export function normalizeForSpeech(text) {
  let s = String(text || '');
  if (!s.trim()) return '';

  // Remove numbered/bulleted list prefixes at line starts
  s = s.replace(/^\s*\d+[.)]\s+/gm, '');
  s = s.replace(/^\s*[-*•]\s+/gm, '');

  // Strip markdown formatting characters
  s = s.replace(/[*_`#]/g, '');

  // Expand honorifics
  s = s.replace(/\bDr\.\s*/gi, 'Doctor ');

  // Expand Indian currency notations (₹1,200 / Rs. 1,200 / INR 500 -> 1200 rupees)
  s = s.replace(/(?:₹|Rs\.?|INR)\s*([0-9][0-9,]*(?:\.[0-9]+)?)/gi, (_, num) => `${num.replace(/,/g, '')} rupees`);
  s = s.replace(/₹/g, ' rupees ');
  s = s.replace(/\bRs\.?(?=\s|$)/gi, 'rupees');

  // Expand time & weekday ranges (9 AM–8 PM, 9:00 AM - 8:00 PM, Mon–Sat -> ... to ...)
  s = s.replace(
    /(\b\d{1,2}(?::\d{2})?\s*(?:AM|PM|am|pm)?)\s*[–—-]\s*(\d{1,2}(?::\d{2})?\s*(?:AM|PM|am|pm)\b)/g,
    '$1 to $2'
  );
  s = s.replace(
    /\b(Mon(?:day)?|Tue(?:sday)?|Wed(?:nesday)?|Thu(?:rsday)?|Fri(?:day)?|Sat(?:urday)?|Sun(?:day)?)\s*[–—-]\s*(Mon(?:day)?|Tue(?:sday)?|Wed(?:nesday)?|Thu(?:rsday)?|Fri(?:day)?|Sat(?:urday)?|Sun(?:day)?)\b/gi,
    '$1 to $2'
  );
  s = s.replace(/(\b\d{1,3})\s*[–—]\s*(\d{1,3}\b)/g, '$1 to $2');

  // Expand slashes outside URLs (e.g. SMS/WhatsApp -> SMS or WhatsApp)
  s = s.replace(/(?<!https?:)\/(?!\/)/gi, ' or ');

  // Collapse whitespace cleanly
  return s.replace(/\s*\n+\s*/g, ' ').replace(/\s{2,}/g, ' ').trim();
}

/**
 * Parse and clamp speech pace into [0.5, 2.0].
 * Supports numeric values as well as 'slow' | 'normal' | 'fast' legacy strings.
 * @param {number|string|null|undefined} raw
 * @returns {number}
 */
export function parseSpeechPace(raw) {
  if (raw === undefined || raw === null || raw === '') return 1.0;
  const str = String(raw).trim().toLowerCase();
  if (str === 'slow') return 0.88;
  if (str === 'normal' || str === 'medium') return 1.0;
  if (str === 'fast') return 1.15;
  const num = Number(raw);
  if (!Number.isFinite(num)) return 1.0;
  const clamped = Math.max(0.5, Math.min(2.0, num));
  return Math.round(clamped * 100) / 100;
}

/**
 * Resolve input language name or BCP-47 tag to a canonical Indian BCP-47 code.
 * @param {string} [language]
 * @param {string} [text]
 * @returns {string}
 */
export function resolveLanguageCode(language, text = '') {
  const key = String(language || '').trim().toLowerCase();
  if (key && key !== 'auto' && LANGUAGE_ALIASES[key]) {
    return LANGUAGE_ALIASES[key];
  }
  if (/^[a-z]{2}-in$/i.test(key)) {
    return `${key.slice(0, 2).toLowerCase()}-IN`;
  }
  for (const [code, rx] of SCRIPT_LANG_DETECT) {
    if (rx.test(String(text || ''))) return code;
  }
  if (key && /^[a-z]{2}-[a-z]{2}$/i.test(key)) {
    return `${key.slice(0, 2).toLowerCase()}-${key.slice(3, 5).toUpperCase()}`;
  }
  return 'en-IN';
}

function getAzureVoiceForLang(langCode, gender = 'female') {
  const pair = AZURE_VOICES_BY_LANG[langCode] || AZURE_VOICES_BY_LANG['en-IN'];
  return gender === 'male' ? pair.male : pair.female;
}

/**
 * Map UI/DB voice IDs (including legacy sarvam_bulbul_v2 / sarvam_saaras_v2 / azure_*)
 * to valid Sarvam bulbul:v3 speakers, Azure Neural voices, or Deepgram/ElevenLabs models.
 * @param {string} [voice]
 * @param {string} [langCode]
 */
export function resolveVoiceProfile(voice, langCode = 'en-IN') {
  const raw = String(voice || '').trim();
  const low = raw.toLowerCase();

  if (low.startsWith('el_')) {
    return {
      voiceId: raw,
      preferredProvider: 'elevenlabs',
      elevenLabsVoiceId: raw.slice(3),
      sarvamSpeaker: 'priya',
      azureVoice: getAzureVoiceForLang(langCode, 'female'),
      gender: 'female',
    };
  }

  if (low === 'azure_neerja' || low === 'en-in-neerjaneural' || low === 'hi-in-swaraneural') {
    return {
      voiceId: raw || 'azure_neerja',
      preferredProvider: 'azure',
      sarvamSpeaker: 'priya',
      azureVoice: getAzureVoiceForLang(langCode, 'female'),
      gender: 'female',
    };
  }

  if (low === 'azure_prabhat' || low === 'en-in-prabhatneural' || low === 'hi-in-madhurneural') {
    return {
      voiceId: raw || 'azure_prabhat',
      preferredProvider: 'azure',
      sarvamSpeaker: 'shubh',
      azureVoice: getAzureVoiceForLang(langCode, 'male'),
      gender: 'male',
    };
  }

  if (low === 'sarvam_saaras_v2' || low === 'saaras_v2' || low === 'saaras:v2') {
    return {
      voiceId: raw || 'sarvam_saaras_v2',
      preferredProvider: 'sarvam',
      sarvamSpeaker: 'shubh',
      azureVoice: getAzureVoiceForLang(langCode, 'male'),
      gender: 'male',
    };
  }

  if (
    low === 'sarvam_bulbul_v2' ||
    low === 'sarvam_bulbul_v3' ||
    low === 'bulbul:v2' ||
    low === 'bulbul:v3' ||
    low === 'bulbul_v2' ||
    low === 'bulbul_v3' ||
    low === 'sarvam_indic' ||
    low === 'deepgram_indic'
  ) {
    return {
      voiceId: raw || 'sarvam_bulbul_v2',
      preferredProvider: 'sarvam',
      sarvamSpeaker: 'priya',
      azureVoice: getAzureVoiceForLang(langCode, 'female'),
      gender: 'female',
    };
  }

  const stripped = low.startsWith('sarvam_') ? low.slice(7) : low;
  if (SARVAM_SPEAKERS_V3.has(stripped)) {
    const gender = SARVAM_MALE_SPEAKERS.has(stripped) ? 'male' : 'female';
    return {
      voiceId: raw,
      preferredProvider: 'sarvam',
      sarvamSpeaker: stripped,
      azureVoice: getAzureVoiceForLang(langCode, gender),
      gender,
    };
  }

  if (low.startsWith('aura')) {
    const gender = low.includes('orion') ? 'male' : 'female';
    return {
      voiceId: raw,
      preferredProvider: langCode === 'en-IN' ? 'deepgram' : 'sarvam',
      deepgramModel: raw,
      sarvamSpeaker: gender === 'male' ? 'shubh' : 'priya',
      azureVoice: getAzureVoiceForLang(langCode, gender),
      gender,
    };
  }

  const defaultSpeaker = SARVAM_SPEAKERS_V3.has((config.sarvam.ttsVoice || '').toLowerCase())
    ? config.sarvam.ttsVoice.toLowerCase()
    : 'priya';

  return {
    voiceId: raw || 'sarvam_bulbul_v2',
    preferredProvider: langCode !== 'en-IN' ? 'sarvam' : 'azure',
    sarvamSpeaker: defaultSpeaker,
    azureVoice: getAzureVoiceForLang(langCode, SARVAM_MALE_SPEAKERS.has(defaultSpeaker) ? 'male' : 'female'),
    gender: SARVAM_MALE_SPEAKERS.has(defaultSpeaker) ? 'male' : 'female',
  };
}

function detectAudioContentType(base64, fallback = 'audio/mpeg') {
  if (!base64) return fallback;
  if (base64.startsWith('UklGR')) return 'audio/wav';
  if (base64.startsWith('SUQz') || base64.startsWith('//')) return 'audio/mpeg';
  return fallback;
}

async function trySarvam(clean, { langCode, profile, pace, voice }) {
  if (!isReal('sarvam')) return null;
  const rawModel = String(config.sarvam.ttsModel || '').trim().toLowerCase();
  const model = !rawModel || rawModel.includes('v2') ? 'bulbul:v3' : config.sarvam.ttsModel;

  const basePayload = {
    inputs: [clean],
    target_language_code: langCode,
    speaker: profile.sarvamSpeaker || 'priya',
    model,
    pace,
    temperature: 0.6,
    speech_sample_rate: 24000,
    enable_preprocessing: true,
  };

  for (const useMp3 of [true, false]) {
    try {
      const body = useMp3 ? { ...basePayload, output_audio_codec: 'mp3' } : basePayload;
      const res = await fetch('https://api.sarvam.ai/text-to-speech', {
        method: 'POST',
        headers: {
          'api-subscription-key': config.sarvam.key,
          'content-type': 'application/json',
        },
        body: JSON.stringify(body),
        signal: AbortSignal.timeout(12_000),
      });
      if (res.ok) {
        const data = await res.json();
        const b64 = data.audios?.[0];
        if (b64) {
          return {
            mode: 'audio',
            provider: 'sarvam',
            audioBase64: b64,
            contentType: detectAudioContentType(b64, useMp3 ? 'audio/mpeg' : 'audio/wav'),
            text: clean,
            voice: voice || profile.sarvamSpeaker,
            language: langCode,
            pace,
          };
        }
      } else if (useMp3 && res.status === 400) {
        continue; // Retry once without output_audio_codec if rejected
      }
      break;
    } catch {
      if (!useMp3) break;
    }
  }
  return null;
}

async function tryAzure(clean, { langCode, profile, pace, voice }) {
  if (!isReal('azureSpeech')) return null;
  try {
    const azureVoice = profile.azureVoice || getAzureVoiceForLang(langCode, profile.gender);
    const xmlLang = /^[a-z]{2}-[A-Z]{2}$/.test(azureVoice.slice(0, 5)) ? azureVoice.slice(0, 5) : langCode;
    const pct = Math.round((pace - 1) * 100);
    const rateAttr = `${pct >= 0 ? '+' : ''}${pct}%`;
    const ssml = `<speak version='1.0' xml:lang='${xmlLang}'><voice name='${azureVoice}'><prosody rate='${rateAttr}'>${escapeXml(clean)}</prosody></voice></speak>`;
    const res = await fetch(`https://${config.azureSpeech.region}.tts.speech.microsoft.com/cognitiveservices/v1`, {
      method: 'POST',
      headers: {
        'Ocp-Apim-Subscription-Key': config.azureSpeech.key,
        'Content-Type': 'application/ssml+xml',
        'X-Microsoft-OutputFormat': 'audio-16khz-128kbitrate-mono-mp3',
      },
      body: ssml,
      signal: AbortSignal.timeout(12_000),
    });
    if (res.ok) {
      const buf = Buffer.from(await res.arrayBuffer());
      if (buf.length > 0) {
        return {
          mode: 'audio',
          provider: 'azure-centralindia',
          audioBase64: buf.toString('base64'),
          contentType: 'audio/mpeg',
          text: clean,
          voice: voice || azureVoice,
          language: langCode,
          pace,
        };
      }
    }
  } catch {
    // Fall through to next provider
  }
  return null;
}

async function tryDeepgram(clean, { langCode, profile, pace, voice }) {
  if (!isReal('deepgram')) return null;
  try {
    const model = profile.deepgramModel || (voice && voice.startsWith('aura') ? voice : config.deepgram.ttsModel) || 'aura-asteria-en';
    const res = await fetch(`https://api.deepgram.com/v1/speak?model=${encodeURIComponent(model)}`, {
      method: 'POST',
      headers: { authorization: `Token ${config.deepgram.key}`, 'content-type': 'application/json' },
      body: JSON.stringify({ text: clean }),
      signal: AbortSignal.timeout(12_000),
    });
    if (res.ok) {
      const buf = Buffer.from(await res.arrayBuffer());
      if (buf.length > 0) {
        return {
          mode: 'audio',
          provider: 'deepgram',
          audioBase64: buf.toString('base64'),
          contentType: 'audio/mpeg',
          text: clean,
          voice: voice || model,
          language: langCode,
          pace,
        };
      }
    }
  } catch {
    // Fall through to next provider
  }
  return null;
}

async function tryElevenLabs(clean, { langCode, voiceId, pace, voice }) {
  if (!isReal('elevenlabs')) return null;
  try {
    const targetId = voiceId || '21m00Tcm4TlvDq8ikWAM';
    const res = await fetch(`https://api.elevenlabs.io/v1/text-to-speech/${encodeURIComponent(targetId)}`, {
      method: 'POST',
      headers: { 'xi-api-key': config.elevenlabs.key, 'content-type': 'application/json' },
      body: JSON.stringify({ text: clean, model_id: 'eleven_turbo_v2_5' }),
      signal: AbortSignal.timeout(12_000),
    });
    if (res.ok) {
      const buf = Buffer.from(await res.arrayBuffer());
      if (buf.length > 0) {
        return {
          mode: 'audio',
          provider: 'elevenlabs',
          audioBase64: buf.toString('base64'),
          contentType: 'audio/mpeg',
          text: clean,
          voice: voice || `el_${targetId}`,
          language: langCode,
          pace,
        };
      }
    }
  } catch {
    // Fall through cleanly
  }
  return null;
}

/**
 * Strip ID3v2 header from an MP3 buffer so consecutive MP3 segments can be merged cleanly.
 */
function stripId3v2Header(buf) {
  if (buf.length >= 10 && buf[0] === 0x49 && buf[1] === 0x44 && buf[2] === 0x33) {
    const tagSize =
      ((buf[6] & 0x7f) << 21) |
      ((buf[7] & 0x7f) << 14) |
      ((buf[8] & 0x7f) << 7) |
      (buf[9] & 0x7f);
    const offset = 10 + tagSize;
    if (offset < buf.length) return buf.subarray(offset);
  }
  return buf;
}

/**
 * Combine multiple synthesized MP3 audio segments into one seamless MP3 result when compatible.
 * @param {Array<object>} segments
 * @returns {object|null}
 */
export function combineMp3Segments(segments) {
  if (!Array.isArray(segments) || segments.length === 0) return null;
  if (segments.length === 1) return segments[0];
  if (!segments.every((s) => s?.mode === 'audio' && s?.audioBase64 && s?.contentType === 'audio/mpeg')) {
    return null;
  }
  const buffers = segments.map((s, idx) => {
    const raw = Buffer.from(s.audioBase64, 'base64');
    return idx === 0 ? raw : stripId3v2Header(raw);
  });
  const combined = Buffer.concat(buffers);
  const last = segments[segments.length - 1];
  return {
    mode: 'audio',
    provider: Array.from(new Set(segments.map((s) => s.provider))).join('+'),
    audioBase64: combined.toString('base64'),
    contentType: 'audio/mpeg',
    text: segments.map((s) => s.text).filter(Boolean).join(' '),
    voice: last.voice,
    language: last.language,
    pace: last.pace,
  };
}

/**
 * Synthesize text to speech with India-resident primary providers and safe fallbacks.
 * @param {string} text
 * @param {{voice?:string, language?:string, speechPace?:number|string}} opts
 * @returns {Promise<{mode:'audio'|'browser', provider:string, audioBase64?:string, contentType?:string, text:string, voice?:string, language?:string, pace?:number}>}
 */
export async function synthesize(text, { voice, language, speechPace } = {}) {
  const clean = normalizeForSpeech(text).slice(0, 2000);
  const pace = parseSpeechPace(speechPace);
  const langCode = resolveLanguageCode(language, clean);
  const profile = resolveVoiceProfile(voice, langCode);

  if (!clean) {
    return { mode: 'browser', provider: 'mock', text: '', voice: profile.voiceId, language: langCode, pace };
  }

  // 1. Explicit custom-cloned ElevenLabs voice (el_<voiceId>)
  if (profile.preferredProvider === 'elevenlabs' && profile.elevenLabsVoiceId) {
    const el = await tryElevenLabs(clean, { langCode, voiceId: profile.elevenLabsVoiceId, pace, voice });
    if (el) return el;
  }

  // Build ordered fallback chain honoring selected voice & Indian language needs
  const order = [];
  if (profile.preferredProvider === 'azure') {
    order.push('azure', 'sarvam', 'deepgram');
  } else if (profile.preferredProvider === 'deepgram' && langCode === 'en-IN') {
    order.push('deepgram', 'azure', 'sarvam');
  } else if (profile.preferredProvider === 'sarvam' || langCode !== 'en-IN') {
    order.push('sarvam', 'azure', 'deepgram');
  } else {
    order.push('azure', 'sarvam', 'deepgram');
  }

  const runners = {
    sarvam: () => trySarvam(clean, { langCode, profile, pace, voice }),
    azure: () => tryAzure(clean, { langCode, profile, pace, voice }),
    deepgram: () => tryDeepgram(clean, { langCode, profile, pace, voice }),
  };

  for (const step of order) {
    const out = await runners[step]();
    if (out) return out;
  }

  // Last-resort ElevenLabs fallback only if no primary TTS succeeded
  const fallbackEl = await tryElevenLabs(clean, { langCode, voiceId: '21m00Tcm4TlvDq8ikWAM', pace, voice });
  if (fallbackEl) return fallbackEl;

  // Mock / unconfigured fallback: instruct browser to speak normalized text locally.
  return {
    mode: 'browser',
    provider: 'mock',
    text: clean,
    voice: profile.voiceId,
    language: langCode,
    pace,
  };
}

function escapeXml(s) {
  return String(s).replace(/[<>&'"]/g, (c) => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;', "'": '&apos;', '"': '&quot;' }[c]));
}
