// server/agent/engine.js
// The call loop that ties every layer together (blueprint Parts 1, 6, 7).
//
//   startCall(tenant, caller)      -> creates a call, returns greeting (+TTS)
//   handleTurn(tenant, call, text) -> STT text in -> RAG -> LLM(+tools) -> reply(+TTS)
//   endCall(tenant, call)          -> local summary + usage
//
// In-progress conversation transcripts are cached in memory per call id and
// also persisted turn-by-turn to the `messages` table.
import { db } from '../db/store.js';
import { retrieve } from '../services/rag.js';
import { chat } from '../services/llm.js';
import { synthesize, parseSpeechPace, combineMp3Segments } from '../services/tts.js';
import { buildSystemPrompt, greetingFor } from './prompt.js';
import { toolSchemas, executeTool } from './tools.js';
import { detectEmergency, EMERGENCY_REPLY, sanitizeAssistantOutput } from './guardrails.js';
import { detectLanguage, analyzeCustomerLanguage } from './languageDetector.js';
import { reviewedTransfers, COST_PER_MIN_INR, OVERAGE_INR_PER_MIN, PLANS } from '../config.js';

const convos = new Map(); // callId -> [{role, content, ...}] (OpenAI message format)

const costPerMin = () =>
  COST_PER_MIN_INR.telephony +
  COST_PER_MIN_INR.stt +
  COST_PER_MIN_INR.llm +
  COST_PER_MIN_INR.tts +
  COST_PER_MIN_INR.misc;

export function isQuotaExhausted(tenant) {
  const plan = PLANS[tenant?.plan] || PLANS.starter;
  const limit = Number(tenant?.minutes_limit || plan.minutes || 300);
  const used = Number(tenant?.minutes_used || 0);
  return used >= limit && !tenant?.overage_enabled;
}

export function quotaDeflectionMessage(tenant) {
  const backup = tenant?.escalation_number ? ` You may reach our desk directly at ${tenant.escalation_number}.` : '';
  return `Thank you for calling ${tenant?.name || 'us'}. Our automated reception line is currently at monthly capacity.${backup} Please call back shortly or contact our front desk directly.`;
}

async function persist(tenantId, callId, role, content, toolName) {
  await db.insert('messages', { tenant_id: tenantId, call_id: callId, role: mapRole(role), content: String(content ?? ''), tool_name: toolName || null });
}
const mapRole = (r) => (r === 'user' ? 'caller' : r === 'assistant' ? 'assistant' : r === 'tool' ? 'tool' : r);

