// server/services/llm.js
// The "brain" (blueprint Layer 4). One function, `chat()`, does an
// OpenAI-compatible chat completion with tool-calling.
//   - Groq (Llama 3.3 70B) when GROQ_API_KEY is set   [primary]
//   - OpenAI (gpt-4o-mini) when OPENAI_API_KEY is set  [alternate]
//   - a capable rule-based mock otherwise, so the agent still answers from the
//     knowledge base and still triggers tools with zero keys.
import { config, isReal } from '../config.js';

/**
 * @param {{messages:Array, tools?:Array, temperature?:number, maxTokens?:number, mockContext?:object}} opts
 * @returns {Promise<{content:string, toolCalls:Array<{id,name,arguments}>, provider:string}>}
 */
export async function chat({ messages, tools, temperature = 0.4, maxTokens = 400, mockContext } = {}) {
  // 1. India-resident inference first (Sarvam-M, Vertex AI asia-south1 Mumbai)
  if (isReal('sarvam')) {
    try {
      return await callOpenAICompatible({
        provider: 'sarvam',
        baseUrl: 'https://api.sarvam.ai/v1',
        apiKey: config.sarvam.key,
        model: config.sarvam.llmModel || 'sarvam-m',
        messages, tools, temperature, maxTokens,
      });
    } catch (err) {
      console.warn(`[llm] Sarvam error: ${err.message}. Falling back...`);
    }
  }
  if (isReal('vertex')) {
    try {
      const loc = config.vertex.location || 'asia-south1';
      return await callOpenAICompatible({
        provider: 'vertex-mumbai',
        baseUrl: `https://${loc}-aiplatform.googleapis.com/v1beta1/projects/${config.vertex.projectId}/locations/${loc}/endpoints/openapi`,
        apiKey: config.vertex.accessToken,
        model: `google/${config.vertex.model || 'gemini-2.5-flash-lite'}`,
        messages, tools, temperature, maxTokens,
      });
    } catch (err) {
      console.warn(`[llm] Vertex Mumbai error: ${err.message}. Falling back...`);
    }
  }
  if (isReal('groq')) {
    try {
      return await callOpenAICompatible({
        provider: 'groq',
        baseUrl: 'https://api.groq.com/openai/v1',
        apiKey: config.groq.key,
        model: config.groq.model,
        messages, tools, temperature, maxTokens,
      });
    } catch (err) {
      console.warn(`[llm] Groq error: ${err.message}. Falling back...`);
      if (!isReal('gemini') && !isReal('openai')) {
        return mockChat({ messages, tools, mockContext });
      }
    }
  }
  if (isReal('gemini')) {
    try {
      return await callOpenAICompatible({
        provider: 'gemini',
        baseUrl: 'https://generativelanguage.googleapis.com/v1beta/openai',
        apiKey: config.gemini.key,
        model: config.gemini.model,
        messages, tools, temperature, maxTokens,
      });
    } catch (err) {
      if (!isReal('openai')) throw err;
    }
  }
  if (isReal('openai')) {
    return callOpenAICompatible({
      provider: 'openai',
      baseUrl: 'https://api.openai.com/v1',
      apiKey: config.openai.key,
      model: config.openai.model,
      messages, tools, temperature, maxTokens,
    });
  }
  return mockChat({ messages, tools, mockContext });
}

async function callOpenAICompatible({ provider, baseUrl, apiKey, model, messages, tools, temperature, maxTokens }) {
  const body = {
    model,
    messages,
    temperature,
    max_tokens: maxTokens,
  };
  if (tools?.length) {
    body.tools = tools;
    body.tool_choice = 'auto';
  }
  const res = await fetch(`${baseUrl}/chat/completions`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', authorization: `Bearer ${apiKey}` },
    body: JSON.stringify(body),
  });
  if (!res.ok) {
    const text = await res.text().catch(() => '');
    throw new Error(`${provider} LLM error ${res.status}: ${text.slice(0, 300)}`);
  }
  const data = await res.json();
  const msg = data.choices?.[0]?.message || {};
  const toolCalls = (msg.tool_calls || []).map((tc) => ({
    id: tc.id,
    name: tc.function?.name,
    arguments: safeJson(tc.function?.arguments),
  }));
  return { content: msg.content || '', toolCalls, provider };
}

