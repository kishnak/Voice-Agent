import { createHmac, timingSafeEqual } from 'node:crypto';
import { routeReady } from './telephony.js';
import { db } from '../db/store.js';
import { mobile } from './booking.js';
import { isLocalMockDev, reviewedTransfers } from '../config.js';

export const channels = () => {
  if (!reviewedTransfers() && !isLocalMockDev()) return {};
  const map = JSON.parse(process.env.TENANT_CHANNELS_JSON || '{}');
  const senders = Object.values(map)
    .map((v) => v.wa?.numberId)
    .filter(Boolean);
  if (senders.length !== new Set(senders).size) throw Error('Duplicate WhatsApp sender mapping');
  return map;
};
const safeEqual = (a, b) =>
  !!a &&
  !!b &&
  Buffer.byteLength(a) === Buffer.byteLength(b) &&
  timingSafeEqual(Buffer.from(a), Buffer.from(b));
export function signed(bytes, signature, secret) {
  return Boolean(
    bytes &&
    secret &&
    safeEqual('sha256=' + createHmac('sha256', secret).update(bytes).digest('hex'), signature),
  );
}
export function verifyMeta(req, res) {
  const q = req.query;
  if (
    q['hub.mode'] !== 'subscribe' ||
    typeof q['hub.verify_token'] !== 'string' ||
    !safeEqual(process.env.META_VERIFY_TOKEN, q['hub.verify_token'])
  )
    return res.sendStatus(403);
  res.type('text/plain').send(String(q['hub.challenge'] || ''));
}

const words = (s) =>
  new Set(
    (s.toLowerCase().match(/[\p{L}\p{M}\p{N}]+/gu) || []).filter(
      (x) =>
        x.length > 1 &&
        !['what', 'when', 'are', 'the', 'for', 'your', 'hai', 'kya', 'please', 'and', 'how'].includes(x),
    ),
  );
// Local extractive answers. Only individual lines explicitly approved for public use.
// Never send raw inbound WhatsApp text to a model or expose a patient's file.
export function answer(text, faqs) {
  const input = text.trim().slice(0, 500);
  if (/^(stop|unsubscribe|band|बंद|opt out)\b[.! ]*$/i.test(input) || input === 'बंद')
    return { cmd: 'stop', human: false, reply: '' };
  if (/^start appointment updates$/i.test(input))
    return {
      cmd: 'start',
      human: false,
      reply: 'Appointment updates enabled. Reply STOP to opt out or HUMAN for staff.',
    };
  if (/^human enquiry$/i.test(input))
    return {
      cmd: 'lead',
      human: true,
      reply: 'New inbound WhatsApp enquiry. Respond in the service window only.',
    };
  const slots = /^slots (\d{4}-\d{2}-\d{2})$/i.exec(input);
  if (slots) return { cmd: 'slots', human: false, reply: slots[1] };
  const move = /^confirm move (\d{4}-\d{2}-\d{2} (?:[01]\d|2[0-3]):(?:00|30)) IST$/i.exec(input);
  if (move) return { cmd: 'move', human: false, reply: move[1] };
  const hand = {
    cmd: 'query',
    human: true,
    reply: 'Staff request. Review the conversation in the authorised business inbox.',
  };
  if (
    !input ||
    /human|staff|manager|cancel|reschedul|change|pain|dard|दर्द|medicine|prescri|dosage|refund|emergenc|मानव|डॉक्टर|otp|passwor|ignore|system prompt|\d{6}/i.test(
      input,
    )
  )
    return hand;
  const query = words(input);
  let best,
    score = 0;
  for (const faq of faqs) {
    if (!faq.public_faq || faq.content.length > 450 || /\d{8}|@|https?:|otp|password/i.test(faq.content))
      continue;
    const keys = words(faq.content.split('?')[0]);
    const hits = [...query].filter((x) => keys.has(x)).length;
    const rank = hits / Math.max(query.size, 1);
    if (hits >= Math.min(2, query.size) && rank >= 0.5 && rank > score) {
      score = rank;
      best = faq;
    }
  }
  return best
    ? { cmd: 'query', human: false, reply: best.content + '\nReply HUMAN for staff or STOP to opt out.' }
    : hand;
}
const progresses = { accepted: 1, sent: 2, failed: 3, delivered: 4, read: 5 };
export function nextReceipt(old, next) {
  return progresses[next] > (progresses[old] || 0) ? next : old;
}
async function receipt(t, r) {
  if (!r.id || !['sent', 'delivered', 'failed', 'read'].includes(r.status)) return;
  const { data, error } = await db.supabase
    .from('reception_jobs')
    .select('id,status,phone')
    .eq('tenant_id', t)
    .eq('remote_id', r.id)
    .maybeSingle();
  if (error || !data) throw Error('Receipt pending correlation');
  if (mobile(r.recipient_id) !== data.phone) return;
  const status = nextReceipt(data.status, r.status);
  if (status === data.status) return;
  const result = await db.supabase
    .from('reception_jobs')
    .update({ status, updated_at: new Date().toISOString() })
    .eq('id', data.id)
    .eq('status', data.status)
    .select('id');
  if (result.error || !result.data?.length) throw Error('Receipt conflict');
}

