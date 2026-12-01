// server/services/tts.js
// Text-to-Speech (India-resident primary: Sarvam Bulbul & Azure centralindia, Deepgram fallback).
// ElevenLabs is restricted strictly to explicit `el_*` custom voices or emergency fallback.
import { config, isReal } from '../config.js';

/**
 * @param {string} text
 * @param {{voice?:string, language?:string}} opts
 * @returns {Promise<{mode:'audio'|'browser', provider:string, audioBase64?:string, contentType?:string, text:string, voice?:string, language?:string}>}
 */
export async function synthesize(text, { voice, language } = {}) {
  const clean = String(text || '').slice(0, 2000);
  const isHindiLike = String(language || '').toLowerCase().startsWith('hi') || String(language || '').toLowerCase() === 'hinglish';

  // 1. Explicit custom-cloned ElevenLabs voice (el_<voiceId>)
  if (isReal('elevenlabs') && voice && voice.startsWith('el_')) {
    const voiceId = voice.slice(3);
    const res = await fetch(`https://api.elevenlabs.io/v1/text-to-speech/${voiceId}`, {
      method: 'POST',
      headers: { 'xi-api-key': config.elevenlabs.key, 'content-type': 'application/json' },
      body: JSON.stringify({ text: clean, model_id: 'eleven_turbo_v2_5' }),
    });
    if (res.ok) {
      const buf = Buffer.from(await res.arrayBuffer());
      return { mode: 'audio', provider: 'elevenlabs', audioBase64: buf.toString('base64'), contentType: 'audio/mpeg', text: clean };
    }
  }

  // 2. Sarvam AI Bulbul (India-resident) for Hindi / Hinglish / Indian voices
  if (isReal('sarvam') && (voice?.includes('sarvam') || voice?.includes('bulbul') || isHindiLike || !isReal('azureSpeech'))) {
    try {
      let speaker = voice?.includes('sarvam_') ? voice.replace('sarvam_', '') : config.sarvam.ttsVoice || 'priya';
      if (speaker === 'bulbul:v2' || speaker === 'bulbul:v3' || speaker === 'saaras_v2' || speaker === 'indic') speaker = 'priya';
      const langCode = isHindiLike ? 'hi-IN' : 'en-IN';
      const res = await fetch('https://api.sarvam.ai/text-to-speech', {
        method: 'POST',
        headers: {
          'api-subscription-key': config.sarvam.key,
          'content-type': 'application/json',
        },
        body: JSON.stringify({
          inputs: [clean],
          target_language_code: langCode,
          speaker,
          model: config.sarvam.ttsModel || 'bulbul:v3',
          enable_preprocessing: true,
        }),
      });
      if (res.ok) {
        const data = await res.json();
        const b64 = data.audios?.[0];
        if (b64) {
          return { mode: 'audio', provider: 'sarvam', audioBase64: b64, contentType: 'audio/wav', text: clean };
        }
      }
    } catch {
      // fall through to Azure centralindia / Deepgram
    }
  }

  // 3. Azure AI Speech Neural (centralindia Pune — India-resident)
  if (isReal('azureSpeech')) {
    try {
      const azureVoice = isHindiLike ? 'hi-IN-SwaraNeural' : (config.azureSpeech.voice || 'en-IN-NeerjaNeural');
      const ssml = `<speak version='1.0' xml:lang='en-IN'><voice name='${azureVoice}'>${escapeXml(clean)}</voice></speak>`;
      const res = await fetch(`https://${config.azureSpeech.region}.tts.speech.microsoft.com/cognitiveservices/v1`, {
        method: 'POST',
        headers: {
          'Ocp-Apim-Subscription-Key': config.azureSpeech.key,
          'Content-Type': 'application/ssml+xml',
          'X-Microsoft-OutputFormat': 'audio-16khz-128kbitrate-mono-mp3',
        },
        body: ssml,
      });
      if (res.ok) {
        const buf = Buffer.from(await res.arrayBuffer());
        return { mode: 'audio', provider: 'azure-centralindia', audioBase64: buf.toString('base64'), contentType: 'audio/mpeg', text: clean };
      }
    } catch {
      // fallback
    }
  }

  // 4. Deepgram Aura (must come BEFORE ElevenLabs emergency fallback)
  if (isReal('deepgram')) {
    const model = voice && voice.startsWith('aura') ? voice : config.deepgram.ttsModel;
    const res = await fetch(`https://api.deepgram.com/v1/speak?model=${encodeURIComponent(model)}`, {
      method: 'POST',
      headers: { authorization: `Token ${config.deepgram.key}`, 'content-type': 'application/json' },
      body: JSON.stringify({ text: clean }),
    });
    if (res.ok) {
      const buf = Buffer.from(await res.arrayBuffer());
      return { mode: 'audio', provider: 'deepgram', audioBase64: buf.toString('base64'), contentType: 'audio/mpeg', text: clean };
    }
  }

  // 5. Last-resort ElevenLabs fallback only if no primary TTS succeeded
  if (isReal('elevenlabs')) {
    const res = await fetch('https://api.elevenlabs.io/v1/text-to-speech/21m00Tcm4TlvDq8ikWAM', {
      method: 'POST',
      headers: { 'xi-api-key': config.elevenlabs.key, 'content-type': 'application/json' },
      body: JSON.stringify({ text: clean, model_id: 'eleven_turbo_v2_5' }),
    });
    if (res.ok) {
      const buf = Buffer.from(await res.arrayBuffer());
      return { mode: 'audio', provider: 'elevenlabs', audioBase64: buf.toString('base64'), contentType: 'audio/mpeg', text: clean };
    }
  }

  // Mock: instruct the browser to speak it locally.
  return { mode: 'browser', provider: 'mock', text: clean, voice, language };
}

function escapeXml(s) {
  return String(s).replace(/[<>&'"]/g, (c) => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;', "'": '&apos;', '"': '&quot;' }[c]));
}
