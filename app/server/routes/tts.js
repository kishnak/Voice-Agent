// server/routes/tts.js — Authenticated voice audition & TTS preview endpoint
import { Router } from 'express';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { config } from '../config.js';
import { authRequired } from '../middleware/authRequired.js';
import { loadTenant, tenantRequired } from '../middleware/tenant.js';
import {
  normalizeForSpeech,
  parseSpeechPace,
  resolveLanguageCode,
  synthesize,
} from '../services/tts.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PUBLIC_DIR = path.resolve(__dirname, '..', '..', 'web', 'public');
const DIST_DIR = path.resolve(__dirname, '..', '..', 'web', 'dist');

const router = Router();
router.use(authRequired, loadTenant, tenantRequired);

// Per-tenant sliding window rate limit: 30 requests / minute
const AUDITION_WINDOW_MS = 60_000;
const AUDITION_MAX_REQ = Number(process.env.TTS_AUDITION_RPM || 30);
const auditionHits = new Map();

function auditionRateLimit(req, res, next) {
  const tid = req.tenant.id;
  const now = Date.now();
  const list = (auditionHits.get(tid) || []).filter((t) => now - t < AUDITION_WINDOW_MS);
  if (list.length >= AUDITION_MAX_REQ) {
    return res.status(429).json({
      code: 'RATE_LIMIT',
      error: `TTS audition rate limit exceeded (max ${AUDITION_MAX_REQ} requests/minute per business).`,
    });
  }
  list.push(now);
  auditionHits.set(tid, list);
  next();
}

// Bounded LRU cache for synthesized live audio clips
const MAX_CACHE_ENTRIES = 120;
const audioCache = new Map();

function getCached(key) {
  if (!audioCache.has(key)) return null;
  const val = audioCache.get(key);
  audioCache.delete(key);
  audioCache.set(key, val);
  return val;
}

function setCached(key, val) {
  if (audioCache.has(key)) audioCache.delete(key);
  audioCache.set(key, val);
  if (audioCache.size > MAX_CACHE_ENTRIES) {
    const oldest = audioCache.keys().next().value;
    audioCache.delete(oldest);
  }
}

const KNOWN_SAMPLE_KEYS_BY_NORMALIZED_TEXT = new Map([
  [
    normalizeForSpeech('Namaste! Welcome to our clinic. Main aapki doctor consultation schedule karne mein madad kar sakti hoon. How can I help you today?'),
    'voices/sarvam_bulbul_v2',
  ],
  [
    normalizeForSpeech('Namaste and hello. I am your reception assistant. How may I direct your call or assist you today?'),
    'voices/sarvam_saaras_v2',
  ],
  [
    normalizeForSpeech('Hi there! I can help you check availability and confirm your consultation in just a few moments. What day works best?'),
    'voices/aura-asteria-en',
  ],
  [
    normalizeForSpeech('Hello! Welcome to our studio. Let me help you schedule an appointment with our team.'),
    'voices/aura-luna-en',
  ],
  [
    normalizeForSpeech('Good day. Thank you for calling. I am your automated assistant, ready to assist with your inquiries.'),
    'voices/aura-orion-en',
  ],
  [
    normalizeForSpeech('Hi! Thanks for calling us today. How may I direct your call or schedule your visit?'),
    'voices/el_21m00Tcm4TlvDq8ikWAM',
  ],
  [
    normalizeForSpeech('नमस्ते! मैं आपकी बुकिंग और जानकारी में सहायता कर सकती हूँ। Tell me how I can help you today.'),
    'voices/sarvam_indic',
  ],
  [
    normalizeForSpeech('Hello! Welcome to our clinic desk. I can check Dr. Meera availability and confirm your visit in seconds.'),
    'voices/azure_neerja',
  ],
  [normalizeForSpeech('नमस्ते! मैं आपकी क्या सहायता कर सकता हूँ?'), 'langs/hi-IN'],
  [normalizeForSpeech('Haan ji, Dr. Meera ke saath 5 PM ka slot book kar diya hai.'), 'langs/hinglish'],
  [normalizeForSpeech('Hello! I can help you schedule a consultation with our specialist.'), 'langs/en-IN'],
  [normalizeForSpeech('வணக்கம்! உங்கள் முன்பதிவு வெற்றிகரமாக முடிந்தது.'), 'langs/ta-IN'],
  [normalizeForSpeech('నమస్కారం! మీ అపాయింట్‌మెంట్ ధృవీకరించబడింది.'), 'langs/te-IN'],
  [normalizeForSpeech('ನಮಸ್ಕಾರ! ನಿಮ್ಮ ಅಪಾಯಿಂಟ್‌ಮೆಂಟ್ ಕಾಯ್ದಿರಿಸಲಾಗಿದೆ.'), 'langs/kn-IN'],
  [normalizeForSpeech('നമസ്കാരം! നിങ്ങളുടെ അപ്പോയിന്റ്മെന്റ് സ്ഥിരീകരിച്ചു.'), 'langs/ml-IN'],
  [normalizeForSpeech('नमस्कार! तुमची अपॉइंटमेंट निश्चित झाली आहे.'), 'langs/mr-IN'],
  [normalizeForSpeech('નમસ્તે! તમારી એપોઇન્ટમેન્ટ બુક થઈ ગઈ છે.'), 'langs/gu-IN'],
  [normalizeForSpeech('নমস্কার! আপনার অ্যাপয়েন্টমেন্ট নিশ্চিত করা হয়েছে।'), 'langs/bn-IN'],
  [normalizeForSpeech('ਸਤਿ ਸ੍ਰੀ ਅਕਾਲ! ਤੁਹਾਡੀ ਮੁਲਾਕਾਤ ਬੁੱਕ ਹੋ ਗਈ ਹੈ।'), 'langs/pa-IN'],
]);

