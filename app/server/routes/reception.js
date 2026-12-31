import { Router } from 'express';
import { db } from '../db/store.js';
import { authRequired } from '../middleware/authRequired.js';
import { loadTenant, tenantRequired } from '../middleware/tenant.js';
import { channels } from '../services/channels.js';
import { exportContact } from '../services/crm.js';
import { insights, classify } from '../services/insights.js';
import { mobile } from '../services/booking.js';
import { reviewedTransfers, isLocalMockDev } from '../config.js';

const router = Router();
const route = (handler) => (req, res, next) => Promise.resolve(handler(req, res)).catch(next);
const owned = async (t, table, id) => {
  const row = await db.getById(table, id);
  if (!row || row.tenant_id !== t.id) throw Object.assign(Error('Not found'), { status: 404 });
  return row;
};
const records = (t, table, where = {}) =>
  db.select(table, {
    where: { tenant_id: t.id, ...where },
    order: table === 'message_permissions' ? 'changed_at' : 'created_at',
    dir: 'desc',
  });
router.use(authRequired, loadTenant);
router.get(
  '/clients',
  route(async (req, res) => {
    const clients = await db.select('tenants', { where: { partner_id: req.user.id } });
    res.json({
      clients: clients.map((t) => ({
        id: t.id,
        name: t.name,
        brand: t.brand,
        minutes: t.minutes_used,
        plan: t.plan,
        live: t.is_live,
      })),
    });
  }),
);
router.patch(
  '/clients/:id',
  route(async (req, res) => {
    const brand = String(req.body.brand || '')
      .trim()
      .slice(0, 50);
    const t = await db.getById('tenants', req.params.id);
    if (!t || t.partner_id !== req.user.id) return res.sendStatus(404);
    if (db.supabase) {
      const { data, error } = await db.supabase
        .from('tenants')
        .update({ brand })
        .eq('id', t.id)
        .eq('partner_id', req.user.id)
        .select('id');
      if (error || !data.length) return res.sendStatus(409);
    } else await db.update('tenants', t.id, { brand });
    res.json({ ok: true });
  }),
);
router.use(tenantRequired);
router.get(
  '/',
  route(async ({ tenant: t }, res) => {
    const [calls, appts, jobs, faqs, contacts] = await Promise.all(
      ['calls', 'appointments', 'reception_jobs', 'knowledge_chunks', 'contacts'].map((table) =>
        records(t, table),
      ),
    );
    const cfg = channels()[t.id] || {};
    const { leads, totals } = insights(calls, appts);
    res.json({
      totals,
      leads,
      jobs: jobs
        .filter((j) => !['received', 'superseded'].includes(j.status))
        .map(({ job_key, remote_id, ...j }) => j),
      faqs: faqs.filter((f) => f.public_faq).map(({ id, content }) => ({ id, content })),
      contacts: contacts.map(({ id, name, phone }) => ({ id, name, phone })),
      settings: {
        leadLink:
          t.wa_enabled && mobile(cfg.wa?.publicNumber)
            ? 'https://wa.me/' + mobile(cfg.wa.publicNumber) + '?text=HUMAN%20enquiry'
            : null,
        brand: t.brand,
        partner: t.partner_id,
        booking_enabled: !!t.booking_enabled,
        booking_open: t.booking_open || '09:00',
        booking_close: t.booking_close || '19:00',
        booking_days: t.booking_days || [1, 2, 3, 4, 5, 6],
        wa_enabled: !!t.wa_enabled,
        crm_enabled: !!t.crm_enabled,
        waReady: !!(
          reviewedTransfers() &&
          cfg.wa?.numberId &&
          cfg.wa?.wabaId &&
          cfg.wa?.token &&
          process.env.META_APP_SECRET &&
          process.env.ENABLE_META_SEND === 'true'
        ),
        crmTargets: ['sheets', 'zoho', 'leadsquared'].filter((x) => cfg[x] && reviewedTransfers()),
        reviewEnabled: process.env.ENABLE_AI_REVIEW === 'true',
        processing: reviewedTransfers()
          ? 'Reviewed international'
          : isLocalMockDev()
            ? 'Local simulation'
            : 'India restricted',
      },
    });
  }),
);
router.patch(
  '/settings',
  route(async ({ tenant: t, body: b }, res) => {
    const patch = {};
    if (b.booking_enabled !== undefined) {
      const ok = (x) => /^([01]\d|2[0-3]):(00|30)$/.test(x);
      if (
        typeof b.booking_enabled !== 'boolean' ||
        !ok(b.booking_open) ||
        !ok(b.booking_close) ||
        b.booking_close <= b.booking_open ||
        !Array.isArray(b.booking_days) ||
        !b.booking_days.length ||
        !b.booking_days.every((n) => Number.isInteger(n) && n >= 1 && n <= 7)
      )
        return res.status(400).json({ error: 'Choose weekdays and valid half-hour boundaries in IST.' });
      for (const k of ['booking_enabled', 'booking_open', 'booking_close', 'booking_days']) patch[k] = b[k];
    }
    for (const k of ['crm_enabled', 'wa_enabled']) {
      if (typeof b[k] !== 'boolean') continue;
      if (b[k]) {
        const cfg = channels()[t.id];
        if (isLocalMockDev() || !reviewedTransfers() || !cfg) return res.sendStatus(409);
        if (
          k === 'wa_enabled' &&
          (!cfg.wa?.numberId ||
            !cfg.wa.wabaId ||
            !cfg.wa.token ||
            !process.env.META_APP_SECRET ||
            process.env.ENABLE_META_SEND !== 'true' ||
            !['confirmed', 'reminder', 'cancelled', 'rescheduled'].every((x) => cfg.wa.templates?.[x]))
        )
          return res
            .status(409)
            .json({ error: 'Configure sender, webhook, four utility templates and delivery worker first.' });
        if (k === 'crm_enabled' && !['zoho', 'sheets', 'leadsquared'].some((x) => cfg[x]))
          return res.sendStatus(409);
      }
      patch[k] = b[k];
    }
    if (!Object.keys(patch).length) return res.sendStatus(400);
    await db.update('tenants', t.id, patch);
    res.json({ ok: true });
  }),
);
router.post(
  '/partner',
  route(async ({ body, tenant: t }, res) => {
    let id = null;
    if (body.email) {
      const [user] = await db.select('users', { where: { email: String(body.email).trim().toLowerCase() } });
      if (!user || user.id === t.owner_id || user.role !== 'owner')
        return res.status(400).json({ error: 'Check partner account.' });
      id = user.id;
    }
    await db.update('tenants', t.id, { partner_id: id, brand: null });
    await db.insert('events', {
      tenant_id: t.id,
      type: 'partner',
      message: id ? 'Partner granted branding and usage access' : 'Partner removed',
    });
    res.json({ ok: true });
  }),
);
router.post(
  '/faq',
  route(async ({ tenant: t, body }, res) => {
    const content = String(body.content || '').trim();
    if (
      body.approved !== true ||
      !/^.{3,150}\? .{3,295}$/.test(content) ||
      /\d{8}|@|https?:|otp|password/i.test(content)
    )
      return res
        .status(400)
        .json({ error: 'Add one approved public question? answer pair without personal data or links.' });
    await db.insert('knowledge_chunks', {
      tenant_id: t.id,
      public_faq: true,
      source_file: 'public-faq',
      content,
    });
    res.json({ ok: true });
  }),
);
router.post(
  '/review/:id',
  route(async ({ tenant: t, params }, res) => {
    if (process.env.ENABLE_AI_REVIEW !== 'true') return res.sendStatus(409);
    const c = await owned(t, 'calls', params.id);
    const review = await classify(c);
    if (!review) return res.status(409).json({ error: 'Review unavailable. Use the rule checks.' });
    if (db.supabase) {
      const { data, error } = await db.supabase
        .from('calls')
        .update({ review })
        .eq('tenant_id', t.id)
        .eq('id', c.id)
        .is('scrubbed_at', null)
        .select('id');
      if (error || !data.length) return res.sendStatus(409);
    } else await db.update('calls', c.id, { review });
    res.json({ review });
  }),
);
router.post(
  '/stop',
  route(async ({ tenant: t, body }, res) => {
    const phone = mobile(body.phone);
    if (!db.supabase || !phone) return res.sendStatus(400);
    const { error } = await db.supabase.rpc('reception_inbound', {
      p_tenant: t.id,
      p_phone: phone,
      p_message: 'staff-' + crypto.randomUUID(),
      p_stamp: new Date().toISOString(),
      p_command: 'stop',
      p_reply: '',
      p_human: false,
    });
    if (error) throw error;
    res.json({ ok: true });
  }),
);
router.post(
  '/tasks/:id',
  route(async ({ tenant: t, body, params }, res) => {
    const j = await owned(t, 'reception_jobs', params.id);
    if (!['open', 'failed', 'uncertain', 'blocked', 'suppressed'].includes(j.status))
      return res.sendStatus(409);
    if (body.reply) {
      if (j.kind !== 'wa_staff' || j.status !== 'open' || !t.wa_enabled || !reviewedTransfers())
        return res.sendStatus(409);
      const [pref] = await records(t, 'message_permissions', { phone: j.phone });
      if (
        typeof body.reply !== 'string' ||
        !body.reply.trim() ||
        /password|otp|aadhaar|\d{8}/i.test(body.reply)
      )
        return res.status(400).json({ error: 'Use a short service reply without sensitive data.' });
      if (
        !(Date.parse(pref?.last_inbound) > Date.now() - 86400000) ||
        !(pref.allowed || pref.evidence === 'session only')
      )
        return res.status(409).json({ error: 'Window closed or person opted out.' });
      await db.insert('reception_jobs', {
        tenant_id: t.id,
        kind: 'reply',
        phone: j.phone,
        content: String(body.reply).slice(0, 700),
        job_key: 'staff:' + j.id,
        status: 'queued',
      });
    }
    if (j.kind === 'handover' && j.call_id && ['connected', 'failed'].includes(body.transfer)) {
      await owned(t, 'calls', j.call_id);
      await db.update('calls', j.call_id, { transfer_state: body.transfer });
    }
    await db.update('reception_jobs', j.id, { status: 'reviewed', updated_at: new Date().toISOString() });
    res.json({ ok: true });
  }),
);
router.post(
  '/export',
  route(async ({ tenant: t, body }, res) => {
    if (
      isLocalMockDev() ||
      !reviewedTransfers() ||
      !t.crm_enabled ||
      body.authorised !== true ||
      !['sheets', 'zoho', 'leadsquared'].includes(body.target)
    )
      return res.sendStatus(403);
    const c = await owned(t, 'contacts', body.id);
    const target = body.target,
      cfg = channels()[t.id]?.[target];
    if (!cfg || !mobile(c.phone)) return res.sendStatus(409);
    const row = await db.insert('reception_jobs', {
      tenant_id: t.id,
      kind: 'crm_' + target,
      status: 'sending',
      job_key: 'sync:' + target + ':' + c.id,
    });
    let status = 'uncertain';
    try {
      status = (await exportContact(target, cfg, c)) ? 'exported' : 'failed';
    } catch {}
    await db.update('reception_jobs', row.id, { status });
    res.json({ status });
  }),
);
export default router;
