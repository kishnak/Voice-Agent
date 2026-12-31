// server/routes/telephony.js — fail-closed inbound call webhooks (VoiceLink / Exotel / Twilio)
import { Router } from 'express';
import { reviewedTransfers } from '../config.js';
import { db } from '../db/store.js';
import { routeReady, verifyWebhook } from '../services/telephony.js';
import { startCall, handleTurn, endCall } from '../agent/engine.js';

const router = Router();

function checkWebhookAuth(req) {
  const provider = req.query.provider || (req.headers.authorization ? 'voicelink' : 'exotel');
  return verifyWebhook({
    provider,
    signature: req.headers['x-twilio-signature'] || req.headers['x-exotel-signature'],
    authHeader: req.headers.authorization,
    url: req.originalUrl,
    params: req.body,
    body: req.rawBody ? req.rawBody.toString('utf8') : JSON.stringify(req.body || {}),
  });
}

async function tenantForNumber(toNumber) {
  const digits = String(toNumber || '').replace(/\D/g, '');
  if (digits.length < 10) return null;
  const all = await db.select('tenants', {});
  return (
    all.find((t) => {
      const td = String(t.phone_number || '').replace(/\D/g, '');
      return td && (td === digits || td.endsWith(digits.slice(-10)) || digits.endsWith(td.slice(-10))) && t.is_live && routeReady(t);
    }) || null
  );
}

// Incoming call — provider hits this when a call arrives on a tenant's number.
router.post('/incoming', async (req, res, next) => {
  try {
    if (!checkWebhookAuth(req)) {
      return res.status(403).json({ error: 'Invalid webhook signature' });
    }

    // VoiceLink uses callerId = our DID, customerNumber = actual caller
    const to = req.body?.callerId || req.body?.To || req.body?.CallTo || req.body?.to;
    const from = req.body?.customerNumber || req.body?.From || req.body?.CallFrom || req.body?.from;
    const tenant = await tenantForNumber(to);
    if (!tenant) return res.status(404).json({ error: 'No live agent for this number' });

    if(db.supabase && !req.body?.callId && !req.body?.CallSid)return res.sendStatus(400);
    const ref=req.body?.permissionRef;
    const permissionRef=typeof ref==='string' && /^perm_[\w-]{8,100}$/.test(ref)?ref:null;
    if((reviewedTransfers()||process.env.REQUIRE_CALL_PERMISSION_REF==='true')&&!permissionRef)
      return res.status(403).json({error:'Use staff route. Pre-call permission reference required.'});
    const { call, reply, deflected } = await startCall(tenant, {
      callerNumber: from, permissionRef,
      externalCallId: req.body?.callId || req.body?.CallSid || null,
    });
    if (deflected) {
      return res.status(200).json({ callId: call?.id || null, deflected: true, say: reply });
    }

    res.json({
      callId: call.id,
      say: reply,
      noticeIncluded: true,
    });
  } catch (err) {
    next(err);
  }
});

// A speech turn from the media bridge (already transcribed).
router.post('/turn', async (req, res, next) => {
  try {
    if (!checkWebhookAuth(req)) {
      return res.status(403).json({ error: 'Invalid webhook signature' });
    }
    const { callId, text } = req.body || {};
    const call = await db.getById('calls', callId);
    if (!call) return res.status(404).json({ error: 'Call not found' });
    const tenant = await db.getById('tenants', call.tenant_id);
    if(!tenant?.is_live||!routeReady(tenant)||call.simulated||call.status!=='in-progress')return res.sendStatus(409);
    if((reviewedTransfers()||process.env.REQUIRE_CALL_PERMISSION_REF==='true')&&!call.permission_ref)return res.sendStatus(403);
    const out = await handleTurn(tenant, call, String(text || ''));
    res.json({ say: out.reply });
  } catch (err) {
    next(err);
  }
});

// Call ended.
router.post('/status', async (req, res, next) => {
  try {
    if (!checkWebhookAuth(req)) {
      return res.status(403).json({ error: 'Invalid webhook signature' });
    }
    const callId = req.body?.callId || req.body?.CallSid;
    const call = await db.getById('calls', callId);
    if (!call) return res.status(404).json({ error: 'Call not found' });
    const tenant = await db.getById('tenants', call.tenant_id);
    if(call.simulated)return res.sendStatus(409);
    await endCall(tenant, call, {
      durationSec: Number(req.body?.durationSeconds || req.body?.duration || req.body?.CallDuration) || undefined,
      recordingUrl: req.body?.recordingUrl || req.body?.RecordingUrl || undefined,
    });
    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
});

export default router;
