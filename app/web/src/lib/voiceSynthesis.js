// web/src/lib/voiceSynthesis.js
// Unified neural + static studio + Web Speech fallback audio engine.
// Supports HTMLAudioElement playback (base64 Blob or static URL), Web Audio
// AnalyserNode RMS level streaming for VoiceOrb/AudioVisualizer, AbortController
// cancellation, soft Web Audio tool chimes, and natural chunked Web Speech fallback.
import { apiUrl, getToken } from '../api.js';

export const VOICE_PROFILES = [
  {
    id: 'sarvam_bulbul_v2',
    name: 'Bulbul (Female)',
    provider: 'Sarvam AI · Bulbul v3',
    accent: 'Indian Hindi & English',
    gender: 'female',
    badge: 'Hindi / Hinglish Preset',
    desc: 'Warm Indian female voice powered by Sarvam Bulbul v3 for clinic & salon reception.',
    preferredNames: ['Lekha', 'Tara', 'Veena', 'Neerja', 'Swara', 'Google हिन्दी', 'Google English (India)', 'Sangeeta', 'Heera'],
    fallbackNames: ['Samantha', 'Victoria', 'Karen', 'Google UK English Female'],
    lang: 'hi-IN',
    pitch: 1.02,
    rateMultiplier: 1.0,
    sample: 'Namaste! Welcome to our clinic. Main aapki doctor consultation schedule karne mein madad kar sakti hoon. How can I help you today?',
  },
  {
    id: 'sarvam_saaras_v2',
    name: 'Saaras (Male)',
    provider: 'Sarvam AI · Bulbul v3',
    accent: 'Indian Hindi & English',
    gender: 'male',
    badge: 'Hindi / English Preset',
    desc: 'Calm Indian male voice powered by Sarvam Bulbul v3 for professional & enterprise desks.',
    preferredNames: ['Rishi', 'Aman', 'Prabhat', 'Madhur', 'Hemant', 'Google हिन्दी', 'Google English (India)'],
    fallbackNames: ['Daniel', 'Oliver', 'Alex', 'Google UK English Male', 'David'],
    lang: 'en-IN',
    pitch: 0.96,
    rateMultiplier: 0.97,
    sample: 'Namaste and hello. I am your reception assistant. How may I direct your call or assist you today?',
  },
  {
    id: 'aura-asteria-en',
    name: 'Asteria (Female)',
    provider: 'Deepgram Aura / Azure IN',
    accent: 'Neutral English',
    gender: 'female',
    badge: 'English Preset',
    desc: 'Clear conversational English voice tuned for rapid reception intake and slot confirmations.',
    preferredNames: ['Neerja', 'Samantha', 'Karen', 'Google US English', 'Zira', 'Victoria'],
    fallbackNames: ['Samantha', 'Victoria'],
    lang: 'en-IN',
    pitch: 1.02,
    rateMultiplier: 1.0,
    sample: 'Hi there! I can help you check availability and confirm your consultation in just a few moments. What day works best?',
  },
  {
    id: 'aura-luna-en',
    name: 'Luna (Female)',
    provider: 'Deepgram Aura',
    accent: 'Friendly English',
    gender: 'female',
    badge: 'Friendly Intake Preset',
    desc: 'Brisk, friendly English voice for fast customer intake and hospitality desks.',
    preferredNames: ['Shelley', 'Victoria', 'Tessa', 'Google UK English Female', 'Moira', 'Samantha'],
    fallbackNames: ['Victoria', 'Samantha'],
    lang: 'en-GB',
    pitch: 1.04,
    rateMultiplier: 1.02,
    sample: 'Hello! Welcome to our studio. Let me help you schedule an appointment with our team.',
  },
  {
    id: 'aura-orion-en',
    name: 'Orion (Male)',
    provider: 'Deepgram Aura',
    accent: 'Calm English',
    gender: 'male',
    badge: 'Calm Male Preset',
    desc: 'Steady male English voice suited for clinics, legal desks, and professional services.',
    preferredNames: ['Daniel', 'Prabhat', 'Reed', 'Google UK English Male', 'David', 'Arthur'],
    fallbackNames: ['Daniel', 'Alex'],
    lang: 'en-GB',
    pitch: 0.96,
    rateMultiplier: 0.96,
    sample: 'Good day. Thank you for calling. I am your automated assistant, ready to assist with your inquiries.',
  },
  {
    id: 'el_21m00Tcm4TlvDq8ikWAM',
    name: 'Rachel (Female)',
    provider: 'ElevenLabs Custom',
    accent: 'Studio English',
    gender: 'female',
    badge: 'Custom Voice Preset',
    desc: 'Expressive conversational English voice for custom ElevenLabs workspace setups.',
    preferredNames: ['Sandy', 'Samantha', 'Victoria', 'Moira', 'Google US English'],
    fallbackNames: ['Samantha', 'Victoria'],
    lang: 'en-US',
    pitch: 1.0,
    rateMultiplier: 0.98,
    sample: 'Hi! Thanks for calling us today. How may I direct your call or schedule your visit?',
  },
];