function readStaticManifest() {
  for (const baseDir of [PUBLIC_DIR, DIST_DIR]) {
    const manifestPath = path.join(baseDir, 'audio', 'manifest.json');
    try {
      if (!fs.existsSync(manifestPath)) continue;
      const parsed = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
      if (parsed && parsed.clips && typeof parsed.clips === 'object') {
        return { baseDir, manifest: parsed };
      }
    } catch {
      // Ignore corrupt/missing manifest
    }
  }
  return null;
}

function resolveStaticClip({ staticSampleKey, useVoiceSample, voiceId, cleanText }) {
  const loaded = readStaticManifest();
  if (!loaded || loaded.manifest.generated === false) return null;

  const { baseDir, manifest } = loaded;
  const clips = manifest.clips;
  const candidates = [];

  if (staticSampleKey) {
    const rawKey = String(staticSampleKey).trim().replace(/^\/+/, '');
    candidates.push(rawKey, `voices/${rawKey}`, `langs/${rawKey}`);
  } else {
    const matchedSampleKey = KNOWN_SAMPLE_KEYS_BY_NORMALIZED_TEXT.get(cleanText);
    if (matchedSampleKey) candidates.push(matchedSampleKey);
    if ((useVoiceSample || !cleanText) && voiceId) candidates.push(`voices/${voiceId}`);
  }

  for (const key of candidates) {
    const relUrl = clips[key];
    if (!relUrl || typeof relUrl !== 'string') continue;
    const cleanRel = relUrl.replace(/^\/+/, '');
    const absFile = path.resolve(baseDir, cleanRel);
    if (!absFile.startsWith(baseDir + path.sep)) continue;
    if (fs.existsSync(absFile)) {
      return relUrl.startsWith('/') ? relUrl : `/${relUrl}`;
    }
  }
  return null;
}

router.post('/audition', auditionRateLimit, async (req, res, next) => {
  try {
    const body = req.body || {};
    const voiceId = String(body.voiceId || req.tenant.voice || 'sarvam_bulbul_v2').trim();
    const rawText = body.text === undefined || body.text === null ? '' : String(body.text);
    const trimmedText = rawText.trim();
    const staticSampleKey = body.staticSampleKey ? String(body.staticSampleKey).trim() : '';

    if (!trimmedText && !staticSampleKey) {
      return res.status(400).json({ error: 'Audition text is required (max 350 characters).' });
    }
    if (trimmedText.length > 350) {
      return res.status(400).json({ error: 'Audition text must be 350 characters or fewer.' });
    }

    const cleanText = normalizeForSpeech(trimmedText);
    const pace = parseSpeechPace(body.speechPace ?? req.tenant.speech_pace);
    const language = resolveLanguageCode(body.language || req.tenant.primary_language, cleanText);

    const textHash = crypto.createHash('sha256').update(cleanText).digest('hex').slice(0, 16);
    const cacheKey = `${voiceId}:${language}:${pace}:${textHash}`;

    if (!config.forceMock && cleanText) {
      const cached = getCached(cacheKey);
      if (cached) {
        return res.json({
          ok: true,
          cached: true,
          ...cached,
        });
      }

      const synth = await synthesize(trimmedText, {
        voice: voiceId,
        language,
        speechPace: pace,
      });

      if (synth.mode === 'audio' && synth.audioBase64) {
        const payload = {
          mode: 'audio',
          provider: synth.provider,
          voiceId,
          language: synth.language || language,
          audioBase64: synth.audioBase64,
          contentType: synth.contentType || 'audio/mpeg',
          text: synth.text || cleanText,
        };
        setCached(cacheKey, payload);
        return res.json({ ok: true, cached: false, ...payload });
      }
    }

    // MOCK_MODE=1 or no live TTS provider succeeded -> try pre-generated studio static clip first
    const staticUrl = resolveStaticClip({
      staticSampleKey,
      useVoiceSample: Boolean(body.useVoiceSample),
      voiceId,
      cleanText,
    });
    if (staticUrl) {
      return res.json({
        ok: true,
        mode: 'static',
        staticUrl,
        provider: 'static-studio',
        voiceId,
        language,
        text: cleanText,
      });
    }

    return res.json({
      ok: true,
      mode: 'browser',
      provider: 'mock',
      voiceId,
      language,
      text: cleanText || trimmedText,
    });
  } catch (err) {
    next(err);
  }
});

export default router;
