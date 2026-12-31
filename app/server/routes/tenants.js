// server/routes/tenants.js — business setup, settings, phone, go-live
import { Router } from 'express';
import { db } from '../db/store.js';
import { PLANS, isLocalMockDev } from '../config.js';
import { slugify } from '../lib/ids.js';
import { authRequired } from '../middleware/authRequired.js';
import { loadTenant, tenantRequired } from '../middleware/tenant.js';
import {
  provisionNumber, routeReady,
  sipForwardingInstructions,
  releaseVoiceLinkDid,
  releaseVoiceLinkChannel,
  requestBfsi160Did,
} from '../services/telephony.js';
import { ingestDocument } from '../services/rag.js';

const router = Router();

// Public: list plans (used by the logged-out landing page + onboarding).
// Registered BEFORE auth middleware so pricing renders without a token.
router.get('/plans', (req, res) => res.json({ plans: Object.values(PLANS) }));

router.use(authRequired, loadTenant);

// Create the business (onboarding steps 1-2). One tenant per owner.
router.post('/', async (req, res, next) => {
  try {
    if (req.tenant) return res.status(409).json({ error: 'You already have a business set up' });
    const b = req.body || {};
    if (!b.name) return res.status(400).json({ error: 'Business name is required' });
    const plan = PLANS[b.plan] || PLANS.starter;

    let slug = slugify(b.name);
    if ((await db.select('tenants', { where: { slug } })).length) slug = `${slug}-${Math.random().toString(36).slice(2, 6)}`;

    const tenant = await db.insert('tenants', {
      owner_id: req.user.id,
      name: b.name,
      slug,
      business_type: b.business_type || '',
      address: b.address || '',
      hours: b.hours || '',
      agent_name: b.agent_name || 'Riya',
      voice: b.voice || 'aura-asteria-en',
      primary_language: b.primary_language || 'English',
      secondary_language: b.secondary_language || 'Hindi',
      greeting: b.greeting || '',
      escalation_number: b.escalation_number || '',
      phone_number: '',
      call_recording: 0,
      sip_uri: '',
      plan: plan.id,
      minutes_used: 0,
      minutes_limit: plan.minutes,
      is_live: false,
    });

    // Optional: knowledge base pasted during onboarding (step 3)
    if (b.knowledge_text) await ingestDocument(tenant.id, b.knowledge_text, 'onboarding-paste');

    await db.insert('events', { tenant_id: tenant.id, type: 'created', message: 'Business created' });
    res.status(201).json({ tenant });
  } catch (err) {
    next(err);
  }
});

// Current tenant
router.get('/me', tenantRequired, (req, res) => res.json({ tenant: req.tenant }));

// Update settings (agent name/voice/language/hours/escalation/greeting/plan/speech_pace)
router.patch('/me', tenantRequired, async (req, res, next) => {
  try {
    const allowed = [
      'name',
      'business_type',
      'address',
      'hours',
      'agent_name',
      'voice',
      'speech_pace',
      'interruption_sensitivity',
      'primary_language',
      'secondary_language',
      'greeting',
      'escalation_number',
      'multilingual_mode',
      'hindi_model',
      'english_model',
      'regional_model',
      'code_switch_sensitivity',

      'public_business_number',
      'byoc_carrier',
      'overage_enabled',
      'billing_cycle',
    ];
    const patch = {};
    for (const k of allowed) if (k in (req.body || {})) patch[k] = req.body[k];

    // Anti-loop: escalation_number must not equal phone_number or public_business_number
    const escRaw = patch.escalation_number ?? req.tenant.escalation_number ?? '';
    const phoneRaw = req.tenant.phone_number ?? '';
    const pubRaw = patch.public_business_number ?? req.tenant.public_business_number ?? '';
    const normalize = (s) => String(s || '').replace(/\D/g, '').replace(/^(?:91|0)(?=\d{10}$)/, '');
    const escN = normalize(escRaw);
    if (escN && phoneRaw && escN === normalize(phoneRaw)) {
      return res.status(400).json({ code: 'VALIDATION_ERROR', error: 'Escalation number must not match your AI bridge DID (call loop risk). Use your personal mobile or a different backup line.' });
    }
    if (escN && pubRaw && escN === normalize(pubRaw)) {
      return res.status(400).json({ code: 'VALIDATION_ERROR', error: 'Escalation number must not match your public business number (call loop risk).' });
    }

    if (isLocalMockDev() && req.body?.plan && PLANS[req.body.plan]) {
      patch.plan = req.body.plan;
      patch.minutes_limit = PLANS[req.body.plan].minutes;
    }
    const tenant = await db.update('tenants', req.tenant.id, patch);
    res.json({ tenant });
  } catch (err) {
    next(err);
  }
});

