// web/src/lib/voiceSynthesis.js
// Acoustic Speech Synthesis & Intelligent Voice Matcher
// Eliminates robotic monotone output by matching high-quality native OS voices,
// tuning acoustic pitch, rate cadence, and regional language tags per persona.

export const VOICE_PROFILES = [
  {
    id: 'sarvam_bulbul_v2',
    name: 'Bulbul (Female)',
    provider: 'Sarvam AI',
    accent: 'Indian Hindi & English',
    gender: 'female',
    badge: 'Regional Hindi/Hinglish',
    desc: 'Warm, natural Indian female accent tuned for clinic & salon reception.',
    preferredNames: ['Lekha', 'Tara', 'Google हिन्दी', 'Google English (India)', 'Veena', 'Kangana', 'Sangeeta', 'Heera', 'Kalpana', 'Neerja'],
    fallbackNames: ['Samantha', 'Victoria', 'Karen', 'Google UK English Female'],
    lang: 'hi-IN',
    pitch: 1.15,
    rateMultiplier: 1.0,
    sample: 'Namaste! Welcome to our clinic. Main aapki doctor consultation schedule karne mein madad kar sakti hoon. How can I help you today?',
  },
  {
    id: 'sarvam_saaras_v2',
    name: 'Saaras (Male)',
    provider: 'Sarvam AI',
    accent: 'Indian Hindi & English',
    gender: 'male',
    badge: 'Enterprise Hindi/English',
    desc: 'Authoritative, calm Indian male voice suited for banking & enterprise.',
    preferredNames: ['Rishi', 'Aman', 'Hemant', 'Google हिन्दी', 'Google English (India)'],
    fallbackNames: ['Daniel', 'Oliver', 'Alex', 'Google UK English Male', 'David'],
    lang: 'en-IN',
    pitch: 0.85,
    rateMultiplier: 0.95,
    sample: 'Namaste and hello. I am Saaras, your enterprise voice assistant. How may I direct your call or assist you today?',
  },
  {
    id: 'aura-asteria-en',
    name: 'Asteria (Female)',
    provider: 'Deepgram Aura',
    accent: 'Neutral English',
    gender: 'female',
    badge: 'Low Latency English',
    desc: 'Ultra-low latency (<300ms) clear conversational tone.',
    preferredNames: ['Samantha', 'Karen', 'Google US English', 'Zira', 'Victoria'],
    fallbackNames: ['Samantha', 'Victoria'],
    lang: 'en-US',
    pitch: 1.06,
    rateMultiplier: 1.02,
    sample: 'Hi there! I can help you check availability and confirm your consultation in just a few seconds. What day works best?',
  },
  {
    id: 'aura-luna-en',
    name: 'Luna (Female)',
    provider: 'Deepgram Aura',
    accent: 'Friendly English',
    gender: 'female',
    badge: 'Energetic Intake',
    desc: 'Brisk and energetic voice for fast customer intake.',
    preferredNames: ['Shelley', 'Flo', 'Victoria', 'Tessa', 'Google UK English Female', 'Moira'],
    fallbackNames: ['Victoria', 'Samantha'],
    lang: 'en-GB',
    pitch: 1.20,
    rateMultiplier: 1.10,
    sample: 'Hello! Welcome to our studio. Let me get you booked with our top specialist right away!',
  },
  {
    id: 'aura-orion-en',
    name: 'Orion (Male)',
    provider: 'Deepgram Aura',
    accent: 'Calm English',
    gender: 'male',
    badge: 'Authoritative Male',
    desc: 'Deep, reassuring male voice for professional services.',
    preferredNames: ['Daniel', 'Reed', 'Google UK English Male', 'David', 'Arthur', 'Rocko'],
    fallbackNames: ['Daniel', 'Alex'],
    lang: 'en-GB',
    pitch: 0.78,
    rateMultiplier: 0.90,
    sample: 'Good day. Thank you for calling. I am your automated assistant, ready to assist with your inquiries.',
  },
  {
    id: 'el_21m00Tcm4TlvDq8ikWAM',
    name: 'Rachel (Female)',
    provider: 'ElevenLabs',
    accent: 'Studio English',
    gender: 'female',
    badge: 'Studio Expressive',
    desc: 'Hyper-expressive studio grade conversational voice.',
    preferredNames: ['Sandy', 'Samantha', 'Victoria', 'Moira', 'Google US English'],
    fallbackNames: ['Samantha', 'Victoria'],
    lang: 'en-US',
    pitch: 1.02,
    rateMultiplier: 0.98,
    sample: 'Hi! Thanks for calling us today. How may I direct your call or schedule your visit?',
  },
];

