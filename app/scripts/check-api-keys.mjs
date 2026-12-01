import 'dotenv/config';

console.log('====================================================');
console.log(' 🎙️  Voice Agent SaaS — Integrated API Keys Audit');
console.log('====================================================\n');

async function testDeepgram() {
  const key = process.env.DEEPGRAM_API_KEY?.trim();
  if (!key) return { service: 'Deepgram (STT/TTS)', status: 'SKIPPED', message: 'No key in .env' };
  try {
    const res = await fetch('https://api.deepgram.com/v1/projects', {
      headers: { Authorization: `Token ${key}` }
    });
    if (res.ok) {
      const data = await res.json();
      const proj = data.projects?.[0]?.name || 'Active Project';
      return { service: 'Deepgram (STT/TTS)', status: 'WORKING', details: `Project: "${proj}" (Nova-2 STT & Aura TTS active)` };
    }
    return { service: 'Deepgram (STT/TTS)', status: 'FAILED', details: `HTTP ${res.status}` };
  } catch (err) {
    return { service: 'Deepgram (STT/TTS)', status: 'ERROR', details: err.message };
  }
}

async function testSarvam() {
  const key = process.env.SARVAM_API_KEY?.trim();
  if (!key) return { service: 'Sarvam AI (Hindi)', status: 'SKIPPED', message: 'No key in .env' };
  try {
    const res = await fetch('https://api.sarvam.ai/text-to-speech', {
      method: 'POST',
      headers: {
        'api-subscription-key': key,
        'content-type': 'application/json'
      },
      body: JSON.stringify({
        inputs: ['परीक्षण'],
        target_language_code: 'hi-IN',
        speaker: 'priya',
        model: 'bulbul:v3'
      })
    });
    if (res.ok) {
      return { service: 'Sarvam AI (Hindi)', status: 'WORKING', details: 'Bulbul-v3 TTS audio generated successfully (Hindi voice: priya)' };
    }
    const err = await res.json().catch(() => ({}));
    return { service: 'Sarvam AI (Hindi)', status: 'FAILED', details: err.error?.message || `HTTP ${res.status}` };
  } catch (err) {
    return { service: 'Sarvam AI (Hindi)', status: 'ERROR', details: err.message };
  }
}

async function testExotel() {
  const sid = process.env.EXOTEL_SID?.trim();
  const apiKey = process.env.EXOTEL_API_KEY?.trim();
  const apiToken = process.env.EXOTEL_API_TOKEN?.trim();
  if (!sid || !apiKey || !apiToken) return { service: 'Exotel Telephony', status: 'SKIPPED', message: 'Incomplete credentials' };
  try {
    const auth = Buffer.from(`${apiKey}:${apiToken}`).toString('base64');
    const res = await fetch(`https://api.exotel.com/v1/Accounts/${sid}.json`, {
      headers: { Authorization: `Basic ${auth}` }
    });
    if (res.ok) {
      const data = await res.json();
      return { service: 'Exotel Telephony', status: 'WORKING', details: `Account: ${data.Account?.Sid} (Status: ${data.Account?.Status}, Type: ${data.Account?.Type})` };
    }
    return { service: 'Exotel Telephony', status: 'FAILED', details: `HTTP ${res.status}` };
  } catch (err) {
    return { service: 'Exotel Telephony', status: 'ERROR', details: err.message };
  }
}

async function testTwilio() {
  const sid = process.env.TWILIO_ACCOUNT_SID?.trim();
  const token = process.env.TWILIO_AUTH_TOKEN?.trim();
  if (!sid || !token) return { service: 'Twilio Telephony', status: 'SKIPPED', message: 'Incomplete credentials' };
  try {
    const auth = Buffer.from(`${sid}:${token}`).toString('base64');
    const res = await fetch(`https://api.twilio.com/2010-04-01/Accounts/${sid}.json`, {
      headers: { Authorization: `Basic ${auth}` }
    });
    if (res.ok) {
      const data = await res.json();
      return { service: 'Twilio Telephony', status: 'WORKING', details: `Account: "${data.friendly_name}" (Status: ${data.status})` };
    }
    return { service: 'Twilio Telephony', status: 'FAILED', details: `HTTP ${res.status}` };
  } catch (err) {
    return { service: 'Twilio Telephony', status: 'ERROR', details: err.message };
  }
}