// Helper generators for industry tailored dummy data
function getIndustryAppointments(tenantId, templateId) {
  const now = Date.now();
  const d1 = new Date(now + 2 * 3600 * 1000).toISOString();
  const d2 = new Date(now + 24 * 3600 * 1000).toISOString();
  const d3 = new Date(now + 48 * 3600 * 1000).toISOString();

  if (templateId === 'salon_spa') {
    return [
      { tenant_id: tenantId, customer_name: 'Tanya Mehra', customer_phone: '+91 98200 44112', service: 'Bridal Makeup & Styling Consultation', datetime: d1, status: 'confirmed', source: 'voice_agent', notes: 'Prefers senior stylist Zoya.' },
      { tenant_id: tenantId, customer_name: 'Shweta Roy', customer_phone: '+91 98111 88990', service: 'Organic Moroccan Hair Spa', datetime: d2, status: 'confirmed', source: 'voice_agent', notes: 'First visit, coupon code SPA15.' },
      { tenant_id: tenantId, customer_name: 'Neha Singhania', customer_phone: '+91 97234 11223', service: 'Hydra Facial & Manicure', datetime: d3, status: 'pending', source: 'manual', notes: 'Needs reminder via WhatsApp.' },
    ];
  }
  if (templateId === 'real_estate') {
    return [
      { tenant_id: tenantId, customer_name: 'Rajesh Mittal', customer_phone: '+91 98101 22334', service: '3 BHK Golf View Site Visit', datetime: d1, status: 'confirmed', source: 'voice_agent', notes: 'Requires chauffeur pick-up from Cyber Hub.' },
      { tenant_id: tenantId, customer_name: 'Col. V.K. Bakshi', customer_phone: '+91 98990 77665', service: 'Penthouse Walkthrough & Brochure', datetime: d2, status: 'confirmed', source: 'voice_agent', notes: 'Looking for immediate possession.' },
      { tenant_id: tenantId, customer_name: 'Ananya Sengupta', customer_phone: '+91 98300 44556', service: 'Commercial Space Lease Meeting', datetime: d3, status: 'pending', source: 'manual', notes: '2500 sqft corner floor plate.' },
    ];
  }
  if (templateId === 'coaching_edtech') {
    return [
      { tenant_id: tenantId, customer_name: 'Saurabh Tripathi', customer_phone: '+91 94151 88776', service: 'IIT-JEE 2-Year Batch Counseling', datetime: d1, status: 'confirmed', source: 'voice_agent', notes: 'Scored 94% in Class 10 board.' },
      { tenant_id: tenantId, customer_name: 'Ritika Sharma', customer_phone: '+91 94500 22331', service: 'NEET Repeater Batch Faculty Demo', datetime: d2, status: 'confirmed', source: 'voice_agent', notes: 'Hostel facility inquiry.' },
      { tenant_id: tenantId, customer_name: 'Devendra Yadav', customer_phone: '+91 93350 99887', service: 'Scholarship Diagnostic Exam', datetime: d3, status: 'pending', source: 'manual', notes: 'Class 9 Foundation batch.' },
    ];
  }
  if (templateId === 'restaurant_hospitality') {
    return [
      { tenant_id: tenantId, customer_name: 'Sunita Ghosh', customer_phone: '+91 98301 66778', service: 'Window Table for 4 (Dinner)', datetime: d1, status: 'confirmed', source: 'voice_agent', notes: 'Celebration dinner, complimentary dessert.' },
      { tenant_id: tenantId, customer_name: 'Harshvardhan Goenka', customer_phone: '+91 98310 12345', service: 'Private Banquet Hall Inspection (20 Guests)', datetime: d2, status: 'confirmed', source: 'voice_agent', notes: 'Silver Jubilee anniversary package.' },
      { tenant_id: tenantId, customer_name: 'Chef Rohit Sen', customer_phone: '+91 98200 33441', service: 'Corporate Luncheon Tasting', datetime: d3, status: 'pending', source: 'manual', notes: 'Fixed vegetarian menu discussion.' },
    ];
  }
  if (templateId === 'automotive') {
    return [
      { tenant_id: tenantId, customer_name: 'Vikramaditya Chauhan', customer_phone: '+91 97920 11223', service: 'Grand Vitara Hybrid Home Test Drive', datetime: d1, status: 'confirmed', source: 'voice_agent', notes: 'Interested in Alpha+ AllGrip dual tone.' },
      { tenant_id: tenantId, customer_name: 'Pradeep Saxena', customer_phone: '+91 94150 44556', service: '20,000 KM Periodic Maintenance Check-in', datetime: d2, status: 'confirmed', source: 'voice_agent', notes: 'Include synthetic engine oil upgrade.' },
      { tenant_id: tenantId, customer_name: 'Mohit Rastogi', customer_phone: '+91 93350 77889', service: 'Pre-Owned Car Exchange Valuation', datetime: d3, status: 'pending', source: 'manual', notes: 'Trading in 2018 Swift Dzire.' },
    ];
  }
  // Default: Healthcare clinic
  return [
    { tenant_id: tenantId, customer_name: 'Rahul Verma', customer_phone: '+91 99001 23456', service: 'Clear Aligners & Smile Design Consultation', datetime: d1, status: 'confirmed', source: 'voice_agent', notes: 'Quoted aligners from Rs. 90,000.' },
    { tenant_id: tenantId, customer_name: 'Anita Desai', customer_phone: '+91 90080 55512', service: 'Root Canal Treatment (RCT 2nd Sitting)', datetime: d2, status: 'confirmed', source: 'voice_agent', notes: 'Follow-up scheduling confirmed for second sitting.' },
    { tenant_id: tenantId, customer_name: 'Karthik S', customer_phone: '+91 98456 77120', service: 'Dental Implant Planning & OPG Scan', datetime: d3, status: 'pending', source: 'manual', notes: 'Inquired about Star Health cashless claim.' },
  ];
}

