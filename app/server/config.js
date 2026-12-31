// server/config.js
// Central configuration + per-provider "real vs mock" detection + locked Step 179 pricing.
import 'dotenv/config';

const env = process.env;
const val = (k) => (env[k] && String(env[k]).trim()) || '';
const has = (...keys) => keys.every((k) => val(k).length > 0);

const forceMock = ['1', 'true', 'yes'].includes(val('MOCK_MODE').toLowerCase());
const forceReal = ['0', 'false', 'no'].includes(val('MOCK_MODE').toLowerCase());

// Which providers have credentials configured?
const configured = {
  supabase: has('SUPABASE_URL') && (has('SUPABASE_SERVICE_ROLE_KEY') || has('SUPABASE_KEY')),
  groq: has('GROQ_API_KEY'),
  openai: has('OPENAI_API_KEY'),
  deepgram: has('DEEPGRAM_API_KEY'),
  elevenlabs: has('ELEVENLABS_API_KEY'),
  exotel: has('EXOTEL_SID', 'EXOTEL_API_KEY', 'EXOTEL_API_TOKEN'),
  twilio: has('TWILIO_ACCOUNT_SID', 'TWILIO_AUTH_TOKEN'),
  voicelink: has('VOICELINK_API_TOKEN') || has('VOICELINK_USERNAME', 'VOICELINK_PASSWORD'),
  calcom: has('CALCOM_API_KEY'),
  msg91: has('MSG91_AUTH_KEY'),
  resend: has('RESEND_API_KEY'),
  razorpay: has('RAZORPAY_KEY_ID', 'RAZORPAY_KEY_SECRET'),
  r2: has('R2_ACCOUNT_ID', 'R2_ACCESS_KEY_ID', 'R2_SECRET_ACCESS_KEY'),
  s3: has('AWS_ACCESS_KEY_ID', 'AWS_SECRET_ACCESS_KEY', 'AWS_S3_BUCKET'),
  sarvam: has('SARVAM_API_KEY'),
  azureSpeech: has('AZURE_SPEECH_KEY', 'AZURE_SPEECH_REGION'),
  gemini: has('GEMINI_API_KEY'),
  vertex: has('VERTEX_PROJECT_ID', 'VERTEX_ACCESS_TOKEN'),
};

/** Is the real implementation active for this provider? */
export const reviewedTransfers=()=>val('PROCESSING_POLICY')==='reviewed_international' && val('TRANSFER_REVIEWED')==='true';
export const processingReady=()=>isLocalMockDev() || (
  ['PROCESSORS_REVIEWED','SUPABASE_INDIA_VERIFIED','CARRIER_RECORDING_OFF'].every(k=>val(k)==='true') &&
  has('SUPABASE_URL','SUPABASE_SERVICE_ROLE_KEY') && !forceMock &&
  (reviewedTransfers() || ((!val('PROCESSING_POLICY')||val('PROCESSING_POLICY')==='india_only') && val('RUNTIME_COUNTRY')==='IN' && !val('RENDER')))
);
export function isReal(name) {
  if (['calcom','resend','msg91','r2'].includes(name)) return false;
  if (['groq','openai','deepgram','elevenlabs','gemini','twilio'].includes(name)&&!reviewedTransfers()) return false;
  if (name==='azureSpeech' && !['centralindia','southindia','westindia'].includes(val('AZURE_SPEECH_REGION')))return false;
  if (name==='vertex' && !['asia-south1','asia-south2'].includes(val('VERTEX_LOCATION')))return false;
  if (forceMock) return false;
  if (forceReal && name in configured) return configured[name]; // still needs creds
  return !!configured[name];
}

/** True if we have NO real database (in-memory store in use). */
export const usingMockDb = !isReal('supabase');

/** True ONLY in explicit local mock dev mode (never production). */
export const isLocalMockDev = () => val('NODE_ENV') !== 'production' && forceMock;

// Tax configuration (unregistered MSME until GSTIN is verified)
export const TAX_CONFIG = {
  gstRegistered: false, // Flip true + show "+ 18% GST" only after GSTIN is verified
  gstRate: 0.18,
  voicelinkCashMultiplier: 1.2154, // ₹5,000 + 3% PG + 18% GST = ₹6,077 (drops to 1.03 post-GST ITC)
  aiGstMultiplier: 1.18, // Indian APIs (Sarvam/Azure India/AWS India) charge +18% GST
  razorpayFeeRate: 0.0236, // 2% + 18% GST on incoming customer capture
};