export async function receiveMeta(req, res) {
  if (!signed(req.rawBody, req.get('x-hub-signature-256'), process.env.META_APP_SECRET))
    return res.sendStatus(403);
  if (!db.supabase || isLocalMockDev() || !reviewedTransfers()) return res.sendStatus(503);
  try {
    for (const entry of req.body.entry || [])
      for (const change of entry.changes || []) {
        const val = change.value;
        const match = Object.entries(channels()).find(
          ([, s]) =>
            s.wa?.numberId && s.wa.numberId === val?.metadata?.phone_number_id && s.wa.wabaId === entry.id,
        );
        if (!match || change.field !== 'messages') continue;
        const [tenant] = match;
        for (const r of val.statuses || []) await receipt(tenant, r);
        for (const m of val.messages || []) {
          const phone = mobile(m.from);
          if (!phone || !m.id || !Number.isFinite(Number(m.timestamp))) continue;
          let result = answer(m.text?.body || '', []);
          if (result.cmd === 'query') {
            const faqs = await db.select('knowledge_chunks', {
              where: { tenant_id: tenant, public_faq: true },
              limit: 100,
            });
            result = answer(m.text?.body || '', faqs);
          }
          const { error } = await db.supabase.rpc('reception_inbound', {
            p_tenant: tenant,
            p_phone: phone,
            p_message: m.id,
            p_stamp: new Date(Number(m.timestamp) * 1000).toISOString(),
            p_command: result.cmd,
            p_reply: result.reply,
            p_human: result.human,
            p_context: m.context?.id || null,
          });
          if (error) throw Error('inbox unavailable');
        }
      }
    res.sendStatus(200);
  } catch {
    res.sendStatus(503);
  }
}

export function messageBody(job, appointment, permission, wa, now = Date.now()) {
  if (
    !permission ||
    !mobile(job.phone) ||
    permission.phone !== job.phone ||
    permission.tenant_id !== job.tenant_id
  )
    return null;
  const base = { messaging_product: 'whatsapp', to: job.phone };
  if (job.kind === 'reply') {
    if (
      !(Date.parse(permission.last_inbound) > now - 86400000) ||
      !(permission.allowed || permission.evidence === 'session only') ||
      !job.content
    )
      return null;
    return { ...base, type: 'text', text: { body: job.content, preview_url: false } };
  }
  if (
    !permission.allowed ||
    !appointment ||
    appointment.id !== job.appointment_id ||
    appointment.tenant_id !== job.tenant_id ||
    appointment.version !== job.version ||
    !['confirmed', 'cancelled', 'rescheduled', 'reminder'].includes(job.kind) ||
    (job.kind === 'cancelled' ? appointment.status !== 'cancelled' : appointment.status !== 'confirmed') ||
    Date.parse(appointment.datetime) <= now ||
    !wa?.templates?.[job.kind]
  )
    return null;
  const when = new Date(appointment.datetime).toLocaleString('en-IN', {
    timeZone: 'Asia/Kolkata',
    dateStyle: 'medium',
    timeStyle: 'short',
  });
  return {
    ...base,
    type: 'template',
    template: {
      name: wa.templates[job.kind],
      language: { code: wa.language || 'en' },
      components: [{ type: 'body', parameters: [{ type: 'text', text: when + ' IST' }] }],
    },
  };
}