function getIndustryContacts(tenantId, templateId) {
  if (templateId === 'salon_spa') {
    return [
      { tenant_id: tenantId, name: 'Tanya Mehra', phone: '+91 98200 44112', email: 'tanya.mehra@gmail.com', notes: 'HOT 94% lead. Inquired about bridal packages.', last_called: new Date().toISOString() },
      { tenant_id: tenantId, name: 'Shweta Roy', phone: '+91 98111 88990', email: 'shweta.roy@yahoo.co.in', notes: 'WARM 72% lead. Wants keratin treatment.', last_called: new Date().toISOString() },
      { tenant_id: tenantId, name: 'Neha Singhania', phone: '+91 97234 11223', email: 'neha.singhania@outlook.com', notes: 'WARM 65% lead. Monthly regular visitor.', last_called: new Date().toISOString() },
    ];
  }
  if (templateId === 'real_estate') {
    return [
      { tenant_id: tenantId, name: 'Rajesh Mittal', phone: '+91 98101 22334', email: 'rajesh.mittal@mittalgroup.in', notes: 'HOT 96% lead. 3 BHK corner apartment, budget 1.8 Cr.', last_called: new Date().toISOString() },
      { tenant_id: tenantId, name: 'Col. V.K. Bakshi', phone: '+91 98990 77665', email: 'vk.bakshi@defence.gov.in', notes: 'HOT 88% lead. Looking for penthouse for retirement.', last_called: new Date().toISOString() },
      { tenant_id: tenantId, name: 'Ananya Sengupta', phone: '+91 98300 44556', email: 'ananya.s@fintechcorp.com', notes: 'WARM 70% lead. Commercial office leasing 2500 sqft.', last_called: new Date().toISOString() },
    ];
  }
  if (templateId === 'coaching_edtech') {
    return [
      { tenant_id: tenantId, name: 'Saurabh Tripathi', phone: '+91 94151 88776', email: 'saurabh.tripathi@gmail.com', notes: 'HOT 92% lead. Enquired about IIT-JEE batch.', last_called: new Date().toISOString() },
      { tenant_id: tenantId, name: 'Ritika Sharma', phone: '+91 94500 22331', email: 'ritika.neet@gmail.com', notes: 'HOT 95% lead. NEET dropper course candidate.', last_called: new Date().toISOString() },
      { tenant_id: tenantId, name: 'Devendra Yadav', phone: '+91 93350 99887', email: 'devendra.y@rediffmail.com', notes: 'WARM 64% lead. Foundation class 9 registration.', last_called: new Date().toISOString() },
    ];
  }
  if (templateId === 'restaurant_hospitality') {
    return [
      { tenant_id: tenantId, name: 'Harshvardhan Goenka', phone: '+91 98310 12345', email: 'harsh.goenka@gmail.com', notes: 'HOT 98% lead. Private banquet party 20 guests.', last_called: new Date().toISOString() },
      { tenant_id: tenantId, name: 'Sunita Ghosh', phone: '+91 98301 66778', email: 'sunita.ghosh@tcs.com', notes: 'WARM 80% lead. Family anniversary table reservation.', last_called: new Date().toISOString() },
      { tenant_id: tenantId, name: 'Chef Rohit Sen', phone: '+91 98200 33441', email: 'rohit.sen@catering.in', notes: 'HOT 90% lead. Corporate luncheon enquiry.', last_called: new Date().toISOString() },
    ];
  }
  if (templateId === 'automotive') {
    return [
      { tenant_id: tenantId, name: 'Vikramaditya Chauhan', phone: '+91 97920 11223', email: 'vikram.chauhan@infotech.in', notes: 'HOT 95% lead. Grand Vitara Hybrid test drive.', last_called: new Date().toISOString() },
      { tenant_id: tenantId, name: 'Pradeep Saxena', phone: '+91 94150 44556', email: 'p.saxena@bsnl.co.in', notes: 'WARM 75% lead. 20,000 km paid service scheduled.', last_called: new Date().toISOString() },
      { tenant_id: tenantId, name: 'Mohit Rastogi', phone: '+91 93350 77889', email: 'mohit.rastogi@gmail.com', notes: 'WARM 68% lead. Old car exchange valuation.', last_called: new Date().toISOString() },
    ];
  }
  return [
    { tenant_id: tenantId, name: 'Rahul Verma', phone: '+91 99001 23456', email: 'rahul.v@gmail.com', notes: 'HOT 94% lead. Interested in clear aligners.', last_called: new Date().toISOString() },
    { tenant_id: tenantId, name: 'Anita Desai', phone: '+91 90080 55512', email: 'anita.desai@gmail.com', notes: 'WARM 82% lead. RCT follow-up patient.', last_called: new Date().toISOString() },
    { tenant_id: tenantId, name: 'Karthik S', phone: '+91 98456 77120', email: 'karthik@outlook.com', notes: 'WARM 68% lead. Asked about EMI for implants.', last_called: new Date().toISOString() },
  ];
}

