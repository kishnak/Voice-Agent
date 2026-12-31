// server/routes/calls.js — call log, transcript, deletion requests & live test call loop.
import { Router } from 'express';
import { db } from '../db/store.js';
import { authRequired } from '../middleware/authRequired.js';
import { loadTenant, tenantRequired } from '../middleware/tenant.js';
import { startCall, handleTurn, endCall } from '../agent/engine.js';

const router = Router();
router.use(authRequired, loadTenant, tenantRequired);

// Per-tenant sliding window rate limit on /simulate/* (prevents runaway test-portal API burn)
const SIM_WINDOW_MS = 60_000;
const SIM_MAX_REQ = Number(process.env.SIMULATE_RPM || 40);
const simHits = new Map();
function simulateRateLimit(req, res, next) {
  const tid = req.tenant.id;
  const now = Date.now();
  const list = (simHits.get(tid) || []).filter((t) => now - t < SIM_WINDOW_MS);
  if (list.length >= SIM_MAX_REQ) {
    return res.status(429).json({
      code: 'RATE_LIMIT',
      error: `Test call simulator rate limit exceeded (max ${SIM_MAX_REQ} requests/minute per business).`,
    });
  }
  list.push(now);
  simHits.set(tid, list);
  next();
}

// List calls (newest first) + tenant deletion request statuses
router.get('/', async (req, res, next) => {
  try {
    const calls = await db.select('calls', { where: { tenant_id: req.tenant.id }, order: 'started_at', dir: 'desc' });
    const reqs = await db.select('deletion_requests', { where: { tenant_id: req.tenant.id }, order: 'created_at', dir: 'desc' });
    const reqByCall = new Map();
    for (const r of reqs) {
      if (!reqByCall.has(r.call_id)) reqByCall.set(r.call_id, r);
    }
    const enriched = calls.map((c) => ({
      ...c,
      deletion_request: reqByCall.get(c.id) || null,
    }));
    res.json({ calls: enriched });
  } catch (err) {
    next(err);
  }
});

// One call + its transcript turns + any deletion request
router.get('/:id', async (req, res, next) => {
  try {
    const call = await db.getById('calls', req.params.id);
    if (!call || call.tenant_id !== req.tenant.id) return res.status(404).json({ error: 'Call not found' });
    const messages = await db.select('messages', { where: { call_id: call.id }, order: 'created_at', dir: 'asc' });
    const reqs = await db.select('deletion_requests', { where: { call_id: call.id }, order: 'created_at', dir: 'desc', limit: 1 });
    res.json({ call, messages, deletionRequest: reqs[0] || null });
  } catch (err) {
    next(err);
  }
});

// Request-only DPDP deletion (409 LEGAL_HOLD if call is under safety/dispute legal hold)
router.post('/:id/deletion-request', async (req, res, next) => {
  try {
    const call = await db.getById('calls', req.params.id);
    if (!call || call.tenant_id !== req.tenant.id) return res.status(404).json({ error: 'Call not found' });
    if (call.legal_hold === true) {
      return res.status(409).json({
        code: 'LEGAL_HOLD',
        error: 'This call record is placed under Legal Hold due to a safety/emergency escalation and cannot be deleted until legal hold is released.',
      });
    }
    const existing = await db.select('deletion_requests', { where: { call_id: call.id, tenant_id: req.tenant.id } });
    const pending = existing.find((r) => r.status === 'pending');
    if (pending) {
      return res.status(200).json({ request: pending, alreadyPending: true });
    }
    const request = await db.insert('deletion_requests', {
      tenant_id: req.tenant.id,
      call_id: call.id,
      requested_by: req.user.id,
      status: 'pending',
      requested_at: new Date().toISOString(),
    });
    await db.insert('events', {
      tenant_id: req.tenant.id,
      type: 'deletion_requested',
      message: `Call erasure requested for call ${call.id.slice(0, 8)}`,
    });
    res.status(201).json({ request });
  } catch (err) {
    next(err);
  }
});

// --- Live test call (authenticated customer portal only) ---------------------
router.post('/simulate/start', simulateRateLimit, async (req, res, next) => {
  try {
    const { callerNumber, callerName } = req.body || {};
    const { call, reply, tts, deflected, reason } = await startCall(req.tenant, {
      callerNumber: callerNumber || '+91 90000 00000',
      callerName: callerName || null,
    });
    if (deflected) {
      return res.status(402).json({ error: 'Monthly minute quota exhausted', code: reason, deflected: true, reply });
    }
    res.status(201).json({ callId: call.id, reply, tts });
  } catch (err) {
    next(err);
  }
});

router.post('/simulate/:id/message', simulateRateLimit, async (req, res, next) => {
  try {
    const call = await db.getById('calls', req.params.id);
    if (!call || call.tenant_id !== req.tenant.id) return res.status(404).json({ error: 'Call not found' });
    if(!call.simulated || call.status!=='in-progress')return res.sendStatus(409);
    const text = String(req.body?.text || '').trim();
    if (!text) return res.status(400).json({ error: 'Message text required' });
    const out = await handleTurn(req.tenant, call, text);
    if (out.deflected) {
      return res.status(402).json({ error: 'Monthly minute quota exhausted', code: out.reason, deflected: true, reply: out.reply });
    }
    res.json(out);
  } catch (err) {
    next(err);
  }
});

router.post('/simulate/:id/end', async (req, res, next) => {
  try {
    const call = await db.getById('calls', req.params.id);
    if (!call || call.tenant_id !== req.tenant.id) return res.status(404).json({ error: 'Call not found' });
    if(!call.simulated || call.status!=='in-progress')return res.sendStatus(409);
    const updated = await endCall(req.tenant, call, { durationSec: req.body?.durationSec });
    res.json({ call: updated });
  } catch (err) {
    next(err);
  }
});

export default router;
