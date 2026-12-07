// server/db/mockData.js
// Seeds a rich demo tenant so the dashboard looks alive on first boot.
// Only runs in mock mode when the store is empty (never pollutes a real DB).
import { db } from './store.js';
import { usingMockDb, PLANS } from '../config.js';
import { hashPassword } from '../lib/auth.js';
import { chunkText, hashEmbed } from '../lib/text.js';

const APOLLO_KB = `
Apollo Dental Clinic — Patient Information

About us: Apollo Dental Clinic is a family and cosmetic dentistry practice in Koramangala, Bengaluru. We have been serving the neighbourhood since 2012.

Address: 2nd Floor, 80 Feet Road, 5th Block, Koramangala, Bengaluru 560095. Landmark: above HDFC Bank, opposite Sony Signal.

Working hours: Monday to Saturday, 9:30 AM to 8:00 PM. Sunday, 10:00 AM to 2:00 PM (emergencies only). Closed on public holidays.

Doctors: Dr. Meera Nair (BDS, MDS — Endodontist, 15 years experience) and Dr. Arjun Rao (BDS — Cosmetic and general dentistry).

Services and prices:
- Consultation and check-up: Rs. 300 (free if you go ahead with treatment the same day)
- Scaling and polishing (teeth cleaning): Rs. 1,200
- Tooth filling: Rs. 800 to Rs. 2,500 depending on material
- Root canal treatment (RCT): Rs. 4,500 to Rs. 8,000 depending on the tooth
- Tooth extraction: Rs. 1,000 to Rs. 3,000
- Dental crown / cap: Rs. 5,000 to Rs. 12,000
- Teeth whitening: Rs. 6,000
- Braces (metal): starting Rs. 35,000. Clear aligners: starting Rs. 90,000.
- Dental implants: Rs. 25,000 to Rs. 40,000 per implant

Appointments: We recommend booking in advance. Same-day emergency slots are usually available before 11 AM. Please arrive 10 minutes early for your first visit.

Payments: We accept cash, UPI, and all major cards. EMI is available for treatments above Rs. 20,000. We are empanelled with Star Health, HDFC Ergo, and ICICI Lombard for cashless dental claims.

Emergency dental pain: If you have severe pain, swelling, or a knocked-out tooth, call us immediately and we will fit you in the same day. For a knocked-out tooth, keep it in milk and reach us within the hour.

Parking: Paid two-wheeler and car parking is available in the basement of the building.
`.trim();

function hoursAgo(h) {
  return new Date(Date.now() - h * 3600 * 1000).toISOString();
}
function daysFromNow(d, hour = 10) {
  const dt = new Date(Date.now() + d * 86400 * 1000);
  dt.setHours(hour, 0, 0, 0);
  return dt.toISOString();
}

async function seedCall(tenantId, call, turns) {
  const row = await db.insert('calls', { tenant_id: tenantId, ...call });
  if (turns) {
    for (const [role, content, tool_name] of turns) {
      await db.insert('messages', {
        tenant_id: tenantId,
        call_id: row.id,
        role,
        content,
        tool_name: tool_name || null,
        created_at: call.started_at,
      });
    }
  }
  await db.insert('usage_logs', {
    tenant_id: tenantId,
    call_id: row.id,
    minutes: +(call.duration_sec / 60).toFixed(2),
    cost_inr: +((call.duration_sec / 60) * 1.22).toFixed(2),
    billed_at: call.ended_at,
  });
  return row;
}