// 1-Click Industry Template Application
router.post('/me/apply-template', tenantRequired, async (req, res, next) => {
  try {
    const { template, syncIndustryData = true } = req.body || {};
    if (!template || !template.name) {
      return res.status(400).json({ error: 'Valid business template required' });
    }

    const patch = {
      name: template.name,
      business_type: template.business_type || '',
      address: template.address || '',
      hours: template.hours || '',
      agent_name: template.agent_name || 'Riya',
      voice: template.voice || 'sarvam_bulbul_v2',
      speech_pace: template.speech_pace || 1.0,
      primary_language: template.primary_language || 'English',
      secondary_language: template.secondary_language || 'Hindi',
      greeting: template.greeting || '',
      escalation_number: template.escalation_number || '',
    };

    const tenant = await db.update('tenants', req.tenant.id, patch);

    if (syncIndustryData && isLocalMockDev()) {
      const templateId = template.id || 'healthcare_clinic';
      // Sync Contacts
      const existingContacts = await db.select('contacts', { where: { tenant_id: req.tenant.id } });
      for (const c of existingContacts) await db.remove('contacts', c.id);
      const newContacts = getIndustryContacts(req.tenant.id, templateId);
      for (const c of newContacts) await db.insert('contacts', c);

      // Sync Appointments
      const existingAppts = await db.select('appointments', { where: { tenant_id: req.tenant.id } });
      for (const a of existingAppts) await db.remove('appointments', a.id);
      const newAppts = getIndustryAppointments(req.tenant.id, templateId);
      for (const a of newAppts) await db.insert('appointments', a);
    }

    res.json({ tenant });
  } catch (err) {
    next(err);
  }
});

