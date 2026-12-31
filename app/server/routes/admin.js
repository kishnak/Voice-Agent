// server/routes/admin.js — platform owner command center across ALL tenants
import { Router } from 'express';
import { db } from '../db/store.js';
import { PLANS, COST_PER_MIN_INR, OVERAGE_INR_PER_MIN, TAX_CONFIG, modeSummary, config, isReal } from '../config.js';
import { authRequired, adminRequired } from '../middleware/authRequired.js';
import { routeReady, releaseVoiceLinkDid, releaseVoiceLinkChannel } from '../services/telephony.js';
import { deleteRecording } from '../services/integrations/r2.js';
import { getTelephonyHealth, runWatchdogCheck } from '../services/watchdog.js';

const router = Router();
router.use(authRequired, adminRequired);

const aiInfraExGstPerMin = +(COST_PER_MIN_INR.stt + COST_PER_MIN_INR.llm + COST_PER_MIN_INR.tts + COST_PER_MIN_INR.misc).toFixed(2); // ₹2.35/min
const costPerMin = +(COST_PER_MIN_INR.telephony + aiInfraExGstPerMin).toFixed(2); // ₹2.63/min (with VoiceLink ₹0.28/min)
const unregCashPerMin = +(
  COST_PER_MIN_INR.telephony * TAX_CONFIG.voicelinkCashMultiplier +
  aiInfraExGstPerMin * TAX_CONFIG.aiGstMultiplier
).toFixed(2); // ~₹3.11/min cash outgo pre-GST ITC

router.get('/overview', async (req, res, next) => {
  try {
    const tenants = await db.select('tenants', { order: 'created_at', dir: 'desc' });
    const users = await db.select('users');
    const userMap = new Map(users.map((u) => [u.id, u]));

    const rows = [];
    let mrr = 0;
    let totalMinutes = 0;
    let totalCost = 0;
    let totalCalls = 0;

    for (const t of tenants) {
      const plan = PLANS[t.plan] || PLANS.starter;
      const calls = await db.count('calls', { tenant_id: t.id });
      const minutes = Number(t.minutes_used || 0);
      const isActive = t.subscription_status !== 'cancelled';
      const revenue = isActive
        ? (t.billing_cycle === 'annual' ? plan.annual_monthly_inr : plan.price_inr) +
          Math.max(0, minutes - plan.minutes) * (t.overage_enabled !== false ? OVERAGE_INR_PER_MIN : 0)
        : 0;
      const fixedCost = isActive
        ? Math.round(
            ((t.voicelink_channel_count || plan.channels || 1) * COST_PER_MIN_INR.channel_fixed_inr +
              (plan.numbers || 1) * COST_PER_MIN_INR.did_fixed_inr) *
              TAX_CONFIG.voicelinkCashMultiplier
          )
        : 0;
      const variableCost = +(minutes * (t.call_recording === 0 ? unregCashPerMin - 0.03 * TAX_CONFIG.aiGstMultiplier : unregCashPerMin)).toFixed(0);
      const cost = variableCost + fixedCost;
      const owner = userMap.get(t.owner_id);

      mrr += revenue;
      totalMinutes += minutes;
      totalCost += cost;
      totalCalls += calls;

      rows.push({
        id: t.id,
        name: t.name,
        slug: t.slug,
        business_type: t.business_type || 'General',
        phone_number: t.phone_number || '',
        public_business_number: t.public_business_number || '',
        byoc_carrier: t.byoc_carrier || '',
        agent_name: t.agent_name || 'AI Assistant',
        voice: t.voice || 'sarvam_bulbul_v2',
        primary_language: t.primary_language || 'English',
        plan: plan.id,
        planName: plan.name,
        billing_cycle: t.billing_cycle || 'monthly',
        subscription_status: t.subscription_status || 'active',
        is_live: Boolean(t.is_live),
        calls,
        minutesUsed: +minutes.toFixed(1),
        minutesLimit: plan.minutes,
        revenueInr: Math.round(revenue),
        costInr: cost,
        marginInr: Math.round(revenue - cost),
        ownerEmail: owner?.email || 'N/A',
        ownerName: owner?.name || 'Owner',
        kyc_status: t.kyc_status || 'pending',
        kyc_pan: t.kyc_pan || null,
        kyc_aadhaar_ref: t.kyc_aadhaar_ref || null,
        kyc_aadhaar_otp_verified: Boolean(t.kyc_aadhaar_otp_verified),
        kyc_business_proof_type: t.kyc_business_proof_type || null,
        kyc_business_proof_id: t.kyc_business_proof_id || null,
        kyc_website_url: t.kyc_website_url || null,
        kyc_gbp_url: t.kyc_gbp_url || null,
        kyc_privacy_policy_url: t.kyc_privacy_policy_url || null,
        kyc_submitted_at: t.kyc_submitted_at || null,
        kyc_reviewed_at: t.kyc_reviewed_at || null,
        kyc_reject_reason: t.kyc_reject_reason || null,
        accepted_aup_at: t.accepted_aup_at || null,
        is_bfsi: Boolean(t.is_bfsi),
        bfsi_160_verified: Boolean(t.bfsi_160_verified),
        internal_test_sandbox: Boolean(t.internal_test_sandbox),
        call_recording: t.call_recording ?? 1,
        created_at: t.created_at,
      });
    }

    // Platform-wide recent calls
    const allCalls = await db.select('calls', { order: 'started_at', dir: 'desc', limit: 20 });
    const tenantMap = new Map(tenants.map((t) => [t.id, t.name]));
    const recentCalls = allCalls.map((c) => ({
      ...c,
      tenant_name: tenantMap.get(c.tenant_id) || 'Unknown Business',
    }));

    const pendingDeletionRequests = (await db.select('deletion_requests', { where: { status: 'pending' } }).catch(() => [])).length;

    res.json({
      mode: modeSummary(),
      totals: {
        tenants: tenants.length,
        live: tenants.filter((t) => t.is_live).length,
        paused: tenants.filter((t) => !t.is_live).length,
        kycPendingReview: rows.filter((r) => r.kyc_status === 'submitted').length,
        pendingDeletionRequests,
        totalCalls,
        mrrInr: Math.round(mrr),
        totalMinutes: +totalMinutes.toFixed(1),
        infraCostInr: totalCost,
        grossMarginInr: Math.round(mrr - totalCost),
        marginPct: mrr ? Math.round(((mrr - totalCost) / mrr) * 100) : 0,
      },
      tenants: rows,
      recentCalls,
      costModel: {
        aiInfraExGstPerMin,
        perMinInr: costPerMin,
        unregCashPerMin,
        overageInrPerMin: OVERAGE_INR_PER_MIN,
        breakdown: COST_PER_MIN_INR,
        taxConfig: TAX_CONFIG,
      },
    });
  } catch (err) {
    next(err);
  }
});

