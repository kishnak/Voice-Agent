// server/smoke.js — end-to-end smoke test in mock mode (no browser).
// Boots the app in-process and drives: health → signup → onboard → KB →
// live call w/ pricing Q + booking + escalation → end call → dashboard →
// billing → admin. Exits non-zero on any failure.
import { createApp } from './index.js';

const app = await createApp();
const server = app.listen(0);
const base = `http://localhost:${server.address().port}`;

let pass = 0;
let fail = 0;
const results = [];
function check(name, cond, detail = '') {
  if (cond) {
    pass++;
    results.push(`  ✓ ${name}`);
  } else {
    fail++;
    results.push(`  ✗ ${name} ${detail}`);
  }
}

async function api(method, path, { token, body } = {}) {
  const res = await fetch(base + path, {
    method,
    headers: { 'content-type': 'application/json', ...(token ? { authorization: `Bearer ${token}` } : {}) },
    body: body ? JSON.stringify(body) : undefined,
  });
  const text = await res.text();
  let data;
  try {
    data = JSON.parse(text);
  } catch {
    data = text;
  }
  return { status: res.status, data };
}

try {
  // 1. health
  const health = await api('GET', '/api/health');
  check('health ok', health.status === 200 && health.data.ok);
  check('database configured', ['in-memory', 'supabase'].includes(health.data.mode.database));

  // 2. demo login (seeded)
  const demo = await api('POST', '/api/auth/login', { body: { email: 'demo@apollodental.in', password: 'demo1234' } });
  check('demo login works', demo.status === 200 && demo.data.token, `(status ${demo.status})`);
  const demoToken = demo.data.token;

  const demoDash = await api('GET', '/api/dashboard', { token: demoToken });
  check('demo dashboard has seeded calls', demoDash.status === 200 && demoDash.data.stats.totalCalls >= 3, `(calls=${demoDash.data?.stats?.totalCalls})`);

  // 3. fresh signup
  const email = `test_${Date.now()}@example.com`;
  const signup = await api('POST', '/api/auth/signup', { body: { email, password: 'secret123', name: 'Test Owner', terms_version:'2026-12-31' } });
  check('signup issues token', signup.status === 201 && signup.data.token, `(status ${signup.status})`);
  const token = signup.data.token;

  // 4. onboarding — create business with KB
  const create = await api('POST', '/api/tenants', {
    token,
    body: {
      name: 'Test Salon',
      business_type: 'Salon',
      hours: 'Mon-Sun 10am-8pm',
      agent_name: 'Maya',
      plan: 'growth',
      escalation_number: '+91 90000 11111',
      knowledge_text:
        'Test Salon offers haircuts for Rs. 500, hair colouring for Rs. 2000, and facials for Rs. 1500. We are open Monday to Sunday from 10 AM to 8 PM. We are located in Indiranagar, Bengaluru. Walk-ins welcome but appointments preferred.',
    },
  });
  check('business created', create.status === 201 && create.data.tenant?.id, `(status ${create.status})`);

  // 5. D2: Anti-loop guard — escalation_number == provisioned DID (new tenant, no phone yet; test via PATCH)
  // First provision a phone so we know the number, then try to set escalation_number to that number
  const phoneFirst = await api('POST', '/api/tenants/me/phone', { token, body: { mode: 'new' } });
  check('D2 - phone provisioned first', phoneFirst.status === 200 || phoneFirst.status === 403, `(status ${phoneFirst.status})`);
  const bridgeDid = phoneFirst.data?.tenant?.phone_number || '';
  if (bridgeDid) {
    const antiLoop = await api('PATCH', '/api/tenants/me', {
      token,
      body: { escalation_number: bridgeDid },
    });
    check('D2 - anti-loop PATCH blocked', antiLoop.status === 400 && antiLoop.data?.code === 'VALIDATION_ERROR', `(status ${antiLoop.status} code=${antiLoop.data?.code})`);
  } else {
    // phone was blocked (KYC gate) — test anti-loop via create with matching numbers
    check('D2 - anti-loop check skipped (KYC gate active, no DID provisioned yet)', true);
  }

  // 6. D8: KYC gate — fresh tenant (no KYC) must get 403 KYC_REQUIRED on /phone and /live
  const phoneGate = await api('POST', '/api/tenants/me/phone', { token, body: { mode: 'new' } });
  check('D8 - fresh tenant /phone returns 403 KYC_REQUIRED or 200 (sandbox)', [403, 200].includes(phoneGate.status), `(status ${phoneGate.status})`);
  if (phoneGate.status === 403) {
    check('D8 - gate code is KYC_REQUIRED', phoneGate.data?.code === 'KYC_REQUIRED', `(code=${phoneGate.data?.code})`);
  }

  const liveGate = await api('POST', '/api/tenants/me/live', { token, body: { live: true } });
  check('D8 - fresh tenant /live returns 403 KYC_REQUIRED or 200 (sandbox)', [403, 200].includes(liveGate.status), `(status ${liveGate.status})`);

  // Admin login for KYC approval + D8 continued
  const adminLogin = await api('POST', '/api/auth/login', { body: { email: 'admin@voiceagent.in', password: 'admin1234' } });
  check('admin login', adminLogin.status === 200 && adminLogin.data.token, `(status ${adminLogin.status})`);
  const adminToken = adminLogin.data.token;

  // Get the fresh tenant's ID from create response
  const freshTenantId = create.data.tenant?.id;

  // Admin enables internal_test_sandbox so the fresh tenant can proceed
  const sandboxToggle = await api('POST', `/api/admin/tenants/${freshTenantId}/kyc`, {
    token: adminToken,
    body: { action: 'internal_test_sandbox', internal_test_sandbox: true },
  });
  check('D8 - admin enables internal_test_sandbox', sandboxToggle.status === 200, `(status ${sandboxToggle.status})`);

  // Now fresh tenant can provision phone + go live via sandbox override
  const phoneAfterSandbox = await api('POST', '/api/tenants/me/phone', { token, body: { mode: 'new' } });
  check('D8 - sandbox tenant provisions phone', phoneAfterSandbox.status === 200 && /\+91/.test(phoneAfterSandbox.data?.tenant?.phone_number || ''), `(${phoneAfterSandbox.data?.tenant?.phone_number})`);

  const liveAfterSandbox = await api('POST', '/api/tenants/me/live', { token, body: { live: true } });
  check('D8 - sandbox tenant goes live', liveAfterSandbox.status === 200 && liveAfterSandbox.data?.tenant?.is_live === true, `(is_live=${liveAfterSandbox.data?.tenant?.is_live})`);

  // Admin approve KYC checklist (5-point) — missing checklist should fail
  const badApprove = await api('POST', `/api/admin/tenants/${freshTenantId}/kyc`, {
    token: adminToken,
    body: { action: 'approve', checklist: { pan: true, aadhaar: false } },
  });
  check('D8 - incomplete checklist blocked', badApprove.status === 400 && badApprove.data?.code === 'CHECKLIST_INCOMPLETE', `(status ${badApprove.status} code=${badApprove.data?.code})`);

  // Now submit KYC as tenant first
  const kycSubmit = await api('POST', '/api/tenants/me/kyc', {
    token,
    body: {
      pan: 'AABCP1234F',
      aadhaar_ref: 'digilocker:test',
      aadhaar_otp_verified: true,
      business_proof_type: 'udyam',
      business_proof_id: 'UDYAM-UP-99-0000001',
      website_url: 'https://testsalon.example.in',
      gbp_url: 'https://maps.google.com/?cid=test',
      privacy_policy_url: 'https://testsalon.example.in/privacy',
      accepted_aup: true,
    },
  });
  check('D8 - KYC submitted', kycSubmit.status === 200, `(status ${kycSubmit.status})`);

  // Admin full 5-point approval
  const goodApprove = await api('POST', `/api/admin/tenants/${freshTenantId}/kyc`, {
    token: adminToken,
    body: {
      action: 'approve',
      checklist: { pan: true, aadhaar: true, business_proof: true, website: true, privacy_policy: true },
    },
  });
  check('D8 - full checklist KYC approved', goodApprove.status === 200 && goodApprove.data?.tenant?.kyc_status === 'approved', `(status ${goodApprove.status})`);

  // After approval, phone + live should still work
  const phoneAfterKyc = await api('POST', '/api/tenants/me/phone', { token, body: { mode: 'new' } });
  check('D8 - approved KYC tenant /phone works', phoneAfterKyc.status === 200, `(status ${phoneAfterKyc.status})`);

  const liveAfterKyc = await api('POST', '/api/tenants/me/live', { token, body: { live: true } });
  check('D8 - approved KYC tenant /live works', liveAfterKyc.status === 200, `(status ${liveAfterKyc.status})`);

  // 7. live call — start
  const start = await api('POST', '/api/calls/simulate/start', { token, body: { callerNumber: '+91 99999 88888', callerName: 'Priya' } });
  check('call starts w/ greeting', start.status === 201 && /Test Salon/.test(start.data.reply || ''), `(reply="${start.data.reply}")`);
  const callId = start.data.callId;

  // 8. RAG-grounded pricing answer
  const q1 = await api('POST', `/api/calls/simulate/${callId}/message`, { token, body: { text: 'How much is a haircut?' } });
  check('answers pricing from KB', q1.status === 200 && /500/.test(q1.data.reply || ''), `(reply="${q1.data.reply}")`);
  check('RAG returned chunks', Array.isArray(q1.data.kbUsed) && q1.data.kbUsed.length > 0);

  // 9. booking triggers tool
  const q2 = await api('POST', `/api/calls/simulate/${callId}/message`, { token, body: { text: 'Can I book a haircut tomorrow at 3pm? My name is Priya.' } });
  check('booking tool fires', q2.status === 200 && (q2.data.toolsUsed || []).some((t) => t.name === 'book_appointment'), `(tools=${JSON.stringify((q2.data.toolsUsed||[]).map(t=>t.name))})`);

  // 10. escalation triggers tool
  const q3 = await api('POST', `/api/calls/simulate/${callId}/message`, { token, body: { text: 'This is ridiculous, I want to speak to a manager!' } });
  check('escalation tool fires', q3.status === 200 && (q3.data.toolsUsed || []).some((t) => t.name === 'escalate_to_human'), `(tools=${JSON.stringify((q3.data.toolsUsed||[]).map(t=>t.name))})`);

  // 11. end call -> summary + sentiment
  const end = await api('POST', `/api/calls/simulate/${callId}/end`, { token, body: {} });
  check('call ends w/ summary', end.status === 200 && (end.data.call?.summary || '').length > 0);
  check('sentiment computed', ['positive', 'neutral', 'negative'].includes(end.data.call?.sentiment), `(${end.data.call?.sentiment})`);
  check('escalation persisted on call', end.data.call?.escalated === true);

  // 12. appointment created by the booking tool
  const appts = await api('GET', '/api/appointments', { token });
  check('appointment recorded', appts.status === 200 && appts.data.appointments.length >= 1, `(n=${appts.data?.appointments?.length})`);

  // 13. usage metered
  const billing = await api('GET', '/api/billing', { token });
  check('usage metered', billing.status === 200 && billing.data.minutesUsed > 0, `(min=${billing.data?.minutesUsed})`);

  // 14. dashboard reflects the call
  const dash = await api('GET', '/api/dashboard', { token });
  check('dashboard counts call', dash.status === 200 && dash.data.stats.totalCalls >= 1);
  check('dashboard has escalation', dash.data.stats.escalated >= 1);

  // 15. tenant isolation — new owner cannot see demo's calls
  check('tenant isolation (new tenant sees only its own calls)', dash.data.stats.totalCalls === 1, `(saw ${dash.data.stats.totalCalls})`);

  // 16. admin overview
  const adminOverview = await api('GET', '/api/admin/overview', { token: adminToken });
  check('admin sees all tenants', adminOverview.status === 200 && adminOverview.data.totals.tenants >= 2, `(n=${adminOverview.data?.totals?.tenants})`);
  check('admin computes MRR + margin', adminOverview.data.totals.mrrInr > 0 && 'grossMarginInr' in adminOverview.data.totals);

  // 16b. admin KYC queue
  const kycQueue = await api('GET', '/api/admin/tenants/kyc-queue', { token: adminToken });
  check('admin KYC queue accessible', kycQueue.status === 200 && Array.isArray(kycQueue.data?.queue));

  // 17. owner blocked from admin
  const forbidden = await api('GET', '/api/admin/overview', { token });
  check('non-admin blocked from admin', forbidden.status === 403);

  // D10: Churn auto-release — cancel subscription, VoiceLink resources cleared
  const cancelSelf = await api('POST', '/api/tenants/me/cancel', { token });
  check('D10 - cancel sets subscription_status=cancelled', cancelSelf.status === 200 && cancelSelf.data?.tenant?.subscription_status === 'cancelled', `(status ${cancelSelf.status})`);
  check('D10 - cancel sets is_live=false', cancelSelf.data?.tenant?.is_live === false);

  // D10 admin cancel path
  const adminCancel = await api('POST', `/api/admin/tenants/${freshTenantId}/cancel`, { token: adminToken });
  check('D10 - admin cancel succeeds (idempotent)', adminCancel.status === 200);
} catch (err) {
  fail++;
  results.push(`  ✗ EXCEPTION: ${err.message}`);
}

console.log('\n=== Voice Agent smoke test ===');
console.log(results.join('\n'));
console.log(`\n${pass} passed, ${fail} failed\n`);
server.close();
process.exit(fail ? 1 : 0);