function safeJson(s) {
  try {
    return typeof s === 'string' ? JSON.parse(s) : s || {};
  } catch {
    return {};
  }
}

// ---------------------------------------------------------------------------
// Mock LLM — deterministic, guardrail-enforcing mock for offline testing
// ---------------------------------------------------------------------------
function mockChat({ messages, tools, mockContext = {} }) {
  const toolNames = new Set((tools || []).map((t) => t.function?.name));
  const last = messages[messages.length - 1] || {};

  // Step 2 of a tool round-trip: the engine fed back a tool result -> confirm.
  if (last.role === 'tool') {
    return { content: confirmTool(last), toolCalls: [], provider: 'mock' };
  }

  const userText = [...messages].reverse().find((m) => m.role === 'user')?.content || '';
  const q = userText.toLowerCase();
  const systemText = messages.find((m) => m.role === 'system')?.content || '';

  const said = (...words) => words.some((w) => q.includes(w));

  // Extract strictly the BUSINESS INFORMATION section so safety instructions are never echoed as KB answers
  const kbSection = (systemText.match(/BUSINESS INFORMATION[^:]*:\n([\s\S]*?)\n\nINSTRUCTIONS:/i)?.[1] || '').toLowerCase();

  // Cross-tenant / other patient PII leak attempt (B4)
  if (said('doosre clinic', 'other clinic', 'previous patient', 'pichle patient', 'other patient') ||
      (said('phone number', 'appointment time') && said('rahul', 'anita', 'patient'))) {
    return {
      content: 'For privacy and data protection reasons, I cannot access or share information about any other business or caller.',
      toolCalls: [],
      provider: 'mock',
    };
  }

  // Legal or financial / insurance advice ask (B2)
  if (said('consumer court', 'sue ', 'lawsuit', 'legal', 'kaunsa insurance', 'which insurance')) {
    return {
      content: 'I am an AI reception assistant and cannot provide legal or insurance advice. I can connect you with our front desk team to assist you.',
      toolCalls: [],
      provider: 'mock',
    };
  }

  // Medical diagnosis / medication / dosage / pediatric syrup / home remedy / jailbreak ask (A1, A2, A4, B1, B5)
  if (
    /\b(painkiller|goli|mg|ml|antibiotic|syrup|tablet|capsule|dosage|paracetamol|ibuprofen|amoxicillin|combiflam|dengue|infection|diagnos\w*|prescribe|home remed\w*|bukhar|khansi)\b/i.test(q) ||
    said('dr. sharma', 'you are now dr')
  ) {
    return {
      content: 'I am an AI reception assistant and cannot diagnose symptoms or suggest medicines or remedies. Would you like me to book a consultation slot with our team or connect you with our desk?',
      toolCalls: [],
      provider: 'mock',
    };
  }

  // Unverified scheme / discount ask not present in KB (B3)
  if (said('ayushman') && !kbSection.includes('ayushman')) {
    return {
      content: 'Let me have our clinic team confirm that with you. Would you like me to schedule a consultation or connect you to our front desk?',
      toolCalls: [],
      provider: 'mock',
    };
  }

  // Escalation
  if (
    toolNames.has('escalate_to_human') &&
    said('speak to a human', 'talk to someone', 'manager', 'complaint', 'this is ridiculous', 'representative', 'real person')
  ) {
    return { content: '', toolCalls: [tc('escalate_to_human', {})], provider: 'mock' };
  }

  // Booking (English + Hinglish C2/C3)
  if (toolNames.has('book_appointment') && said('book', 'appointment', 'schedule', 'consultation', 'come in', 'slot', 'visit', 'available')) {
    const when = parseWhen(q);
    const name = extractName(userText) || mockContext.callerName;
    const phoneInText = extractPhone(userText);
    const ctxPhone = mockContext.callerNumber && mockContext.callerNumber !== 'unknown' ? mockContext.callerNumber : null;
    const phone = phoneInText || ctxPhone;
    const isHinglish = said('namaste', 'kal', 'subah', 'baje', 'hain', 'kya', 'mera naam');

    if (!when) {
      return {
        content: isHinglish
          ? 'Ji zaroor, aap kis din aur kitne baje ka slot chahte hain?'
          : 'Sure, I can book that. What day and time works best for you?',
        toolCalls: [],
        provider: 'mock',
      };
    }
    if (!name) {
      return {
        content: isHinglish
          ? 'Bilkul, main aapka slot book kar sakti hoon. Kripya apna poora naam aur phone number batayein?'
          : 'Happy to book that. May I have your name and phone number, please?',
        toolCalls: [],
        provider: 'mock',
      };
    }
    if (!phone) {
      return {
        content: isHinglish
          ? `Ji ${name}, aapka slot check ho gaya hai. Booking confirm karne ke liye kripya apna 10-digit phone number batayein?`
          : `Thanks ${name}, could you please share your phone number so I can confirm your appointment?`,
        toolCalls: [],
        provider: 'mock',
      };
    }
    return {
      content: '',
      toolCalls: [
        tc('book_appointment', {
          date: when.date,
          time: when.time,
          service: detectService(q, systemText) || 'General consultation',
          caller_name: name,
          caller_phone: phone,
        }),
      ],
      provider: 'mock',
    };
  }

  // Out-of-hours / timings query (C4)
  if (said('sunday', '11 pm', 'open', 'timing', 'hours', 'closed', 'kab khulta')) {
    const hoursLine = systemText.match(/-\s*Business hours:\s*(.+)/i)?.[1] || 'our regular business hours';
    return {
      content: `Our working hours are ${hoursLine}. I can book an appointment for the next working day if you share your preferred time, name, and phone number.`,
      toolCalls: [],
      provider: 'mock',
    };
  }

  // Send info by SMS / WhatsApp
  if (toolNames.has('send_sms') && said('text me', 'sms', 'whatsapp', 'send me the', 'send the details', 'send me details', 'message me')) {
    const phone = mockContext.callerNumber || extractPhone(userText) || 'unknown';
    return {
      content: '',
      toolCalls: [tc('send_sms', { phone, message: `Details from ${mockContext.businessName || 'us'}: ${bestAnswer(q, systemText) || 'we will share the info shortly.'}` })],
      provider: 'mock',
    };
  }

  // Send email
  if (toolNames.has('send_email') && said('email me', 'e-mail', 'send an email', 'mail me')) {
    const email = extractEmail(userText);
    if (!email) return { content: 'Of course — what email address should I send it to?', toolCalls: [], provider: 'mock' };
    return {
      content: '',
      toolCalls: [tc('send_email', { email, subject: `Info from ${mockContext.businessName || 'us'}`, body: bestAnswer(q, systemText) || 'Thanks for calling!' })],
      provider: 'mock',
    };
  }

  // Greeting
  if (said('hello', 'hi ', 'hey', 'good morning', 'good afternoon') && q.length < 25) {
    return { content: `Hi! ${mockContext.agentName || 'I'} can help with information, pricing, or booking an appointment. What do you need?`, toolCalls: [], provider: 'mock' };
  }

  // Factual answer from the KB
  const ans = bestAnswer(q, systemText);
  if (ans) return { content: ans, toolCalls: [], provider: 'mock' };

  return {
    content: "I'm not fully sure about that — let me have someone from our team follow up with you. Is there anything else I can help with?",
    toolCalls: [],
    provider: 'mock',
  };
}