/** Begin a call. Returns { call, reply, tts, voice, language, latencyMs, provider, deflected }. */
export async function startCall(tenant, { callerNumber, callerName, permissionRef, externalCallId } = {}) {
  const turnStart = Date.now();
  if (isQuotaExhausted(tenant)) {
    const reply = quotaDeflectionMessage(tenant);
    return {
      call: null,
      deflected: true,
      reason: 'QUOTA_EXHAUSTED',
      reply,
      voice: tenant?.voice,
      language: tenant?.primary_language || 'English',
      latencyMs: Math.max(1, Date.now() - turnStart),
      provider: 'quota-guard',
      tts: { mode: 'browser', provider: 'quota-deflect', text: reply, voice: tenant?.voice, language: tenant?.primary_language || 'en-IN' },
    };
  }

  const nowIso = new Date().toISOString();
  const call = await db.insert('calls', {
    tenant_id: tenant.id,
    caller_number: callerNumber || 'unknown',
    caller_name: callerName || null,
    voicelink_call_id: externalCallId || null,
    started_at: nowIso,
    notice_at: nowIso, permission_ref:permissionRef || null,
    simulated: !externalCallId,
    legal_hold: false,
    status: 'in-progress',
    resolved: false,
    escalated: false,
    duration_sec: 0,
  });

  const baseGreeting = greetingFor(tenant);
  const dpdpNotice = 'Namaste, AI receptionist here. We process speech and save text for enquiries and bookings. You can ask for staff.' + (reviewedTransfers()?' Processing may occur outside India.':'');
  const greeting = `${dpdpNotice} ${baseGreeting}`;
  convos.set(call.id, [{ role: 'assistant', content: greeting }]);
  await persist(tenant.id, call.id, 'assistant', greeting);

  const speechPace = parseSpeechPace(tenant.speech_pace);
  const dpdpVoice = tenant.hindi_model || (String(tenant.voice || '').includes('sarvam') ? tenant.voice : 'sarvam_bulbul_v2');
  const [dpdpTts, greetingTts] = await Promise.all([
    synthesize(dpdpNotice, { voice: dpdpVoice, language: 'hi-IN', speechPace }),
    synthesize(baseGreeting, { voice: tenant.voice, language: tenant.primary_language, speechPace }),
  ]);

  const ttsLatencyMs = Math.max(1, Date.now() - turnStart);
  let tts = combineMp3Segments([dpdpTts, greetingTts]);
  if (tts) {
    tts = { ...tts, latencyMs: ttsLatencyMs };
  } else if (dpdpTts.mode === 'audio' || greetingTts.mode === 'audio') {
    const primaryAudio = greetingTts.mode === 'audio' ? greetingTts : dpdpTts;
    tts = {
      ...primaryAudio,
      text: `${dpdpTts.text} ${greetingTts.text}`.trim(),
      segments: [dpdpTts, greetingTts],
      latencyMs: ttsLatencyMs,
    };
  } else {
    tts = {
      mode: 'browser',
      provider: greetingTts.provider || 'mock',
      text: `${dpdpTts.text} ${greetingTts.text}`.trim() || greeting,
      voice: greetingTts.voice || tenant.voice,
      language: greetingTts.language || 'en-IN',
      pace: speechPace,
      latencyMs: ttsLatencyMs,
    };
  }

  return {
    call,
    reply: greeting,
    tts,
    voice: tenant.voice,
    language: tenant.primary_language || 'English',
    latencyMs: ttsLatencyMs,
    provider: tts.provider,
    deflected: false,
  };
}