// Phone number — provision new (step 4A) or get SIP forwarding for BYOC (step 4B)
router.post('/me/phone', tenantRequired, async (req, res, next) => {
  try {
    const t = req.tenant;
    // Gate 2: KYC approved + subscription active, OR internal_test_sandbox override
    const gate2Ok = (t.kyc_status === 'approved' && t.subscription_status === 'active') || (isLocalMockDev() && t.internal_test_sandbox);
    if (!gate2Ok) {
      return res.status(403).json({ code: 'KYC_REQUIRED', error: 'Phone number provisioning requires KYC approval and an active paid plan.' });
    }
    // BFSI check: BFSI tenants need 160-series DID
    if (t.is_bfsi && !t.bfsi_160_verified) {
      return res.status(403).json({ code: 'BFSI_160_REQUIRED', error: 'BFSI tenants must have a 160-series DID approved before going live. Contact support.' });
    }

    if (req.body?.mode === 'byoc') {
      if(!routeReady(t))return res.status(409).json({error:'Verify the carrier allocation first.'});
      const bridgeDid = t.phone_number || '';
      const info = sipForwardingInstructions(t.slug, bridgeDid);
      const byocCarrier = req.body.carrier || t.byoc_carrier || null;
      const updated = await db.update('tenants', t.id, { sip_uri: info.sipUri, byoc_carrier: byocCarrier });
      await db.insert('events', { tenant_id: t.id, type: 'byoc', message: `BYOC instructions requested (carrier: ${byocCarrier || 'any'})` });
      return res.json({ tenant: updated, forwarding: info });
    }

    const isBfsi = t.is_bfsi || false;
    const { number, provider } = await provisionNumber({ tenantId:t.id });
    if (isBfsi && isLocalMockDev()) {
      await requestBfsi160Did(t.slug).catch((e) => console.warn('[phone] BFSI 160 request warn:', e.message));
    }

    // Anti-loop: new DID must not equal escalation number
    const normalize = (s) => String(s || '').replace(/\D/g, '').replace(/^(?:91|0)(?=\d{10}$)/, '');
    const escN = normalize(t.escalation_number);
    if (escN && normalize(number) === escN) {
      return res.status(400).json({ code: 'VALIDATION_ERROR', error: 'Provisioned DID clashes with your escalation number — call loop risk. Please update your escalation number first.' });
    }

    const updated = await db.update('tenants', t.id, { phone_number: number });
    await db.insert('events', { tenant_id: t.id, type: 'phone', message: `Number provisioned via ${provider}: ${number}` });
    res.json({ tenant: updated, provider });
  } catch (err) {
    next(err);
  }
});

// Submit KYC (Gate 2 self-serve step — strict PAN + Business Proof + Digital Presence + AUP required)
const PAN_RE = /^[A-Z]{5}[0-9]{4}[A-Z]$/;
const HTTP_URL_RE = /^https?:\/\/.+/i;