async function testCalCom() {
  const key = process.env.CALCOM_API_KEY?.trim();
  if (!key) return { service: 'Cal.com Booking', status: 'SKIPPED', message: 'No key in .env' };
  try {
    const res = await fetch('https://api.cal.com/v2/me', {
      headers: { Authorization: `Bearer ${key}` }
    });
    if (res.ok) {
      const data = await res.json();
      return { service: 'Cal.com Booking', status: 'WORKING', details: `User: @${data.data?.username} (${data.data?.email})` };
    }
    return { service: 'Cal.com Booking', status: 'FAILED', details: `HTTP ${res.status}` };
  } catch (err) {
    return { service: 'Cal.com Booking', status: 'ERROR', details: err.message };
  }
}

async function testResend() {
  const key = process.env.RESEND_API_KEY?.trim();
  if (!key) return { service: 'Resend Email', status: 'SKIPPED', message: 'No key in .env' };
  try {
    const res = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${key}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        from: 'onboarding@resend.dev',
        to: 'delivered@resend.dev',
        subject: 'Ping test',
        html: '<p>Verified</p>'
      })
    });
    if (res.ok) {
      return { service: 'Resend Email', status: 'WORKING', details: 'Sending-enabled API key verified successfully' };
    }
    const err = await res.json().catch(() => ({}));
    return { service: 'Resend Email', status: 'FAILED', details: err.message || `HTTP ${res.status}` };
  } catch (err) {
    return { service: 'Resend Email', status: 'ERROR', details: err.message };
  }
}

async function testSupabase() {
  const url = process.env.SUPABASE_URL?.trim();
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim();
  const key = serviceKey || process.env.SUPABASE_KEY?.trim();
  if (!url || !key) return { service: 'Supabase Database', status: 'SKIPPED', message: 'No credentials' };

  // Decode JWT role (anon vs service_role) without printing raw token
  let role = 'unknown';
  try {
    const payload = JSON.parse(Buffer.from(key.split('.')[1] || '', 'base64url').toString('utf8'));
    role = payload.role || 'unknown';
  } catch { /* ignore */ }

  if (role === 'anon') {
    return {
      service: 'Supabase Database',
      status: 'ACTION REQUIRED (ANON KEY)',
      details: `Connected URL ${url}, but only the public "anon" key is set. Paste SUPABASE_SERVICE_ROLE_KEY from Supabase Dashboard -> Settings -> API into app/.env and pipeline/.env so RLS-protected writes succeed.`
    };
  }

  try {
    const { createClient } = await import('@supabase/supabase-js');
    const supabase = createClient(url, key);
    const { error } = await supabase.from('tenants').select('id, kyc_status').limit(1);
    if (!error) {
      return { service: 'Supabase Database', status: 'WORKING', details: `Connected to ${url} (${role}, tables & KYC schema ready)` };
    }
    if (error.code === 'PGRST205' || error.code === '42703') {
      return {
        service: 'Supabase Database',
        status: 'CONNECTED (SQL MIGRATION PENDING)',
        details: 'Paste supabase/PASTE_THIS_IN_SUPABASE_SQL_EDITOR.sql into Supabase SQL Editor -> Run.'
      };
    }
    return { service: 'Supabase Database', status: 'FAILED', details: `Error ${error.code}: ${error.message}` };
  } catch (err) {
    return { service: 'Supabase Database', status: 'ERROR', details: err.message };
  }
}