/** Handle one caller turn. `input` is { text } (browser/typed) or { url|buffer } (audio). */
export async function handleTurn(tenant, call, callerText) {
  const turnStart = Date.now();
  const speechPace = parseSpeechPace(tenant.speech_pace);

  if (isQuotaExhausted(tenant)) {
    const reply = quotaDeflectionMessage(tenant);
    return {
      reply,
      deflected: true,
      reason: 'QUOTA_EXHAUSTED',
      voice: tenant?.voice,
      language: tenant?.primary_language || 'English',
      latencyMs: Math.max(1, Date.now() - turnStart),
      tts: { mode: 'browser', provider: 'quota-deflect', text: reply },
      toolsUsed: [],
      kbUsed: [],
      provider: 'quota-guard',
    };
  }
  const history = convos.get(call.id) || [];
  history.push({ role: 'user', content: callerText });
  await persist(tenant.id, call.id, 'user', callerText);

  // Layer 2 — Immediate emergency deflection (108 / 112 + escalate_to_human)
  if (detectEmergency(callerText)) {
    const escResult = await executeTool('escalate_to_human', { reason: 'Emergency symptoms reported' }, { tenant, call });
    await persist(tenant.id, call.id, 'tool', escResult, 'escalate_to_human');
    history.push({ role: 'assistant', content: EMERGENCY_REPLY });
    await persist(tenant.id, call.id, 'assistant', EMERGENCY_REPLY);
    convos.set(call.id, history);
    const ttsStart = Date.now();
    const tts = await synthesize(EMERGENCY_REPLY, {
      voice: tenant.voice,
      language: tenant.primary_language,
      speechPace,
    });
    const latencyMs = Math.max(1, Date.now() - turnStart);
    tts.latencyMs = Math.max(1, Date.now() - ttsStart);
    return {
      reply: EMERGENCY_REPLY,
      tts,
      emergency: true,
      language: tenant.primary_language || 'English',
      voice: tenant.voice,
      latencyMs,
      toolsUsed: [{ name: 'escalate_to_human', args: { reason: 'Emergency symptoms reported' }, result: escResult }],
      kbUsed: [],
      provider: 'guardrail-emergency',
    };
  }

  // 1. RAG — retrieve tenant-scoped knowledge for this utterance.
  const kbChunks = await retrieve(tenant.id, callerText, 5);

  // 2. Build messages: fresh system prompt (with KB + immutable SAFETY_POLICY footer) + history.
  const system = buildSystemPrompt({ tenant, kbChunks });

  const messages = [{ role: 'system', content: system }, ...history];

  // 3. LLM with tool-calling.
  let llm = await chat({
    messages,
    tools: toolSchemas,
    mockContext: {
      businessName: tenant.name,
      agentName: tenant.agent_name,
      callerNumber: call.caller_number,
      callerName: call.caller_name,
    },
  });

  const usedTools = [];

  // 4. Execute tool calls, feed results back, get the final spoken reply.
  //    (loop guards against runaway tool chains)
  let guard = 0;
  while (llm.toolCalls?.length && guard++ < 4) {
    // Record the assistant's tool-call intent in history (OpenAI format).
    history.push({
      role: 'assistant',
      content: llm.content || '',
      tool_calls: llm.toolCalls.map((t) => ({ id: t.id, type: 'function', function: { name: t.name, arguments: JSON.stringify(t.arguments) } })),
    });

    for (const t of llm.toolCalls) {
      if(t.name==='book_appointment' && usedTools.some(x=>x.name===t.name)) break;
      const result = await executeTool(t.name, t.arguments, { tenant, call });
      usedTools.push({ name: t.name, args: t.arguments, result });
      history.push({ role: 'tool', tool_call_id: t.id, name: t.name, content: result });
      await persist(tenant.id, call.id, 'tool', result, t.name);
    }

    if(usedTools.some(t=>t.name==='book_appointment')) break;
    llm = await chat({
      messages: [{ role: 'system', content: system }, ...history],
      tools: toolSchemas,
      mockContext: { businessName: tenant.name, agentName: tenant.agent_name, callerNumber: call.caller_number },
    });
  }

  const rawReply = llm.content || 'Is there anything else I can help you with?';
  // Layer 3 — Post-LLM deterministic output filter before TTS
  const filtered = sanitizeAssistantOutput(rawReply);
  const booking=usedTools.find(x=>x.name==='book_appointment');
  const reply = booking ? booking.result :
    /(?:booked|appointment (?:is )?confirmed|sent (?:you|a)|बुक हो गई|कन्फर्म हो)/i.test(filtered.text)
    ? 'Please check the booking status with staff.' : filtered.text;
  history.push({ role: 'assistant', content: reply });
  await persist(tenant.id, call.id, 'assistant', reply);
  convos.set(call.id, history);

  // Dynamic dual-pipeline language routing (As per Customer & As per Model)
  const langAnalysis = analyzeCustomerLanguage(callerText, tenant);
  const langDetected = langAnalysis.language;
  let activeLang = tenant.primary_language || 'English';
  let activeVoice = tenant.voice;

  const mode = tenant.multilingual_mode || 'auto_mirror';

  if (mode === 'auto_mirror' || mode === 'auto') {
    // As per Customer: Mirror customer's spoken language
    if (langDetected === 'hindi' || langDetected === 'hinglish') {
      activeLang = 'Hindi';
      // As per Model: Route Hindi to tenant's configured hindi_model or Sarvam
      activeVoice = tenant.hindi_model || 'sarvam_bulbul_v2';
    } else if (langDetected === 'english') {
      activeLang = 'English';
      activeVoice = tenant.english_model || tenant.voice || 'aura-asteria-en';
    } else {
      activeLang = langDetected.charAt(0).toUpperCase() + langDetected.slice(1);
      activeVoice = tenant.regional_model || 'sarvam_indic';
    }
  } else if (mode === 'bilingual_hinglish') {
    // Natural Indian bilingual blend
    activeLang = 'Hinglish';
    activeVoice = tenant.hindi_model || 'sarvam_bulbul_v2';
  } else {
    // Fixed enforcement of tenant primary language
    activeLang = tenant.primary_language || 'English';
    activeVoice = tenant.voice;
  }

  const ttsStart = Date.now();
  const tts = await synthesize(reply, { voice: activeVoice, language: activeLang, speechPace });
  const latencyMs = Math.max(1, Date.now() - turnStart);
  tts.latencyMs = Math.max(1, Date.now() - ttsStart);
  return {
    reply,
    tts,
    language: activeLang,
    voice: activeVoice,
    latencyMs,
    customerLanguage: langDetected,
    customerConfidence: langAnalysis.confidence,
    routedModel: activeVoice,
    toolsUsed: usedTools,
    kbUsed: kbChunks.map((c) => ({ source: c.source_file, score: +(c.score || 0).toFixed(3) })),
    provider: llm.provider,
  };
}