// Locked Plans (28 Nov 2026 / Step 179 — Strictly Inbound AI Reception)
export const PLANS = {
  starter: {
    id: 'starter',
    name: 'Starter',
    price_inr: 2999,
    annual_monthly_inr: 2699,
    minutes: 300,
    numbers: 1, // 1 Bridge DID included (BYOC call-forwarding default; extra DID +₹499/mo)
    channels: 1,
    overage_inr_per_min: 8,
    features: [
      '300 inbound AI minutes/mo (₹8/min overage)',
      '1 concurrent voice channel + 1 Bridge DID (BYOC ready)',
      'Inbound AI reception and optional internal calendar',
      'Transcript review with audio archiving disabled',
      'Mon–Fri 9 AM–7 PM IST support (24h off-day response)',
    ],
  },
  growth: {
    id: 'growth',
    name: 'Growth',
    price_inr: 4999,
    annual_monthly_inr: 4499,
    minutes: 800,
    numbers: 1, // 1 Dedicated Bridge DID included (2nd+ DID at +₹499/mo)
    channels: 2,
    overage_inr_per_min: 8,
    popular: true,
    features: [
      '800 inbound AI minutes/mo (₹8/min overage)',
      '2 concurrent voice channels + 1 Dedicated DID (BYOC ready)',
      'Optional contact export and opt-in WhatsApp updates',
      'Transcript review with audio archiving disabled',
      'Mon–Fri 9 AM–7 PM IST support (24h off-day response)',
    ],
  },
  agency: {
    id: 'agency',
    name: 'Agency',
    price_inr: 12999,
    annual_monthly_inr: 11699,
    minutes: 2000, // Hard cap to preserve >=40% Blended / >=51% Hybrid India margin
    unlimited: false,
    numbers: 2, // 2 Dedicated DIDs included (extra DIDs +₹499/mo)
    channels: 4,
    overage_inr_per_min: 8,
    features: [
      '2,000 inbound AI minutes/mo (₹8/min overage)',
      '4 concurrent voice channels + 2 Dedicated DIDs',
      'Partner branding and workspace usage overview',
      'Transcript review with audio archiving disabled',
      'Mon–Fri 9 AM–7 PM IST priority onboarding (24h off-day response)',
    ],
  },
};

export const ADDONS = {
  extra_did_inr_per_mo: 499, // Costs ₹299/mo raw (₹363.40 cash UNREG); min_tenure=1mo, auto_renew=1, non-refundable
  extra_channel_inr_per_mo: 299, // Costs ₹99/mo raw (₹120.32 cash UNREG)
  annual_discount_pct: 10,
};

export const OVERAGE_INR_PER_MIN = 8;

// Ex-GST India-resident per-minute unit costs (Blended 50/50 TTS operating baseline).
// Admin margin tracker applies TAX_CONFIG multipliers + fixed ₹99/ch + ₹299/DID.
export const COST_PER_MIN_INR = {
  telephony: 0.28, // VoiceLink ₹0.25/min @ 60s pulse rounding (1.12x)
  stt: 0.50, // Sarvam Saaras v2 (₹30/hr India)
  llm: 0.11, // Sarvam 105B / Vertex Gemini Flash-Lite (asia-south1 Mumbai)
  tts_hybrid: 1.06, // Azure AI Speech Neural (centralindia Pune) primary EN/HI
  tts_sarvam: 2.25, // Sarvam Bulbul v2 (₹3/1k chars) regional/Hinglish
  tts: 1.66, // 50/50 Blended India TTS baseline (avg of 1.06 and 2.25; ex-GST)
  misc: 0.08, // VPS ap-south-1 + DB (₹0.05) + S3 Mumbai lifecycle recording (₹0.03; ₹0.00 in Privacy Mode)
  channel_fixed_inr: 99,
  did_fixed_inr: 299,
};

const rawJwtSecret = val('JWT_SECRET');
const isProdEnv = val('NODE_ENV') === 'production';

export function assertSecureConfig() {
  if ((isProdEnv || isReal('supabase')) && !processingReady()) {
    throw new Error('Processing policy not verified. See README before accepting customer data.');
  }
  const requiresStrongSecret = isProdEnv || isReal('supabase');
  if (
    requiresStrongSecret &&
    (!rawJwtSecret || rawJwtSecret === 'dev-insecure-secret-change-me' || rawJwtSecret.length < 32)
  ) {
    throw new Error(
      '[FATAL] JWT_SECRET must be set to a cryptographically strong string (>= 32 chars) when NODE_ENV=production or Supabase is enabled.'
    );
  }
}

assertSecureConfig();