// Toggle a tenant's phone receptionist live/paused state
router.post('/tenants/:id/toggle-live', async (req, res, next) => {
  try {
    const { id } = req.params;
    const tenant = await db.getById('tenants', id);
    if (!tenant) return res.status(404).json({ error: 'Tenant not found' });

    if(!tenant.is_live&&!routeReady(tenant))return res.status(409).json({error:'Verified carrier route and active approved account required.'});
    const updated = await db.update('tenants', id, { is_live: !tenant.is_live });
    res.json({ ok: true, tenant: updated });
  } catch (err) {
    next(err);
  }
});

// Change a tenant's subscription plan
router.post('/tenants/:id/plan', async (req, res, next) => {
  try {
    const { id } = req.params;
    const { plan } = req.body || {};
    if (!PLANS[plan]) return res.status(400).json({ error: 'Invalid plan id' });

    const tenant = await db.getById('tenants', id);
    if (!tenant) return res.status(404).json({ error: 'Tenant not found' });

    const updated = await db.update('tenants', id, {
      plan,
      minutes_limit: PLANS[plan].minutes,
    });
    res.json({ ok: true, tenant: updated });
  } catch (err) {
    next(err);
  }
});

// Real-time API probe for all 8 providers
router.get('/api-health', async (req, res, next) => {
  try {
    const results = {};

    // 1. Deepgram
    if (isReal('deepgram')) {
      const t0 = Date.now();
      try {
        const dRes = await fetch('https://api.deepgram.com/v1/projects', {
          headers: { Authorization: `Token ${config.deepgram.key}` },
        });
        results.deepgram = { status: dRes.ok ? 'active' : 'failed', latencyMs: Date.now() - t0, code: dRes.status };
      } catch (e) {
        results.deepgram = { status: 'error', error: e.message };
      }
    } else {
      results.deepgram = { status: 'mock' };
    }

    // 2. Sarvam
    if (isReal('sarvam')) {
      const t0 = Date.now();
      try {
        const sRes = await fetch('https://api.sarvam.ai/text-to-speech', {
          method: 'POST',
          headers: { 'api-subscription-key': config.sarvam.key, 'content-type': 'application/json' },
          body: JSON.stringify({ inputs: ['hi'], target_language_code: 'hi-IN', speaker: 'priya', model: 'bulbul:v3' }),
        });
        results.sarvam = { status: sRes.ok ? 'active' : 'failed', latencyMs: Date.now() - t0, code: sRes.status };
      } catch (e) {
        results.sarvam = { status: 'error', error: e.message };
      }
    } else {
      results.sarvam = { status: 'mock' };
    }

    // 3. Exotel
    if (isReal('exotel')) {
      const t0 = Date.now();
      try {
        const auth = Buffer.from(`${config.exotel.key}:${config.exotel.token}`).toString('base64');
        const exRes = await fetch(`https://api.exotel.com/v1/Accounts/${config.exotel.sid}.json`, {
          headers: { Authorization: `Basic ${auth}` },
        });
        results.exotel = { status: exRes.ok ? 'active' : 'failed', latencyMs: Date.now() - t0, code: exRes.status };
      } catch (e) {
        results.exotel = { status: 'error', error: e.message };
      }
    } else {
      results.exotel = { status: 'mock' };
    }

    // 4. Twilio
    if (isReal('twilio')) {
      const t0 = Date.now();
      try {
        const auth = Buffer.from(`${config.twilio.sid}:${config.twilio.token}`).toString('base64');
        const twRes = await fetch(`https://api.twilio.com/2010-04-01/Accounts/${config.twilio.sid}.json`, {
          headers: { Authorization: `Basic ${auth}` },
        });
        results.twilio = { status: twRes.ok ? 'active' : 'failed', latencyMs: Date.now() - t0, code: twRes.status };
      } catch (e) {
        results.twilio = { status: 'error', error: e.message };
      }
    } else {
      results.twilio = { status: 'mock' };
    }

    // 5. Cal.com
    if (isReal('calcom')) {
      const t0 = Date.now();
      try {
        const cRes = await fetch('https://api.cal.com/v2/me', {
          headers: { Authorization: `Bearer ${config.calcom.key}` },
        });
        results.calcom = { status: cRes.ok ? 'active' : 'failed', latencyMs: Date.now() - t0, code: cRes.status };
      } catch (e) {
        results.calcom = { status: 'error', error: e.message };
      }
    } else {
      results.calcom = { status: 'mock' };
    }

    // 6. Resend
    if (isReal('resend')) {
      results.resend = { status: 'active', note: 'Sending restricted key' };
    } else {
      results.resend = { status: 'mock' };
    }

    // 7. Supabase
    results.supabase = { status: db.mode === 'supabase' ? 'active' : 'fallback-local', mode: db.mode };

    // 8. Groq
    results.groq = { status: isReal('groq') ? (config.groq.key.startsWith('gsk_') ? 'active' : 'misconfigured') : 'mock-fallback' };

    res.json({ ok: true, timestamp: new Date().toISOString(), results });
  } catch (err) {
    next(err);
  }
});

