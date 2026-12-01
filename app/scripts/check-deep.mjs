import 'dotenv/config';
import { createClient } from '@supabase/supabase-js';

console.log('--- Deep Check on Sarvam, Resend, Supabase, Groq ---\n');

// 1. Check Sarvam with valid speaker
async function testSarvamFine() {
  const key = process.env.SARVAM_API_KEY?.trim();
  try {
    const res = await fetch('https://api.sarvam.ai/text-to-speech', {
      method: 'POST',
      headers: {
        'api-subscription-key': key,
        'content-type': 'application/json'
      },
      body: JSON.stringify({
        inputs: ['नमस्ते'],
        target_language_code: 'hi-IN',
        speaker: 'anushka',
        model: 'bulbul:v2'
      })
    });
    const body = await res.text();
    if (res.ok) {
      const data = JSON.parse(body);
      console.log('✅ Sarvam AI: FULLY WORKING! Audio received, base64 length:', data.audios?.[0]?.length);
    } else {
      console.log('❌ Sarvam AI failed:', res.status, body);
    }
  } catch (e) {
    console.log('❌ Sarvam error:', e.message);
  }
}

// 2. Check Resend by creating a draft or validating with a test email dry run or sending to onboarding@resend.dev / user
async function testResendFine() {
  const key = process.env.RESEND_API_KEY?.trim();
  try {
    // Testing sending an email to delivered@resend.dev (Resend's official test sink)
    const res = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${key}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        from: 'onboarding@resend.dev',
        to: 'delivered@resend.dev',
        subject: 'Test email from Voice Agent',
        html: '<p>Test verification</p>'
      })
    });
    const body = await res.text();
    if (res.ok) {
      const data = JSON.parse(body);
      console.log('✅ Resend: FULLY WORKING! Sent test email ID:', data.id);
    } else {
      console.log('❌ Resend response:', res.status, body);
    }
  } catch (e) {
    console.log('❌ Resend error:', e.message);
  }
}

// 3. Check Supabase with supabase client
async function testSupabaseClient() {
  const url = process.env.SUPABASE_URL?.trim();
  const key = process.env.SUPABASE_KEY?.trim();
  try {
    const supabase = createClient(url, key);
    // test checking auth or ping
    const { data, error } = await supabase.from('tenants').select('count', { count: 'exact', head: true });
    if (error) {
      console.log('⚠️ Supabase anon key status:', error.message, error.code, error.details || '');
    } else {
      console.log('✅ Supabase: CONNECTED & WORKING! Table "tenants" queried successfully.');
    }

    // Also check auth session
    const { data: authData, error: authError } = await supabase.auth.getSession();
    console.log('ℹ️ Supabase Auth endpoint status:', authError ? authError.message : 'Auth OK');
  } catch (e) {
    console.log('❌ Supabase error:', e.message);
  }
}

// 4. Inspect GROQ key
function inspectGroqKey() {
  const key = process.env.GROQ_API_KEY?.trim();
  console.log('ℹ️ Current GROQ_API_KEY prefix:', key?.slice(0, 15));
  if (key?.startsWith('sb_publishable_')) {
    console.log('⚠️ ALERT: The key starts with "sb_publishable_". This is a Supabase Publishable Key, NOT a Groq API Key! Groq keys start with "gsk_".');
  }
}

await testSarvamFine();
await testResendFine();
await testSupabaseClient();
inspectGroqKey();