const EXTRA_PROFILES = {
  sarvam_bulbul_v3: { ...VOICE_PROFILES[0], id: 'sarvam_bulbul_v3' },
  sarvam_indic: {
    id: 'sarvam_indic',
    name: 'Bulbul Regional (Indic)',
    provider: 'Sarvam AI · Bulbul v3',
    accent: 'Regional Indic',
    gender: 'female',
    preferredNames: ['Lekha', 'Veena', 'Tara', 'Google हिन्दी', 'Sangeeta'],
    fallbackNames: ['Samantha', 'Victoria'],
    lang: 'hi-IN',
    pitch: 1.0,
    rateMultiplier: 1.0,
  },
  deepgram_indic: {
    id: 'deepgram_indic',
    name: 'Azure / Sarvam Hybrid',
    provider: 'Azure Central India / Sarvam',
    accent: 'Indian Multilingual',
    gender: 'female',
    preferredNames: ['Neerja', 'Swara', 'Lekha', 'Google English (India)'],
    fallbackNames: ['Samantha', 'Victoria'],
    lang: 'en-IN',
    pitch: 1.0,
    rateMultiplier: 1.0,
  },
  azure_neerja: {
    id: 'azure_neerja',
    name: 'Neerja (Indian English)',
    provider: 'Azure Central India',
    accent: 'Indian English',
    gender: 'female',
    preferredNames: ['Neerja', 'Veena', 'Google English (India)', 'Lekha', 'Tara'],
    fallbackNames: ['Samantha', 'Victoria'],
    lang: 'en-IN',
    pitch: 1.01,
    rateMultiplier: 1.0,
  },
  azure_prabhat: {
    id: 'azure_prabhat',
    name: 'Prabhat (Indian Male)',
    provider: 'Azure Central India',
    accent: 'Indian English',
    gender: 'male',
    preferredNames: ['Prabhat', 'Rishi', 'Aman', 'Google English (India)'],
    fallbackNames: ['Daniel', 'Alex'],
    lang: 'en-IN',
    pitch: 0.96,
    rateMultiplier: 0.97,
  },
};

const LANGUAGE_TO_BCP47 = {
  hindi: 'hi-IN',
  hinglish: 'hi-IN',
  english: 'en-IN',
  'english (indian)': 'en-IN',
  tamil: 'ta-IN',
  telugu: 'te-IN',
  kannada: 'kn-IN',
  malayalam: 'ml-IN',
  marathi: 'mr-IN',
  gujarati: 'gu-IN',
  bengali: 'bn-IN',
  punjabi: 'pa-IN',
};

let manifestCachePromise = null;
let sharedAudioCtx = null;
let sessionSeq = 0;
let activeSession = null;

function clamp(val, min, max, fallback) {
  const n = Number(val);
  if (!Number.isFinite(n)) return fallback;
  return Math.max(min, Math.min(max, n));
}

export function resolveVoiceProfile(voiceId) {
  if (!voiceId) return VOICE_PROFILES[0];
  return VOICE_PROFILES.find((v) => v.id === voiceId) || EXTRA_PROFILES[voiceId] || VOICE_PROFILES[0];
}

export function toBcp47Lang(language, fallback = 'en-IN') {
  if (!language) return fallback;
  const raw = String(language).trim();
  if (/^[a-z]{2,3}[-_][a-z]{2}$/i.test(raw)) {
    const [l, r] = raw.replace('_', '-').split('-');
    return `${l.toLowerCase()}-${r.toUpperCase()}`;
  }
  const lower = raw.toLowerCase();
  if (LANGUAGE_TO_BCP47[lower]) return LANGUAGE_TO_BCP47[lower];
  if (lower.includes('hindi')) return 'hi-IN';
  if (lower.includes('hinglish')) return 'hi-IN';
  if (lower.includes('tamil')) return 'ta-IN';
  if (lower.includes('telugu')) return 'te-IN';
  if (lower.includes('kannada')) return 'kn-IN';
  if (lower.includes('malayalam')) return 'ml-IN';
  if (lower.includes('marathi')) return 'mr-IN';
  if (lower.includes('gujarati')) return 'gu-IN';
  if (lower.includes('bengali')) return 'bn-IN';
  if (lower.includes('punjabi')) return 'pa-IN';
  if (lower.includes('english')) return 'en-IN';
  return fallback;
}