// ---- KYC admin endpoints ------------------------------------------------

// Get tenants pending KYC review
router.get('/tenants/kyc-queue', async (req, res, next) => {
  try {
    const all = await db.select('tenants', { order: 'kyc_submitted_at', dir: 'asc' });
    const users = await db.select('users');
    const userMap = new Map(users.map((u) => [u.id, u]));
    const queue = all
      .filter((t) => t.kyc_status === 'submitted')
      .map((t) => ({
        id: t.id,
        name: t.name,
        slug: t.slug,
        business_type: t.business_type,
        kyc_status: t.kyc_status,
        kyc_pan: t.kyc_pan,
        kyc_aadhaar_otp_verified: t.kyc_aadhaar_otp_verified,
        kyc_business_proof_type: t.kyc_business_proof_type,
        kyc_business_proof_id: t.kyc_business_proof_id,
        kyc_website_url: t.kyc_website_url,
        kyc_gbp_url: t.kyc_gbp_url,
        kyc_privacy_policy_url: t.kyc_privacy_policy_url,
        kyc_submitted_at: t.kyc_submitted_at,
        is_bfsi: t.is_bfsi,
        accepted_aup_at: t.accepted_aup_at,
        ownerEmail: userMap.get(t.owner_id)?.email || 'N/A',
        ownerName: userMap.get(t.owner_id)?.name || 'Owner',
      }));
    res.json({ queue });
  } catch (err) {
    next(err);
  }
});

/**
 * Admin KYC action: approve | reject | bfsi_160_verified | internal_test_sandbox
 * For 'approve': require all 5 checklist items confirmed in body:
 *   checklist: { pan: true, aadhaar: true, business_proof: true, website: true, privacy_policy: true }
 */