/**
 * Finds the most natural and distinct matching browser speech synthesis voice
 * for a given voice profile.
 */
export function findBestVoice(voices, profile) {
  if (!voices || voices.length === 0) return null;

  // 1. Try preferred voice names (exact or partial)
  for (const name of profile.preferredNames || []) {
    const match = voices.find((v) => v.name.toLowerCase().includes(name.toLowerCase()));
    if (match) return match;
  }

  // 2. Try language code prefix match (e.g. 'hi-IN' or 'en-IN')
  if (profile.lang) {
    const prefix = profile.lang.slice(0, 2).toLowerCase();
    const langMatches = voices.filter((v) => v.lang.replace('_', '-').toLowerCase().startsWith(prefix));
    if (langMatches.length > 0) {
      if (profile.gender === 'female') {
        const femaleMatch = langMatches.find((v) =>
          /female|woman|girl|samantha|victoria|karen|lekha|tara|veena/i.test(v.name)
        );
        if (femaleMatch) return femaleMatch;
      }
      if (profile.gender === 'male') {
        const maleMatch = langMatches.find((v) =>
          /male|man|boy|daniel|rishi|aman|alex|fred/i.test(v.name)
        );
        if (maleMatch) return maleMatch;
      }
      return langMatches[0];
    }
  }

  // 3. Try fallback names
  for (const name of profile.fallbackNames || []) {
    const match = voices.find((v) => v.name.toLowerCase().includes(name.toLowerCase()));
    if (match) return match;
  }

  // 4. Default to first English voice or first system voice
  return voices.find((v) => v.lang.startsWith('en')) || voices[0];
}

/**
 * Plays speech using matched OS voices and acoustic parameter shaping.
 */
export function speakAudition({
  voiceId,
  text,
  speechPace = 1.0,
  voices = [],
  onStart,
  onEnd,
  onError,
}) {
  if (!('speechSynthesis' in window)) {
    if (onError) onError(new Error('SpeechSynthesis not supported'));
    return null;
  }

  try {
    window.speechSynthesis.cancel();

    const profile = VOICE_PROFILES.find((v) => v.id === voiceId) || VOICE_PROFILES[0];
    const available = voices.length > 0 ? voices : window.speechSynthesis.getVoices();
    const matchedVoice = findBestVoice(available, profile);

    const utteranceText = text || profile.sample;
    const utterance = new SpeechSynthesisUtterance(utteranceText);

    if (matchedVoice) {
      utterance.voice = matchedVoice;
      utterance.lang = matchedVoice.lang;
    } else {
      utterance.lang = profile.lang;
    }

    // Apply distinct acoustic pitch & rate multiplier so male voices are deep,
    // female voices are bright, and speed changes immediately take effect.
    utterance.pitch = profile.pitch || 1.0;
    const finalRate = Math.max(0.5, Math.min(2.0, (speechPace || 1.0) * (profile.rateMultiplier || 1.0)));
    utterance.rate = finalRate;

    utterance.onstart = () => {
      if (onStart) onStart({ voiceName: matchedVoice?.name || 'Default System Voice', profile });
    };

    utterance.onend = () => {
      if (onEnd) onEnd();
    };

    utterance.onerror = (e) => {
      if (e.error === 'interrupted' || e.error === 'canceled') {
        if (onEnd) onEnd();
      } else {
        if (onError) onError(e);
        if (onEnd) onEnd();
      }
    };

    window.speechSynthesis.speak(utterance);
    return {
      matchedVoiceName: matchedVoice?.name || 'Standard Voice',
      profile,
      finalRate,
      pitch: utterance.pitch,
    };
  } catch (err) {
    if (onError) onError(err);
    if (onEnd) onEnd();
    return null;
  }
}

export function stopAudition() {
  if ('speechSynthesis' in window) {
    window.speechSynthesis.cancel();
  }
}