export const config = {
  port: Number(val('PORT')) || 8080,
  jwtSecret: rawJwtSecret || 'dev-insecure-secret-change-me',
  publicBaseUrl: val('PUBLIC_BASE_URL') || `http://localhost:${Number(val('PORT')) || 8080}`,
  pipelinePublicUrl: val('PIPELINE_PUBLIC_URL') || 'http://localhost:8001',
  allowedOrigins: val('ALLOWED_ORIGINS')
    ? val('ALLOWED_ORIGINS').split(',').map((s) => s.trim()).filter(Boolean)
    : ['http://localhost:5173', 'http://localhost:8080'],
  isProd: isProdEnv,
  forceMock,
  internalApiSecret: val('INTERNAL_API_SECRET'),
  turnstileSecret: val('TURNSTILE_SECRET_KEY'),
  adminAlertEmail: val('ADMIN_ALERT_EMAIL') || 'kishna@kishnaxai.in',
  adminAlertPhone: val('ADMIN_ALERT_PHONE') || '',

  supabase: { url: val('SUPABASE_URL'), key: val('SUPABASE_SERVICE_ROLE_KEY') || val('SUPABASE_KEY') },
  groq: { key: val('GROQ_API_KEY'), model: val('GROQ_MODEL') || 'openai/gpt-oss-20b' },
  openai: {
    key: val('OPENAI_API_KEY'),
    model: val('OPENAI_MODEL') || 'gpt-4o-mini',
    embeddingModel: val('EMBEDDING_MODEL') || 'text-embedding-3-small',
  },
  deepgram: {
    key: val('DEEPGRAM_API_KEY'),
    sttModel: val('DEEPGRAM_STT_MODEL') || 'nova-2',
    ttsModel: val('DEEPGRAM_TTS_MODEL') || 'aura-asteria-en',
  },
  elevenlabs: { key: val('ELEVENLABS_API_KEY') },
  exotel: { sid: val('EXOTEL_SID'), key: val('EXOTEL_API_KEY'), token: val('EXOTEL_API_TOKEN') },
  twilio: { sid: val('TWILIO_ACCOUNT_SID'), token: val('TWILIO_AUTH_TOKEN') },
  voicelink: {
    baseUrl: val('VOICELINK_BASE_URL') || 'https://app.voicelink.co.in/api',
    token: val('VOICELINK_API_TOKEN'),
    username: val('VOICELINK_USERNAME'),
    password: val('VOICELINK_PASSWORD'),
    webhookSecret: val('VOICELINK_WEBHOOK_SECRET'),
  },
  calcom: { key: val('CALCOM_API_KEY') },
  msg91: {
    key: val('MSG91_AUTH_KEY'),
    sender: val('MSG91_SENDER_ID') || 'VOICEA',
    whatsappIntegratedNumber: val('MSG91_WHATSAPP_NUMBER'),
    whatsappTemplate: val('MSG91_WHATSAPP_TEMPLATE') || 'appointment_confirmation',
  },
  resend: { key: val('RESEND_API_KEY'), from: val('RESEND_FROM') || 'KishnaxAI <onboarding@resend.dev>' },
  razorpay: {
    keyId: val('RAZORPAY_KEY_ID'),
    keySecret: val('RAZORPAY_KEY_SECRET'),
    webhookSecret: val('RAZORPAY_WEBHOOK_SECRET'),
  },
  r2: {
    accountId: val('R2_ACCOUNT_ID'),
    accessKeyId: val('R2_ACCESS_KEY_ID'),
    secretAccessKey: val('R2_SECRET_ACCESS_KEY'),
    bucket: val('R2_BUCKET') || 'voice-recordings',
  },
  s3: {
    region: val('AWS_REGION') || 'ap-south-1',
    accessKeyId: val('AWS_ACCESS_KEY_ID'),
    secretAccessKey: val('AWS_SECRET_ACCESS_KEY'),
    bucket: val('AWS_S3_BUCKET') || 'kishnaxai-recordings-mumbai',
  },
  sarvam: {
    key: val('SARVAM_API_KEY'),
    sttModel: val('SARVAM_STT_MODEL') || 'saaras:v3',
    llmModel: val('SARVAM_LLM_MODEL') || 'sarvam-105b',
    ttsVoice: val('SARVAM_TTS_VOICE') || 'priya',
    ttsModel: val('SARVAM_TTS_MODEL') || 'bulbul:v3',
  },
  azureSpeech: {
    key: val('AZURE_SPEECH_KEY'),
    region: val('AZURE_SPEECH_REGION') || 'centralindia',
    voice: val('AZURE_SPEECH_VOICE') || 'en-IN-NeerjaNeural',
  },
  gemini: {
    key: val('GEMINI_API_KEY'),
    model: val('GEMINI_MODEL') || 'gemini-2.5-flash-lite',
  },
  vertex: {
    projectId: val('VERTEX_PROJECT_ID'),
    location: val('VERTEX_LOCATION') || 'asia-south1',
    accessToken: val('VERTEX_ACCESS_TOKEN'),
    model: val('VERTEX_MODEL') || 'gemini-2.5-flash-lite',
  },
};

/** Human-readable summary of which providers are live vs mocked (for startup log + /api/health). */
export function modeSummary() {
  const names = Object.keys(configured);
  const real = names.filter((n) => isReal(n));
  const mock = names.filter((n) => !isReal(n));
  return {
    mockMode: usingMockDb && real.length === 0,
    forceMock,
    real,
    mock,
    database: isReal('supabase') ? 'supabase' : 'in-memory',
  };
}