router.post('/tenants/:id/kyc', async (req, res, next) => {
  try {
    const { id } = req.params;
    const { action, reject_reason, checklist, internal_test_sandbox, bfsi_160_verified } = req.body || {};
    const tenant = await db.getById('tenants', id);
    if (!tenant) return res.status(404).json({ error: 'Tenant not found' });

    let patch = {};

    if (action === 'approve') {
      // Mandatory 5-point checklist
      const cl = checklist || {};
      const missing = ['pan', 'aadhaar', 'business_proof', 'website', 'privacy_policy'].filter((k) => !cl[k]);
      if (missing.length > 0) {
        return res.status(400).json({
          code: 'CHECKLIST_INCOMPLETE',
          error: `KYC cannot be approved until all 5 audit checklist items are confirmed. Missing: ${missing.join(', ')}`,
          missing,
        });
      }
      patch = {
        kyc_status: 'approved',
        kyc_reviewed_at: new Date().toISOString(),
        kyc_reviewer_id: req.user.id,
        kyc_reject_reason: null,
      };
    } else if (action === 'reject') {
      if (!reject_reason) return res.status(400).json({ error: 'reject_reason required' });
      patch = {
        kyc_status: 'rejected',
        kyc_reviewed_at: new Date().toISOString(),
        kyc_reviewer_id: req.user.id,
        kyc_reject_reason: reject_reason,
      };
    } else if (action === 'bfsi_160_verified') {
      patch = { bfsi_160_verified: bfsi_160_verified === true };
    } else if (action === 'internal_test_sandbox') {
      if(db.supabase)return res.status(409).json({error:'Test override disabled for live databases.'});
      patch = { internal_test_sandbox: internal_test_sandbox === true };
    } else {
      return res.status(400).json({ error: 'action must be one of: approve, reject, bfsi_160_verified, internal_test_sandbox' });
    }

    const updated = await db.update('tenants', id, patch);
    await db.insert('events', {
      tenant_id: id,
      type: `kyc_${action}`,
      message: `KYC ${action} by admin${reject_reason ? ': ' + reject_reason : ''}`,
    });
    res.json({ ok: true, tenant: updated });
  } catch (err) {
    next(err);
  }
});

// Admin-triggered cancel + VoiceLink auto-release
router.post('/tenants/:id/cancel', async (req, res, next) => {
  try {
    const { id } = req.params;
    const tenant = await db.getById('tenants', id);
    if (!tenant) return res.status(404).json({ error: 'Tenant not found' });

    if (tenant.voicelink_did_id) {
      await releaseVoiceLinkDid(tenant.voicelink_did_id, { releaseMode: 2 }).catch((e) =>
        console.warn('[admin/cancel] DID release warn:', e.message)
      );
    }
    if (tenant.voicelink_client_id && tenant.voicelink_channel_count) {
      await releaseVoiceLinkChannel(tenant.voicelink_client_id, tenant.voicelink_channel_count).catch((e) =>
        console.warn('[admin/cancel] channel release warn:', e.message)
      );
    }

    const updated = await db.update('tenants', id, {
      is_live: false,
      subscription_status: 'cancelled',
      voicelink_did_id: null,
      voicelink_bot_id: null,
      voicelink_channel_count: 0,
    });
    await db.insert('events', { tenant_id: id, type: 'admin_cancel', message: 'Admin cancelled subscription; VoiceLink resources released' });
    res.json({ ok: true, tenant: updated });
  } catch (err) {
    next(err);
  }
});

// ---- Watchdog & Outage Monitoring -------------------------------------------
router.get('/telephony-watchdog', async (req, res, next) => {
  try {
    const fresh = req.query.refresh === '1' ? await runWatchdogCheck() : getTelephonyHealth();
    const health = fresh.checkedAt ? fresh : await runWatchdogCheck();
    res.json({ ok: !health.degraded, ...health });
  } catch (err) {
    next(err);
  }
});

// ---- Legal Hold & DPDP Request-Only Erasure Queue ---------------------------
router.post('/calls/:id/legal-hold', async (req, res, next) => {
  try {
    const call = await db.getById('calls', req.params.id);
    if (!call) return res.status(404).json({ error: 'Call not found' });
    const nextHold = typeof req.body?.legal_hold === 'boolean' ? req.body.legal_hold : !call.legal_hold;
    const updated = await db.update('calls', call.id, { legal_hold: nextHold });
    await db.insert('events', {
      tenant_id: call.tenant_id,
      type: nextHold ? 'legal_hold_enabled' : 'legal_hold_released',
      message: `Legal Hold ${nextHold ? 'enabled' : 'released'} on call ${call.id.slice(0, 8)} by admin`,
    });
    res.json({ ok: true, call: updated });
  } catch (err) {
    next(err);
  }
});