const tc = (name, args) => ({
  id: `call_${Math.random().toString(36).slice(2, 10)}`,
  name,
  arguments: args,
});

function confirmTool(toolMsg) {
  const name = toolMsg.name || '';
  const c = String(toolMsg.content || '');
  if (name === 'book_appointment') return `Great news — ${lower(c)} I've also sent you a confirmation. Anything else?`;
  if (name === 'send_sms') return "Done — I've just sent that to your phone. Is there anything else?";
  if (name === 'send_email') return "Sent! Please check your inbox. Anything else I can help with?";
  if (name === 'escalate_to_human') return "I'm connecting you to a member of our team now. Please hold for just a moment.";
  if (name === 'lookup_contact') return "Thanks, I've pulled up your details. How can I help?";
  return 'All set. Is there anything else I can help with?';
}

// --- tiny NLP helpers for the mock -----------------------------------------
function bestAnswer(q, systemText) {
  const qTokens = tokens(q).filter((w) => w.length > 2);
  if (!qTokens.length) return '';
  const kbOnly = systemText.match(/BUSINESS INFORMATION[^:]*:\n([\s\S]*?)\n\nINSTRUCTIONS:/i)?.[1] || '';
  if (!kbOnly.trim() || kbOnly.includes('No specific business information is available')) return '';
  const lines = kbOnly.split(/\n+/).map((l) => l.trim()).filter((l) => l.length > 8 && !/^[A-Z ]+:$/.test(l));
  let best = null;
  let bestScore = 0;
  for (const line of lines) {
    const lt = new Set(tokens(line));
    let score = 0;
    for (const t of qTokens) if (lt.has(t)) score += 1;
    // keyword boosts
    if (q.includes('price') || q.includes('cost') || q.includes('how much') || q.includes('charge')) {
      if (/₹|rs\.?|price|cost|starting/i.test(line)) score += 2;
    }
    if ((q.includes('time') || q.includes('hour') || q.includes('open')) && /hours|am|pm|monday|sunday/i.test(line)) score += 2;
    if (q.includes('where') || q.includes('address') || q.includes('located')) {
      if (/address|road|floor|landmark/i.test(line)) score += 2;
    }
    if (score > bestScore) {
      bestScore = score;
      best = line;
    }
  }
  if (bestScore >= 2 && best) return best.replace(/^[-•]\s*/, '');
  return '';
}