router.post('/me/kyc', tenantRequired, async (req, res, next) => {
  try {
    const b = req.body || {};
    const pan = String(b.pan || '').trim().toUpperCase();
    const aadhaarRef = String(b.aadhaar_ref || '').trim();
    const proofType = String(b.business_proof_type || '').trim();
    const proofId = String(b.business_proof_id || '').trim();
    const websiteUrl = String(b.website_url || '').trim();
    const gbpUrl = String(b.gbp_url || '').trim();
    const privacyUrl = String(b.privacy_policy_url || '').trim();

    if (!PAN_RE.test(pan)) {
      return res.status(400).json({ code: 'VALIDATION_ERROR', error: 'Valid 10-character Business/Signatory PAN is required (e.g., ABCDE1234F).' });
    }
    if (/^\d{12}$/.test(aadhaarRef.replace(/[- ]/g,''))) {
      return res.status(400).json({error:'Use a provider verification reference only. Do not enter Aadhaar.'});
    }
    if (aadhaarRef && !/^[a-zA-Z][a-zA-Z0-9:_-]{2,99}$/.test(aadhaarRef)) {
      return res.status(400).json({ code: 'VALIDATION_ERROR', error: 'Use a provider reference, starting with a letter, or leave it blank.' });
    }
    if (!proofType || !proofId) {
      return res.status(400).json({ code: 'VALIDATION_ERROR', error: 'Business registration proof type and ID (Udyam / GST / Clinical / Shop & Est.) are required.' });
    }
    if (!HTTP_URL_RE.test(websiteUrl) && !HTTP_URL_RE.test(gbpUrl)) {
      return res.status(400).json({ code: 'VALIDATION_ERROR', error: 'Provide a valid live Website URL or Google Business Profile link (https://...).' });
    }
    if (!HTTP_URL_RE.test(privacyUrl)) {
      return res.status(400).json({ code: 'VALIDATION_ERROR', error: 'A public Privacy Policy URL (https://...) is required.' });
    }
    if (!b.accepted_aup) {
      return res.status(400).json({ code: 'VALIDATION_ERROR', error: 'You must accept the Inbound-Only AUP and No Clinical/Legal Advice Indemnity before submitting KYC.' });
    }
    const patch = {
      kyc_status: 'submitted', is_live:false,
      kyc_pan: '******'+pan.slice(-4),
      kyc_aadhaar_ref: aadhaarRef,
      kyc_aadhaar_otp_verified: false,
      kyc_business_proof_type: proofType,
      kyc_business_proof_id: proofId,
      kyc_website_url: websiteUrl || null,
      kyc_gbp_url: gbpUrl || null,
      kyc_privacy_policy_url: privacyUrl,
      kyc_submitted_at: new Date().toISOString(),
      is_bfsi: b.is_bfsi === true,
      accepted_aup_at: new Date().toISOString(),
      accepted_aup_ip: req.headers['x-client-ip'] || req.headers['cf-connecting-ip'] || req.ip || req.headers['x-forwarded-for'] || null,
    };
    const tenant = await db.update('tenants', req.tenant.id, patch);
    await db.insert('events', { tenant_id: tenant.id, type: 'kyc_submitted', message: 'KYC submitted for review' });
    res.json({ tenant });
  } catch (err) {
    next(err);
  }
});

// Go live / pause (step 6) — Gate 2 required
router.post('/me/live', tenantRequired, async (req, res, next) => {
  try {
    const t = req.tenant;
    const is_live = req.body?.live !== false;

    if (is_live) {
      if(!routeReady(t))return res.status(403).json({error:'Verify the carrier number, KYC and active account before going live.'});
      // Gate 2 check
      const gate2Ok = (t.kyc_status === 'approved' && t.subscription_status === 'active') || (isLocalMockDev() && t.internal_test_sandbox);
      if (!gate2Ok) {
        return res.status(403).json({ code: 'KYC_REQUIRED', error: 'Going live requires KYC approval and an active paid plan.' });
      }
      if (t.is_bfsi && !t.bfsi_160_verified) {
        return res.status(403).json({ code: 'BFSI_160_REQUIRED', error: 'BFSI tenants need a 160-series DID before going live.' });
      }
    }

    const updated = await db.update('tenants', t.id, { is_live });
    await db.insert('events', { tenant_id: t.id, type: is_live ? 'go_live' : 'paused', message: is_live ? 'Agent went live' : 'Agent paused' });
    res.json({ tenant: updated });
  } catch (err) {
    next(err);
  }
});

// Cancel subscription + auto-release VoiceLink resources
router.post('/me/cancel', tenantRequired, async (req, res, next) => {
  try {
    const t = req.tenant;
    // Release VoiceLink DID if assigned
    if (t.voicelink_did_id) {
      await releaseVoiceLinkDid(t.voicelink_did_id, { releaseMode: 2 }).catch((e) =>
        console.warn('[cancel] DID release warn:', e.message)
      );
    }
    // Release channels
    if (t.voicelink_client_id && t.voicelink_channel_count) {
      await releaseVoiceLinkChannel(t.voicelink_client_id, t.voicelink_channel_count).catch((e) =>
        console.warn('[cancel] channel release warn:', e.message)
      );
    }
    const updated = await db.update('tenants', t.id, {
      is_live: false,
      subscription_status: 'cancelled',
      voicelink_did_id: null,
      voicelink_bot_id: null,
      voicelink_channel_count: 0,
    });
    await db.insert('events', { tenant_id: t.id, type: 'cancelled', message: 'Subscription cancelled; VoiceLink resources released' });
    res.json({ tenant: updated });
  } catch (err) {
    next(err);
  }
});

export default router;