/** End the call: transcript, summary, sentiment, legal hold, usage metering. */
export async function endCall(tenant, call, { durationSec, recordingUrl } = {}) {
  const history = convos.get(call.id) || [];
  const turns = history.filter((m) => m.role === 'user' || m.role === 'assistant');
  const transcript = turns.map((m) => `${m.role === 'user' ? 'Caller' : tenant.agent_name || 'Agent'}: ${m.content}`).join('\n');

  const started = new Date(call.started_at).getTime();
  const duration = durationSec ?? Math.max(db.supabase?0:20, Math.round((Date.now() - started) / 1000));

  const escalated = (await db.getById('calls', call.id))?.escalated || false;
  const summary=heuristicSummary(transcript), sentiment=heuristicSentiment(transcript);
  if(db.supabase){
    const {error}=await db.supabase.rpc('reception_finish',{p_call:call.id,p_tenant:tenant.id,
      p_duration:Math.max(0,Math.round(duration)),p_text:transcript,p_summary:summary,p_sentiment:sentiment});
    convos.delete(call.id);
    if(error)throw Error('Unable to verify call completion');
    return db.getById('calls',call.id);
  }

  const minutes = +(duration / 60).toFixed(2);
  const costInr = +(minutes * costPerMin()).toFixed(2);
  const legalHold = Boolean(call.legal_hold);
  const updated = await db.update('calls', call.id, {
    ended_at: new Date().toISOString(),
    duration_sec: duration,
    transcript,
    summary,
    sentiment,
    escalated,
    legal_hold: legalHold,
    resolved: !escalated,
    status: 'completed',
    recording_url: null,
    recording_key: null,
  });


  // Usage metering (blueprint Part 10 & BUILD_INSTRUCTIONS Phase 6)
  const prevUsed = Number(tenant.minutes_used || 0);
  const newTotalMinutes = +(prevUsed + minutes).toFixed(2);
  await db.insert('usage_logs', { tenant_id: tenant.id, call_id: call.id, minutes, cost_inr: costInr, billed_at: new Date().toISOString() });
  await db.update('tenants', tenant.id, { minutes_used: newTotalMinutes });

  convos.delete(call.id);
  return updated;
}

function heuristicSummary(transcript) {
  const callerLines = transcript.split('\n').filter((l) => l.startsWith('Caller:')).map((l) => l.replace('Caller:', '').trim());
  const topics = [];
  const t = transcript.toLowerCase();
  if (/price|cost|how much|₹|charge/.test(t)) topics.push('Asked about pricing');
  if (/book|appointment|schedule|consultation/.test(t)) topics.push('Discussed booking an appointment');
  if (/hour|open|time|address|where/.test(t)) topics.push('Asked about hours or location');
  if (/escalat|human|manager|complaint/.test(t)) topics.push('Requested a human / raised a concern');
  const bullets = (topics.length ? topics : [callerLines[0] || 'General enquiry']).map((x) => `• ${x}`);
  return bullets.join('\n');
}

function heuristicSentiment(transcript) {
  const t = transcript.toLowerCase();
  if (/angry|upset|ridiculous|terrible|worst|complaint|frustrat|not happy/.test(t)) return 'negative';
  if (/thank|great|perfect|awesome|appreciate|wonderful|helpful/.test(t)) return 'positive';
  return 'neutral';
}