router.get('/deletion-requests', async (req, res, next) => {
  try {
    const reqs = await db.select('deletion_requests', { order: 'created_at', dir: 'desc' });
    const tenants = await db.select('tenants');
    const tenantMap = new Map(tenants.map((t) => [t.id, t.name]));
    const enriched = [];
    for (const r of reqs) {
      const call = await db.getById('calls', r.call_id);
      enriched.push({
        ...r,
        tenant_name: tenantMap.get(r.tenant_id) || 'Unknown Business',
        call: call
          ? {
              id: call.id,
              caller_number: call.caller_number,
              caller_name: call.caller_name,
              started_at: call.started_at,
              duration_sec: call.duration_sec,
              legal_hold: Boolean(call.legal_hold),
              recording_url: call.recording_url,
              recording_key: call.recording_key,
              deleted_audio_at: call.deleted_audio_at,
              notice_at: call.notice_at,
            }
          : null,
      });
    }
    res.json({ requests: enriched });
  } catch (err) {
    next(err);
  }
});

router.post('/deletion-requests/:id/approve', async (req, res, next) => {
  try {
    const reqRow = await db.getById('deletion_requests', req.params.id);
    if (!reqRow) return res.status(404).json({ error: 'Deletion request not found' });
    const call = await db.getById('calls', reqRow.call_id);
    if (!call) return res.status(404).json({ error: 'Referenced call not found' });

    if (call.legal_hold === true) {
      return res.status(409).json({
        code: 'LEGAL_HOLD',
        error: 'Call is under Legal Hold. Release legal hold before approving DPDP erasure.',
      });
    }

    if(db.supabase){
      const {error}=await db.supabase.rpc('reception_scrub',{p_tenant:call.tenant_id,p_call:call.id,p_actor:req.user.id,p_request:reqRow.id});
      if(error)return res.status(409).json({error:'Review holds, prior media removal, active delivery and pending request first.'});
      return res.json({ok:true,request:await db.getById('deletion_requests',reqRow.id),call:await db.getById('calls',call.id)});
    }
    const s3Key =
      call.recording_key ||
      (typeof call.recording_url === 'string' && call.recording_url.startsWith('mock://recordings/')
        ? call.recording_url.replace('mock://recordings/', '')
        : null);

    let deletionResult = { deleted: false };
    if (s3Key) {
      deletionResult = await deleteRecording(s3Key);
    }

    const nowIso = new Date().toISOString();
    // Preserve CDR metadata (started_at, duration_sec, dpdp_consent_at, status) for mock data;
    // scrub recording + caller PII + transcript body.
    const updatedCall = await db.update('calls', call.id, {
      recording_url: null,
      deleted_audio_at: nowIso,
      caller_number: 'SCRUBBED',
      caller_name: 'SCRUBBED',
      transcript: '[REDACTED — DPDP Erasure Request Approved]',
      summary: '[REDACTED — DPDP Erasure Request Approved]',
    });

    const updatedRequest = await db.update('deletion_requests', reqRow.id, {
      status: 'approved',
      reviewed_by: req.user.id,
      reviewed_at: nowIso,
    });

    await db.insert('erasure_audit', {
      tenant_id: call.tenant_id,
      call_id: call.id,
      deletion_request_id: reqRow.id,
      action: 'audio_deleted',
      performed_by: req.user.id,
      s3_key: s3Key,
      note: `Admin approved DPDP erasure (mock CDR retained). S3 deletion: ${JSON.stringify(deletionResult)}`,
    });

    res.json({ ok: true, request: updatedRequest, call: updatedCall, deletionResult });
  } catch (err) {
    next(err);
  }
});

router.post('/deletion-requests/:id/reject', async (req, res, next) => {
  try {
    const reqRow = await db.getById('deletion_requests', req.params.id);
    if (!reqRow) return res.status(404).json({ error: 'Deletion request not found' });
    const reject_reason = String(req.body?.reject_reason || req.body?.reason || '').trim() || 'Rejected by administrator';
    const updatedRequest = await db.update('deletion_requests', reqRow.id, {
      status: 'rejected',
      reject_reason,
      reviewed_by: req.user.id,
      reviewed_at: new Date().toISOString(),
    });
    res.json({ ok: true, request: updatedRequest });
  } catch (err) {
    next(err);
  }
});

export default router;