export async function seedIfEmpty() {
  if (!usingMockDb) return false; // never auto-seed a real database
  if (!(await db.isEmpty())) return false;

  // Platform admin (sees all tenants)
  await db.insert('users', {
    email: 'admin@voiceagent.in',
    password_hash: hashPassword('admin1234'),
    name: 'Platform Admin',
    role: 'admin',
  });

  // Demo business owner
  const owner = await db.insert('users', {
    email: 'demo@apollodental.in',
    password_hash: hashPassword('demo1234'),
    name: 'Dr. Meera Nair',
    role: 'owner',
  });

  const plan = PLANS.growth;
  const tenant = await db.insert('tenants', {
    owner_id: owner.id,
    name: 'Apollo Dental Clinic',
    slug: 'apollo-dental',
    business_type: 'Dental clinic',
    address: '80 Feet Road, Koramangala 5th Block, Bengaluru 560095',
    hours: 'Mon–Sat 9:30 AM–8:00 PM, Sun 10 AM–2 PM',
    agent_name: 'Riya',
    voice: 'aura-asteria-en',
    primary_language: 'English',
    secondary_language: 'Hindi',
    greeting: 'Thank you for calling Apollo Dental Clinic, this is Riya. How can I help you today?',
    escalation_number: '+91 98800 12345',
    phone_number: '+91 80 4718 2200',
    plan: plan.id,
    minutes_used: 214.6,
    minutes_limit: plan.minutes,
    is_live: true,
    // KYC — demo tenant pre-approved so smoke tests can call /phone + /live
    kyc_status: 'approved',
    kyc_pan: 'AABCP1234F',
    kyc_aadhaar_ref: 'digilocker:aadhaar:demo',
    kyc_aadhaar_otp_verified: true,
    kyc_business_proof_type: 'udyam',
    kyc_business_proof_id: 'UDYAM-KA-01-0012345',
    kyc_website_url: 'https://apollodental.example.in',
    kyc_gbp_url: 'https://maps.google.com/?cid=demo',
    kyc_privacy_policy_url: 'https://apollodental.example.in/privacy',
    kyc_submitted_at: new Date(Date.now() - 72 * 3600 * 1000).toISOString(),
    kyc_reviewed_at: new Date(Date.now() - 48 * 3600 * 1000).toISOString(),
    accepted_aup_at: new Date(Date.now() - 72 * 3600 * 1000).toISOString(),
    accepted_aup_ip: '127.0.0.1',
    is_bfsi: false,
    bfsi_160_verified: false,
    internal_test_sandbox: true,
    subscription_status: 'active',
    billing_cycle: 'monthly',
    overage_enabled: true,
    call_recording: 1,
    recording_retention_days: 90,
  });

  // Knowledge base
  const chunks = chunkText(APOLLO_KB, { chunkSize: 700, overlap: 120 });
  for (const content of chunks) {
    await db.insert('knowledge_chunks', {
      tenant_id: tenant.id,
      content,
      embedding: hashEmbed(content),
      source_file: 'apollo-clinic-info.txt',
    });
  }

  // Contacts (CRM)
  const c1 = await db.insert('contacts', {
    tenant_id: tenant.id, phone: '+91 99001 23456', name: 'Rahul Verma',
    email: 'rahul.v@gmail.com', notes: 'Interested in clear aligners.', last_called: hoursAgo(3),
  });
  const c2 = await db.insert('contacts', {
    tenant_id: tenant.id, phone: '+91 90080 55512', name: 'Anita Desai',
    email: '', notes: 'RCT follow-up patient.', last_called: hoursAgo(27),
  });
  await db.insert('contacts', {
    tenant_id: tenant.id, phone: '+91 98456 77120', name: 'Karthik S',
    email: 'karthik@outlook.com', notes: 'Asked about EMI for implants.', last_called: hoursAgo(50),
  });

  // Calls with transcripts
  const call1 = await seedCall(
    tenant.id,
    {
      caller_number: '+91 99001 23456', caller_name: 'Rahul Verma',
      started_at: hoursAgo(3), ended_at: hoursAgo(2.96), duration_sec: 132,
      recording_url: 'mock://recordings/apollo-dental/2026/09/call1.mp3',
      transcript: 'Caller asked about clear aligners pricing and booked a consultation.',
      summary: '• Caller asked about clear aligners and metal braces pricing.\n• Quoted aligners from ₹90,000; braces from ₹35,000.\n• Booked a consultation for tomorrow 10:00 AM with Dr. Meera.',
      sentiment: 'positive', resolved: true, escalated: false, status: 'completed',
      dpdp_consent_at: hoursAgo(3), legal_hold: false, language: 'english', missed: false,
    },
    [
      ['assistant', 'Thank you for calling Apollo Dental Clinic, this is Riya. How can I help you today?'],
      ['caller', 'Hi, I wanted to know how much clear aligners cost.'],
      ['assistant', 'Clear aligners start at ₹90,000, while metal braces start at ₹35,000. Would you like to book a consultation to check what suits you?'],
      ['caller', 'Yes, tomorrow morning if possible.'],
      ['tool', 'Booked consultation — 2026, 10:00 AM with Dr. Meera Nair', 'book_appointment'],
      ['assistant', "You're booked for tomorrow at 10 AM with Dr. Meera. I've sent the details by SMS. See you then!"],
      ['tool', 'SMS sent to +91 99001 23456', 'send_sms'],
    ]
  );

  await seedCall(
    tenant.id,
    {
      caller_number: '+91 90080 55512', caller_name: 'Anita Desai',
      started_at: hoursAgo(27), ended_at: hoursAgo(26.98), duration_sec: 74,
      recording_url: 'mock://recordings/apollo-dental/2026/09/call2.mp3',
      transcript: 'Existing patient rescheduling an RCT follow-up.',
      summary: '• Existing RCT patient wanted to reschedule.\n• Moved appointment to Friday 5 PM.\n• Confirmed by SMS.',
      sentiment: 'neutral', resolved: true, escalated: false, status: 'completed',
    },
    null
  );

  await seedCall(
    tenant.id,
    {
      caller_number: '+91 70223 41190', caller_name: null,
      started_at: hoursAgo(6), ended_at: hoursAgo(5.99), duration_sec: 48,
      recording_url: 'mock://recordings/apollo-dental/2026/09/call3.mp3',
      transcript: 'Caller had severe tooth pain and was upset about wait time.',
      summary: '• Caller reported severe pain and swelling.\n• Frustrated about availability.\n• Escalated to the clinic manager for a same-day emergency slot.',
      sentiment: 'negative', resolved: false, escalated: true, status: 'completed',
    },
    null
  );

  // Appointments
  await db.insert('appointments', {
    tenant_id: tenant.id, contact_id: c1.id, call_id: call1.id,
    datetime: daysFromNow(1, 10), service: 'Aligners consultation', status: 'confirmed',
  });
  await db.insert('appointments', {
    tenant_id: tenant.id, contact_id: c2.id, call_id: null,
    datetime: daysFromNow(2, 17), service: 'RCT follow-up', status: 'confirmed',
  });

  // Billing
  await db.insert('invoices', {
    tenant_id: tenant.id, plan: plan.id, amount_inr: plan.price_inr,
    period: 'Sep 2026', status: 'paid',
  });

  // Activity feed
  await db.insert('events', { tenant_id: tenant.id, type: 'go_live', message: 'Agent went live', created_at: hoursAgo(72) });
  await db.insert('events', { tenant_id: tenant.id, type: 'appointment', message: 'Booked: Aligners consultation (Rahul Verma)', created_at: hoursAgo(3) });
  await db.insert('events', { tenant_id: tenant.id, type: 'escalation', message: 'Call escalated: emergency tooth pain', created_at: hoursAgo(6) });

  return true;
}