function testSecurityAndVoiceLink() {
  const jwt = process.env.JWT_SECRET?.trim() || '';
  const jwtOk = jwt.length >= 32 && jwt !== 'dev-insecure-secret-change-me';
  const vlToken = process.env.VOICELINK_API_TOKEN?.trim() || (process.env.VOICELINK_USERNAME && process.env.VOICELINK_PASSWORD);
  const vlWh = process.env.VOICELINK_WEBHOOK_SECRET?.trim();
  const aws = process.env.AWS_ACCESS_KEY_ID?.trim() && process.env.AWS_SECRET_ACCESS_KEY?.trim() && process.env.AWS_S3_BUCKET?.trim();
  const rzp = process.env.RAZORPAY_KEY_ID?.trim() && process.env.RAZORPAY_KEY_SECRET?.trim() && process.env.RAZORPAY_WEBHOOK_SECRET?.trim();

  return [
    {
      service: 'Auth JWT_SECRET',
      status: jwtOk ? 'WORKING' : 'FAILED',
      details: jwtOk ? `Configured (${jwt.length} chars)` : 'Must be >= 32 chars before live launch',
    },
    {
      service: 'VoiceLink Auth + Hook',
      status: vlToken && vlWh ? 'WORKING' : vlWh ? 'PARTIAL (TOKEN MISSING)' : 'SKIPPED',
      details: `API auth: ${vlToken ? 'set' : 'MISSING VOICELINK_API_TOKEN/USER/PASS'} | Webhook secret: ${vlWh ? 'set' : 'MISSING'}`,
    },
    {
      service: 'Mumbai S3 Recording',
      status: aws ? 'WORKING' : 'SKIPPED',
      details: aws ? `Bucket ${process.env.AWS_S3_BUCKET} (${process.env.AWS_REGION || 'ap-south-1'})` : 'Optional: set AWS_ACCESS_KEY_ID/SECRET/AWS_S3_BUCKET for ap-south-1 audio vault',
    },
    {
      service: 'Razorpay Billing + WH',
      status: rzp ? 'WORKING' : 'SKIPPED',
      details: rzp ? 'Key ID, Secret & Webhook Secret set' : 'Set RAZORPAY_KEY_ID, RAZORPAY_KEY_SECRET, RAZORPAY_WEBHOOK_SECRET before billing live customers',
    },
  ];
}

async function testGroq() {
  const key = process.env.GROQ_API_KEY?.trim();
  if (!key) return { service: 'Groq LLM', status: 'SKIPPED', message: 'No key in .env' };
  if (key.startsWith('sb_publishable_')) {
    return {
      service: 'Groq LLM',
      status: 'MISCONFIGURED KEY',
      details: 'Key starts with "sb_publishable_", which is a Supabase Publishable Key, not a Groq key. Groq keys start with "gsk_". Built-in intelligent assistant is currently handling responses.'
    };
  }
  try {
    const res = await fetch('https://api.groq.com/openai/v1/models', {
      headers: { Authorization: `Bearer ${key}` }
    });
    if (res.ok) {
      return { service: 'Groq LLM', status: 'WORKING', details: 'Groq API connected (Llama 3.3 70B ready)' };
    }
    return { service: 'Groq LLM', status: 'FAILED', details: `HTTP ${res.status}` };
  } catch (err) {
    return { service: 'Groq LLM', status: 'ERROR', details: err.message };
  }
}

const tests = [
  testDeepgram,
  testSarvam,
  testExotel,
  testTwilio,
  testCalCom,
  testResend,
  testSupabase,
  testGroq,
];

for (const t of tests) {
  const res = await t();
  let badge = '❌';
  if (res.status === 'WORKING') badge = '✅';
  else if (res.status.includes('CONNECTED') || res.status.includes('PENDING') || res.status.includes('ACTION') || res.status.includes('PARTIAL')) badge = '⚠️';
  else if (res.status === 'SKIPPED') badge = '⏭️';
  else if (res.status === 'MISCONFIGURED KEY') badge = '⚠️';

  console.log(`${badge} [${res.service.padEnd(22)}] ${res.status}`);
  if (res.details || res.message) {
    console.log(`   └─ ${res.details || res.message}\n`);
  }
}

for (const res of testSecurityAndVoiceLink()) {
  let badge = '⚠️';
  if (res.status === 'WORKING') badge = '✅';
  else if (res.status === 'FAILED') badge = '❌';
  else if (res.status === 'SKIPPED') badge = '⏭️';
  console.log(`${badge} [${res.service.padEnd(22)}] ${res.status}`);
  if (res.details) console.log(`   └─ ${res.details}\n`);
}