/**
 * Normalizes UI text for natural TTS pronunciation while preserving UI display text.
 */
export function normalizeForSpeech(text) {
  if (!text) return '';
  let out = String(text);
  // Strip markdown emphasis, code ticks, and headings
  out = out.replace(/[*_`#>]+/g, ' ');
  // Strip leading numbered/bullet list markers on lines
  out = out.replace(/(^|\n)\s*(?:\d+[.)]|[-•])\s+/g, '$1');
  // Expand Indian currency symbols & abbreviations
  out = out.replace(/₹\s*([\d,]+(?:\.\d+)?)/g, (_, num) => `${num.replace(/,/g, '')} rupees`);
  out = out.replace(/\bRs\.?\s*([\d,]+(?:\.\d+)?)/gi, (_, num) => `${num.replace(/,/g, '')} rupees`);
  // Expand common Indian clinic/schedule abbreviations
  out = out.replace(/\bDr\.\s*/g, 'Doctor ');
  out = out.replace(/\bMon\s*[–-]\s*Sat\b/gi, 'Monday to Saturday');
  out = out.replace(/\bMon\s*[–-]\s*Sun\b/gi, 'Monday to Sunday');
  out = out.replace(/\bTue\s*[–-]\s*Sun\b/gi, 'Tuesday to Sunday');
  out = out.replace(/(\d+(?::\d+)?\s*(?:AM|PM)?)\s*[–-]\s*(\d+(?::\d+)?\s*(?:AM|PM))/gi, '$1 to $2');
  // Expand word/word pairs like SMS/WhatsApp -> SMS or WhatsApp (skip URLs)
  out = out.replace(/(^|\s)([A-Za-z]{2,})\/([A-Za-z]{2,})(?=\s|[.,!?]|$)/g, '$1$2 or $3');
  out = out.replace(/\s+/g, ' ').trim();
  return out;
}

/**
 * Loads /audio/manifest.json once and caches it safely (never throws).
 */
export async function loadAudioManifest(forceRefresh = false) {
  if (!forceRefresh && manifestCachePromise) return manifestCachePromise;
  manifestCachePromise = (async () => {
    try {
      if (typeof fetch !== 'function') return { generated: false, clips: {} };
      const res = await fetch('/audio/manifest.json', { cache: 'default' });
      if (!res.ok) return { generated: false, clips: {} };
      const ct = (res.headers.get('content-type') || '').toLowerCase();
      if (ct.includes('text/html')) return { generated: false, clips: {} };
      const data = await res.json();
      if (data && typeof data === 'object' && data.clips && typeof data.clips === 'object') {
        return data;
      }
      return { generated: false, clips: {} };
    } catch {
      return { generated: false, clips: {} };
    }
  })();
  return manifestCachePromise;
}

const KNOWN_STATIC_SAMPLE_BY_TEXT = new Map([
  [normalizeForSpeech('Hi, I would like to book a dental checkup with Dr. Meera tomorrow.'), 'landing/turn-0'],
  [normalizeForSpeech('Hello! I would be happy to help. Dr. Meera has slots available tomorrow at 11:30 AM and 5:00 PM. Which one works better for you?'), 'landing/turn-1'],
  [normalizeForSpeech('5:00 PM works great. Can you confirm the consultation charges?'), 'landing/turn-2'],
  [normalizeForSpeech('The consultation is ₹500. I have locked your slot for tomorrow at 5:00 PM and sent the confirmation ticket to your WhatsApp. See you tomorrow!'), 'landing/turn-3'],
  [normalizeForSpeech('The consultation is ₹500. I have locked your slot for tomorrow at 5:00 PM via Cal.com and sent your confirmation. See you tomorrow!'), 'landing/turn-3'],
]);

export async function resolveStaticClipUrl(key, fallbackText = '') {
  const manifest = await loadAudioManifest();
  const lookupKey = key || (fallbackText ? KNOWN_STATIC_SAMPLE_BY_TEXT.get(normalizeForSpeech(fallbackText)) : null);
  if (!lookupKey) return null;
  const url = manifest?.clips?.[lookupKey];
  return typeof url === 'string' && url.length > 0 ? url : null;
}

function getSharedAudioContext() {
  if (typeof window === 'undefined') return null;
  const Ctx = window.AudioContext || window.webkitAudioContext;
  if (!Ctx) return null;
  if (!sharedAudioCtx) {
    try {
      sharedAudioCtx = new Ctx();
    } catch {
      return null;
    }
  }
  if (sharedAudioCtx.state === 'suspended') {
    sharedAudioCtx.resume().catch(() => {});
  }
  return sharedAudioCtx;
}

function beginSession() {
  cleanupActiveSession();
  sessionSeq += 1;
  const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
  const session = {
    id: sessionSeq,
    aborted: false,
    controller,
    audioEl: null,
    objectUrl: null,
    mediaSource: null,
    analyser: null,
    rafId: null,
    timers: new Set(),
    intervals: new Set(),
    onLevel: null,
  };
  activeSession = session;
  return session;
}

function isCurrent(session) {
  return Boolean(session && !session.aborted && activeSession === session);
}

function cleanupSession(session) {
  if (!session) return;
  session.aborted = true;
  if (session.controller) {
    try {
      session.controller.abort();
    } catch {
      // ignore
    }
  }
  if (session.rafId && typeof cancelAnimationFrame === 'function') {
    cancelAnimationFrame(session.rafId);
    session.rafId = null;
  }
  session.timers.forEach((t) => clearTimeout(t));
  session.timers.clear();
  session.intervals.forEach((i) => clearInterval(i));
  session.intervals.clear();
  if (session.mediaSource) {
    try {
      session.mediaSource.disconnect();
    } catch {
      // ignore
    }
    session.mediaSource = null;
  }
  if (session.analyser) {
    try {
      session.analyser.disconnect();
    } catch {
      // ignore
    }
    session.analyser = null;
  }
  if (session.audioEl) {
    try {
      session.audioEl.onplay = null;
      session.audioEl.onended = null;
      session.audioEl.onerror = null;
      session.audioEl.pause();
      session.audioEl.removeAttribute('src');
      session.audioEl.load();
    } catch {
      // ignore
    }
    session.audioEl = null;
  }
  if (session.objectUrl) {
    try {
      URL.revokeObjectURL(session.objectUrl);
    } catch {
      // ignore
    }
    session.objectUrl = null;
  }
  if (typeof session.onLevel === 'function') {
    try {
      session.onLevel(0);
    } catch {
      // ignore
    }
  }
}

function cleanupActiveSession() {
  if (activeSession) {
    const prev = activeSession;
    activeSession = null;
    cleanupSession(prev);
  }
}

/**
 * Stops all active HTMLAudioElement playback, pending fetches, timers, and Web Speech.
 */
export function stopAudition() {
  cleanupActiveSession();
  if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
    try {
      window.speechSynthesis.cancel();
    } catch {
      // ignore
    }
  }
}

/**
 * Plays a soft procedural Web Audio chime for tool-execution milestones.
 */
export function playToolChime() {
  try {
    const ctx = getSharedAudioContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const notes = [659.25, 880]; // E5 -> A5 gentle two-tone chime
    notes.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      const t0 = now + idx * 0.085;
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, t0);
      gain.gain.setValueAtTime(0.0001, t0);
      gain.gain.exponentialRampToValueAtTime(0.04, t0 + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.22);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(t0);
      osc.stop(t0 + 0.24);
    });
  } catch {
    // ignore if browser blocks AudioContext prior to user gesture
  }
}

function base64ToBlobUrl(base64, contentType = 'audio/wav') {
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  const blob = new Blob([bytes], { type: contentType });
  return URL.createObjectURL(blob);
}

function waitForVoices(timeoutMs = 700) {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
    return Promise.resolve([]);
  }
  const existing = window.speechSynthesis.getVoices();
  if (existing && existing.length > 0) {
    return Promise.resolve(existing);
  }
  return new Promise((resolve) => {
    let settled = false;
    const finish = () => {
      if (settled) return;
      settled = true;
      window.speechSynthesis.removeEventListener?.('voiceschanged', onVoices);
      resolve(window.speechSynthesis.getVoices() || []);
    };
    const onVoices = () => finish();
    window.speechSynthesis.addEventListener?.('voiceschanged', onVoices);
    setTimeout(finish, timeoutMs);
  });
}

function splitSpeechChunks(cleanText, maxLen = 155) {
  if (!cleanText) return [];
  const sentences = cleanText.split(/(?<=[.!?।])\s+/).filter(Boolean);
  const chunks = [];
  for (const s of sentences) {
    if (s.length <= maxLen) {
      chunks.push(s);
    } else {
      const subParts = s.split(/(?<=[,;:])\s+/);
      let cur = '';
      for (const part of subParts) {
        if (!cur) {
          cur = part;
        } else if (cur.length + 1 + part.length <= maxLen) {
          cur = `${cur} ${part}`;
        } else {
          chunks.push(cur);
          cur = part;
        }
      }
      if (cur) chunks.push(cur);
    }
  }
  return chunks.length > 0 ? chunks : [cleanText];
}

/**
 * Finds the closest matching browser speech synthesis voice for a given profile and optional language.
 */
export function findBestVoice(voices, profile, targetLang) {
  if (!voices || voices.length === 0) return null;

  const langCode = toBcp47Lang(targetLang || profile?.lang || 'en-IN', 'en-IN');
  const langLower = langCode.toLowerCase();
  const langPrefix = langLower.slice(0, 2);

  // If an explicit regional language was requested (e.g. ta-IN, gu-IN), prioritize exact/prefix voice match
  if (targetLang) {
    const exactLangMatches = voices.filter((v) => v.lang.replace('_', '-').toLowerCase() === langLower);
    const prefixMatches =
      exactLangMatches.length > 0
        ? exactLangMatches
        : voices.filter((v) => v.lang.replace('_', '-').toLowerCase().startsWith(langPrefix));
    if (prefixMatches.length > 0) {
      if (profile?.gender === 'female') {
        const femaleMatch = prefixMatches.find((v) =>
          /female|woman|girl|samantha|victoria|karen|lekha|tara|veena|neerja|swara|heera|kalpana/i.test(v.name)
        );
        if (femaleMatch) return femaleMatch;
      }
      if (profile?.gender === 'male') {
        const maleMatch = prefixMatches.find((v) =>
          /male|man|boy|daniel|rishi|aman|alex|prabhat|madhur|hemant|david/i.test(v.name)
        );
        if (maleMatch) return maleMatch;
      }
      return prefixMatches[0];
    }
  }

  for (const name of profile?.preferredNames || []) {
    const match = voices.find((v) => v.name.toLowerCase().includes(name.toLowerCase()));
    if (match) return match;
  }

  if (profile?.lang) {
    const pPrefix = profile.lang.slice(0, 2).toLowerCase();
    const langMatches = voices.filter((v) => v.lang.replace('_', '-').toLowerCase().startsWith(pPrefix));
    if (langMatches.length > 0) {
      if (profile.gender === 'female') {
        const femaleMatch = langMatches.find((v) =>
          /female|woman|girl|samantha|victoria|karen|lekha|tara|veena|neerja|swara/i.test(v.name)
        );
        if (femaleMatch) return femaleMatch;
      }
      if (profile.gender === 'male') {
        const maleMatch = langMatches.find((v) =>
          /male|man|boy|daniel|rishi|aman|alex|prabhat|madhur/i.test(v.name)
        );
        if (maleMatch) return maleMatch;
      }
      return langMatches[0];
    }
  }

  for (const name of profile?.fallbackNames || []) {
    const match = voices.find((v) => v.name.toLowerCase().includes(name.toLowerCase()));
    if (match) return match;
  }

  return voices.find((v) => v.lang.startsWith('en')) || voices[0];
}

async function runWebSpeechFallback(session, { voiceId, text, speechPace = 1.0, language, langOverride, voices = [], onStart, onLevel, onEnd, onError }) {
  if (!isCurrent(session)) return;
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
    if (onError) onError(new Error('SpeechSynthesis not supported'));
    if (onEnd) onEnd();
    return;
  }

  const profile = resolveVoiceProfile(voiceId);
  const available = voices.length > 0 ? voices : await waitForVoices(700);
  if (!isCurrent(session)) return;

  const targetBcp47 = toBcp47Lang(langOverride || language, '');
  const matchedVoice = findBestVoice(available, profile, targetBcp47 || undefined);
  const spokenText = normalizeForSpeech(text || profile.sample);
  const chunks = splitSpeechChunks(spokenText);

  // Natural pitch strictly within [0.96, 1.04] to avoid OS distortion
  const naturalPitch = clamp(profile.pitch, 0.96, 1.04, 1.0);
  const finalRate = clamp((speechPace || 1.0) * (profile.rateMultiplier || 1.0), 0.7, 1.65, 1.0);

  let started = false;
  let envelopeTimer = null;
  let phase = 0;

  const startEnvelope = () => {
    if (typeof onLevel !== 'function' || envelopeTimer) return;
    envelopeTimer = setInterval(() => {
      if (!isCurrent(session)) {
        clearInterval(envelopeTimer);
        return;
      }
      phase += 0.45;
      const lvl = 0.34 + 0.24 * Math.sin(phase) + 0.14 * Math.cos(phase * 1.9);
      onLevel(Math.max(0.12, Math.min(0.85, lvl)));
    }, 65);
    session.intervals.add(envelopeTimer);
  };

  const stopEnvelope = () => {
    if (envelopeTimer) {
      clearInterval(envelopeTimer);
      session.intervals.delete(envelopeTimer);
      envelopeTimer = null;
    }
    if (typeof onLevel === 'function') onLevel(0);
  };

  try {
    window.speechSynthesis.cancel();
  } catch {
    // ignore
  }

  const speakChunk = (idx) => {
    if (!isCurrent(session)) {
      stopEnvelope();
      return;
    }
    if (idx >= chunks.length) {
      stopEnvelope();
      if (activeSession === session) activeSession = null;
      if (onEnd) onEnd();
      return;
    }

    const utterance = new SpeechSynthesisUtterance(chunks[idx]);
    if (targetBcp47) {
      utterance.lang = targetBcp47;
      if (matchedVoice && matchedVoice.lang.replace('_', '-').toLowerCase().startsWith(targetBcp47.slice(0, 2).toLowerCase())) {
        utterance.voice = matchedVoice;
      }
    } else if (matchedVoice) {
      utterance.voice = matchedVoice;
      utterance.lang = matchedVoice.lang;
    } else {
      utterance.lang = profile.lang || 'en-IN';
    }

    utterance.pitch = naturalPitch;
    utterance.rate = finalRate;

    utterance.onstart = () => {
      if (!isCurrent(session)) return;
      if (!started) {
        started = true;
        startEnvelope();
        if (onStart) {
          onStart({
            provider: 'browser-fallback',
            voiceName: matchedVoice?.name || 'Browser OS Voice',
            profile,
          });
        }
      }
    };

    utterance.onend = () => {
      if (!isCurrent(session)) {
        stopEnvelope();
        return;
      }
      speakChunk(idx + 1);
    };

    utterance.onerror = (e) => {
      if (!isCurrent(session)) {
        stopEnvelope();
        return;
      }
      if (e?.error === 'interrupted' || e?.error === 'canceled') {
        stopEnvelope();
        if (activeSession === session) activeSession = null;
        if (onEnd) onEnd();
      } else {
        stopEnvelope();
        if (activeSession === session) activeSession = null;
        if (onError) onError(e);
        if (onEnd) onEnd();
      }
    };

    try {
      window.speechSynthesis.speak(utterance);
    } catch (err) {
      stopEnvelope();
      if (activeSession === session) activeSession = null;
      if (onError) onError(err);
      if (onEnd) onEnd();
    }
  };

  speakChunk(0);
}

async function playHtmlAudio(session, srcUrl, {
  playbackRate = 1.0,
  isObjectUrl = false,
  provider = 'studio-audio',
  onStart,
  onLevel,
  onEnd,
}) {
  if (!isCurrent(session)) {
    if (isObjectUrl) URL.revokeObjectURL(srcUrl);
    return false;
  }

  return new Promise((resolve) => {
    const audio = new Audio();
    if (!isObjectUrl && /^https?:\/\//i.test(srcUrl)) {
      audio.crossOrigin = 'anonymous';
    }
    audio.preload = 'auto';
    audio.src = srcUrl;
    const clampedRate = clamp(playbackRate, 0.5, 2.0, 1.0);
    audio.playbackRate = clampedRate;
    if ('preservesPitch' in audio) {
      audio.preservesPitch = true;
    }

    session.audioEl = audio;
    if (isObjectUrl) session.objectUrl = srcUrl;

    let settled = false;
    let started = false;
    let levelData = null;

    const startAnalyserLoop = () => {
      if (typeof onLevel !== 'function') return;
      try {
        const ctx = getSharedAudioContext();
        if (!ctx) return;
        const source = ctx.createMediaElementSource(audio);
        const analyser = ctx.createAnalyser();
        analyser.fftSize = 256;
        analyser.smoothingTimeConstant = 0.72;
        source.connect(analyser);
        analyser.connect(ctx.destination);
        session.mediaSource = source;
        session.analyser = analyser;
        levelData = new Uint8Array(analyser.fftSize);

        const tick = () => {
          if (!isCurrent(session) || audio.paused || audio.ended) return;
          analyser.getByteTimeDomainData(levelData);
          let sumSq = 0;
          for (let i = 0; i < levelData.length; i += 1) {
            const norm = (levelData[i] - 128) / 128;
            sumSq += norm * norm;
          }
          const rms = Math.sqrt(sumSq / levelData.length);
          const level = Math.min(1, Math.max(0.02, rms * 3.4));
          onLevel(level);
          session.rafId = requestAnimationFrame(tick);
        };
        session.rafId = requestAnimationFrame(tick);
      } catch {
        // Fallback gentle level meter if AnalyserNode cannot attach
        let phase = 0;
        const timer = setInterval(() => {
          if (!isCurrent(session) || audio.paused || audio.ended) {
            clearInterval(timer);
            return;
          }
          phase += 0.5;
          onLevel(0.35 + 0.25 * Math.sin(phase));
        }, 70);
        session.intervals.add(timer);
      }
    };

    const cleanupLocal = () => {
      if (session.rafId && typeof cancelAnimationFrame === 'function') {
        cancelAnimationFrame(session.rafId);
        session.rafId = null;
      }
      if (typeof onLevel === 'function') onLevel(0);
    };

    audio.onplay = () => {
      if (!isCurrent(session)) return;
      if (!started) {
        started = true;
        startAnalyserLoop();
        if (onStart) onStart({ provider });
      }
    };

    audio.onended = () => {
      if (settled) return;
      settled = true;
      cleanupLocal();
      if (isCurrent(session)) {
        if (activeSession === session) activeSession = null;
        cleanupSession(session);
        if (onEnd) onEnd();
      }
      resolve(true);
    };

    audio.onerror = () => {
      if (settled) return;
      settled = true;
      cleanupLocal();
      if (session.objectUrl) {
        try {
          URL.revokeObjectURL(session.objectUrl);
        } catch {
          // ignore
        }
        session.objectUrl = null;
      }
      session.audioEl = null;
      resolve(false);
    };

    const p = audio.play();
    if (p && typeof p.catch === 'function') {
      p.catch(() => {
        if (settled) return;
        settled = true;
        cleanupLocal();
        if (session.objectUrl) {
          try {
            URL.revokeObjectURL(session.objectUrl);
          } catch {
            // ignore
          }
          session.objectUrl = null;
        }
        session.audioEl = null;
        resolve(false);
      });
    }
  });
}

/**
 * Unified playback entry point.
 * Priority:
 *  1. tts.audioBase64 (live backend neural audio)
 *  2. tts.staticUrl OR explicit audioUrl OR staticSampleKey via /audio/manifest.json
 *  3. Natural chunked Web Speech fallback (last-resort offline fallback)
 */
export async function playAudioSource({
  audioUrl,
  staticSampleKey,
  tts,
  voiceId,
  text,
  language,
  langOverride,
  speechPace = 1.0,
  enabled = true,
  voices = [],
  onStart,
  onLevel,
  onEnd,
  onError,
  _session = null,
} = {}) {
  const session = _session || beginSession();
  session.onLevel = onLevel || null;

  if (!enabled) {
    if (activeSession === session) activeSession = null;
    cleanupSession(session);
    if (onEnd) onEnd();
    return { ok: true, mode: 'muted' };
  }

  try {
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
  } catch {
    // ignore
  }

  // 1. Live base64 neural audio returned by backend
  if (tts?.audioBase64) {
    try {
      const mime = tts.contentType || 'audio/wav';
      const objUrl = base64ToBlobUrl(tts.audioBase64, mime);
      const played = await playHtmlAudio(session, objUrl, {
        playbackRate: 1.0,
        isObjectUrl: true,
        provider: tts.provider || 'server-tts',
        onStart,
        onLevel,
        onEnd,
      });
      if (played || !isCurrent(session)) return { ok: played, mode: 'audio' };
    } catch {
      // fall through cleanly
    }
  }

  // 2. Static clip URL (direct tts.staticUrl, explicit audioUrl, or /audio/manifest.json)
  let resolvedUrl = tts?.staticUrl || audioUrl || null;
  if (!resolvedUrl) {
    resolvedUrl = await resolveStaticClipUrl(staticSampleKey, tts?.text || text);
  }
  if (!isCurrent(session)) return { ok: false, mode: 'aborted' };

  if (resolvedUrl) {
    const played = await playHtmlAudio(session, resolvedUrl, {
      playbackRate: speechPace,
      isObjectUrl: false,
      provider: tts?.provider || 'static-studio',
      onStart,
      onLevel,
      onEnd,
    });
    if (played || !isCurrent(session)) return { ok: played, mode: 'static' };
  }

  // 3. Last-resort offline browser synthesis fallback
  if (!isCurrent(session)) return { ok: false, mode: 'aborted' };
  await runWebSpeechFallback(session, {
    voiceId,
    text: tts?.text || text,
    speechPace,
    language,
    langOverride,
    voices,
    onStart,
    onLevel,
    onEnd,
    onError,
  });
  return { ok: true, mode: 'browser' };
}

/**
 * Auditions a voice via authenticated POST /api/tts/audition, gracefully
 * falling back to /audio/manifest.json static studio clip or Web Speech.
 */
export async function auditionVoice({
  voiceId = 'sarvam_bulbul_v2',
  text,
  language,
  speechPace = 1.0,
  staticSampleKey,
  voices = [],
  onStart,
  onLevel,
  onEnd,
  onError,
} = {}) {
  const session = beginSession();
  session.onLevel = onLevel || null;

  const profile = resolveVoiceProfile(voiceId);
  const rawText = String(text || profile.sample || '').trim().slice(0, 350);
  const bcpLang = toBcp47Lang(language, profile.lang || 'en-IN');
  const sampleKey = staticSampleKey || `voices/${profile.id}`;

  const token = getToken();
  if (token && typeof fetch === 'function') {
    try {
      const res = await fetch(apiUrl('/api/tts/audition'), {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          voiceId: profile.id,
          text: rawText,
          language: bcpLang,
          speechPace: clamp(speechPace, 0.5, 2.0, 1.0),
          staticSampleKey: sampleKey,
        }),
        signal: session.controller?.signal,
      });

      if (!isCurrent(session)) return { ok: false, mode: 'aborted' };

      if (res.ok) {
        const data = await res.json().catch(() => null);
        if (data && (data.audioBase64 || data.staticUrl)) {
          return playAudioSource({
            tts: data,
            staticSampleKey: sampleKey,
            voiceId: profile.id,
            text: data.text || rawText,
            language: bcpLang,
            speechPace,
            voices,
            onStart,
            onLevel,
            onEnd,
            onError,
            _session: session,
          });
        }
      }
    } catch {
      if (!isCurrent(session)) return { ok: false, mode: 'aborted' };
      // Fall through silently to static manifest / browser speech
    }
  }

  return playAudioSource({
    staticSampleKey: sampleKey,
    voiceId: profile.id,
    text: rawText,
    language: bcpLang,
    speechPace,
    voices,
    onStart,
    onLevel,
    onEnd,
    onError,
    _session: session,
  });
}

/**
 * Backwards-compatible wrapper for browser audition playback.
 */
export function speakAudition({
  voiceId,
  text,
  speechPace = 1.0,
  langOverride,
  language,
  staticSampleKey,
  audioUrl,
  voices = [],
  onStart,
  onLevel,
  onEnd,
  onError,
} = {}) {
  const session = beginSession();
  session.onLevel = onLevel || null;

  playAudioSource({
    audioUrl,
    staticSampleKey,
    voiceId,
    text,
    speechPace,
    language,
    langOverride,
    voices,
    onStart,
    onLevel,
    onEnd,
    onError,
    _session: session,
  });

  const profile = resolveVoiceProfile(voiceId);
  return {
    matchedVoiceName: profile.name,
    profile,
    finalRate: clamp(speechPace, 0.5, 2.0, 1.0),
    pitch: clamp(profile.pitch, 0.96, 1.04, 1.0),
  };
}

/**
 * Backwards-compatible wrapper for /calls/simulate/* responses.
 */
export function playTtsResponse({
  tts,
  text,
  voiceId,
  speechPace = 1.0,
  langOverride,
  language,
  enabled = true,
  onStart,
  onLevel,
  onEnd,
  onError,
} = {}) {
  return playAudioSource({
    tts,
    text: tts?.text || text,
    voiceId,
    speechPace,
    language,
    langOverride,
    enabled,
    onStart,
    onLevel,
    onEnd,
    onError,
  });
}