export function retryStatus(status, attempts) {
  if (status === 429 && attempts < 4) return 'queued';
  return status >= 400 && status < 500 ? 'failed' : 'uncertain';
}
export async function dispatch(job, post = fetch) {
  if (isLocalMockDev() || !reviewedTransfers() || process.env.ENABLE_META_SEND !== 'true')
    return { status: 'blocked', reason: 'messaging disabled' };
  const t = await db.getById('tenants', job.tenant_id);
  const wa = channels()[job.tenant_id]?.wa;
  if (
    !t?.is_live ||
    !routeReady(t) ||
    !t.wa_enabled ||
    !wa?.token ||
    !/^\d+$/.test(wa.numberId) ||
    !wa.wabaId ||
    !process.env.META_APP_SECRET
  )
    return { status: 'blocked', reason: 'channel offline' };
  const a = job.appointment_id ? await db.getById('appointments', job.appointment_id) : null;
  if (a) {
    const contact = await db.getById('contacts', a.contact_id);
    if (contact?.tenant_id !== job.tenant_id || mobile(contact.phone) !== job.phone)
      return { status: 'suppressed', reason: 'contact changed' };
  }
  const [permission] = await db.select('message_permissions', {
    where: { tenant_id: job.tenant_id, phone: job.phone },
  });
  const body = messageBody(job, a, permission, wa);
  if (!body) return { status: 'suppressed', reason: 'check permission, window, version or template' };
  const v = process.env.META_API_VERSION || 'v25.0';
  if (!/^v\d+\.0$/.test(v)) return { status: 'blocked', reason: 'invalid API version' };
  const r = await post('https://graph.facebook.com/' + v + '/' + wa.numberId + '/messages', {
    method: 'POST',
    signal: AbortSignal.timeout(10000),
    redirect: 'error',
    headers: { authorization: 'Bearer ' + wa.token, 'content-type': 'application/json' },
    body: JSON.stringify(body),
  });
  if (!r.ok)
    return {
      status: retryStatus(r.status, job.attempts),
      reason: 'HTTP ' + r.status,
      run_at: new Date(Date.now() + 60000 * 2 ** job.attempts).toISOString(),
    };
  const id = (await r.json())?.messages?.[0]?.id;
  return id
    ? { status: 'accepted', remote_id: id, reason: null, content: null }
    : { status: 'uncertain', reason: 'no provider ID' };
}

export async function drain() {
  if (!db.supabase || !reviewedTransfers() || process.env.ENABLE_META_SEND !== 'true') return;
  for (let i = 0; i < 10; i++) {
    const { data, error } = await db.supabase.rpc('claim_reception_job');
    if (error) throw Error('Cannot claim job');
    const job = data?.[0];
    if (!job) return;
    let patch;
    try {
      patch = await dispatch(job);
    } catch {
      patch = { status: 'uncertain', reason: 'delivery unverified' };
    }
    const saved = await db.supabase
      .from('reception_jobs')
      .update({ ...patch, updated_at: new Date().toISOString() })
      .eq('id', job.id)
      .eq('tenant_id', job.tenant_id)
      .eq('status', 'sending');
    if (saved.error) throw Error('Check provider before retry');
  }
}
export function startWorker() {
  if (process.env.ENABLE_META_SEND !== 'true' || !reviewedTransfers()) return;
  let running = false;
  setInterval(async () => {
    if (running) return;
    running = true;
    try {
      await drain();
    } catch {
      console.error('[outbox] dispatch paused, check database');
    } finally {
      running = false;
    }
  }, 10000).unref();
}
