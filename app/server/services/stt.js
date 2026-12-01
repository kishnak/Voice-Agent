// server/services/stt.js
// Speech-to-Text (blueprint Layer 3). Real path streams/transcribes via
// Deepgram Nova-2. In the browser Test Call the caller's words already arrive
// as text (browser mic -> Web Speech, or typed), so the mock just passes text
// through. The real path is used when transcribing a recording server-side.
import { config, isReal } from '../config.js';

/**
 * @param {{text?:string, url?:string, buffer?:Buffer, mimetype?:string, language?:string}} input
 * @returns {Promise<string>} transcript
 */
export async function transcribe(input = {}) {
  if (input.text) return input.text; // already text (browser STT / typed)

  // Sarvam Saaras v2 for Hindi / Indian accents
  if (isReal('sarvam') && (input.buffer || input.url) && (String(input.language || '').toLowerCase().startsWith('hi') || !isReal('deepgram'))) {
    try {
      const formData = new FormData();
      if (input.buffer) {
        const blob = new Blob([input.buffer], { type: input.mimetype || 'audio/wav' });
        formData.append('file', blob, 'audio.wav');
      }
      formData.append('model', config.sarvam.sttModel || 'saaras:v2');
      formData.append('language_code', String(input.language || '').toLowerCase().startsWith('hi') ? 'hi-IN' : 'unknown');

      const res = await fetch('https://api.sarvam.ai/speech-to-text', {
        method: 'POST',
        headers: { 'api-subscription-key': config.sarvam.key },
        body: formData,
      });
      if (res.ok) {
        const data = await res.json();
        if (data.transcript) return data.transcript;
      }
    } catch {
      // fallback to Deepgram
    }
  }

  if (isReal('deepgram') && (input.url || input.buffer)) {
    const params = new URLSearchParams({
      model: config.deepgram.sttModel,
      smart_format: 'true',
      punctuate: 'true',
    });
    if (input.language) params.set('language', input.language);
    const res = await fetch(`https://api.deepgram.com/v1/listen?${params}`, {
      method: 'POST',
      headers: {
        authorization: `Token ${config.deepgram.key}`,
        'content-type': input.url ? 'application/json' : input.mimetype || 'audio/mpeg',
      },
      body: input.url ? JSON.stringify({ url: input.url }) : input.buffer,
    });
    if (!res.ok) throw new Error(`Deepgram STT error ${res.status}: ${await res.text().catch(() => '')}`);
    const data = await res.json();
    return data.results?.channels?.[0]?.alternatives?.[0]?.transcript || '';
  }

  // Mock: no audio decoding available offline.
  return '[audio transcript unavailable in mock mode]';
}