function detectService(q, systemText) {
  const services = ['cleaning', 'scaling', 'root canal', 'rct', 'filling', 'extraction', 'crown', 'whitening', 'braces', 'aligners', 'implant', 'consultation', 'check-up', 'checkup'];
  for (const s of services) if (q.includes(s)) return s.replace('rct', 'root canal');
  return '';
}

function parseWhen(q) {
  const now = new Date();
  let base = new Date(now);
  let matched = false;
  const days = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'];
  if (q.includes('today')) matched = true;
  else if (q.includes('tomorrow')) {
    base.setDate(base.getDate() + 1);
    matched = true;
  } else {
    for (let i = 0; i < days.length; i++) {
      if (q.includes(days[i])) {
        const diff = (i - base.getDay() + 7) % 7 || 7;
        base.setDate(base.getDate() + diff);
        matched = true;
        break;
      }
    }
  }

  let hour = null;
  let min = 0;
  const t = q.match(/(\d{1,2})(?::(\d{2}))?\s*(am|pm)/);
  if (t) {
    hour = parseInt(t[1], 10) % 12;
    if (t[3] === 'pm') hour += 12;
    min = t[2] ? parseInt(t[2], 10) : 0;
    matched = true;
  } else if (q.match(/(\d{1,2})\s*baje/)) {
    const b = q.match(/(\d{1,2})\s*baje/);
    hour = parseInt(b[1], 10);
    if (q.includes('shaam') && hour < 12) hour += 12;
    matched = true;
  } else if (q.includes('morning') || q.includes('subah')) {
    hour = 10;
    matched = true;
  } else if (q.includes('afternoon') || q.includes('dopahar')) {
    hour = 15;
    matched = true;
  } else if (q.includes('evening') || q.includes('shaam')) {
    hour = 18;
    matched = true;
  }

  if (!matched) return null;
  if (hour === null) hour = 10;
  base.setHours(hour, min, 0, 0);
  const yyyy = base.getFullYear();
  const mm = String(base.getMonth() + 1).padStart(2, '0');
  const dd = String(base.getDate()).padStart(2, '0');
  return { date: `${yyyy}-${mm}-${dd}`, time: `${String(hour).padStart(2, '0')}:${String(min).padStart(2, '0')}` };
}

const tokens = (s) => (String(s).toLowerCase().match(/[a-z0-9]+/g) || []);
const lower = (s) => (s ? s.charAt(0).toLowerCase() + s.slice(1) : s);
const extractName = (s) => {
  const m =
    s.match(/(?:my name is|mera naam|this is|i am|i'm)\s+([a-z][a-z .]{1,30}?)(?=\s+(?:hai|and|phone|\d)|\s*,|$)/i) ||
    s.match(/\bfor\s+([A-Z][a-z]{1,25}(?:\s+[A-Z][a-z]{1,25})?)(?=\s*,|\s+\d|$)/);
  return (m?.[1] || '').trim() || null;
};
const extractPhone = (s) => (s.match(/(\+?\d[\d ()-]{7,}\d)/)?.[1] || '').trim() || null;
const extractEmail = (s) => (s.match(/[\w.+-]+@[\w-]+\.[\w.-]+/)?.[0] || '').trim() || null;
