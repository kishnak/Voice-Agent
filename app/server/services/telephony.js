// server/services/telephony.js
// Phone layer (VoiceLink primary + Exotel/Twilio fallback), fail-closed webhook auth,
// and BYOC Conditional Call Forwarding manuals.
import crypto from 'node:crypto';
import { config, isReal, isLocalMockDev } from '../config.js';

function safeStrEqual(a, b) {
  if (!a || !b) return false;
  const ba = Buffer.from(String(a), 'utf8');
  const bb = Buffer.from(String(b), 'utf8');
  return ba.length === bb.length && crypto.timingSafeEqual(ba, bb);
}

// Map a carrier-assigned DID. Generating an example number is confined to local tests.
const numberKey = s => String(s||'').replace(/[\s()+-]/g,'').replace(/^(?:91|0)(?=\d{10}$)/,'');
export function carrierNumber(id, routes=JSON.parse(process.env.VERIFIED_DIDS_JSON||'{}')){
  const key=numberKey(routes?.[id]);
  if(!/^[1-9]\d{9}$/.test(key) || Object.values(routes).filter(n=>numberKey(n)===key).length!==1)return null;
  return '+91'+key;
}
export function routeReady(t){
  if(isLocalMockDev())return true;
  const did=carrierNumber(t.id);
  return Boolean(did && t.kyc_status==='approved' && t.subscription_status==='active' &&
    (!t.is_bfsi||t.bfsi_160_verified) && numberKey(t.phone_number)===numberKey(did) &&
    ![t.escalation_number,t.public_business_number].some(s=>numberKey(s)===numberKey(did)));
}
export async function provisionNumber({tenantId, areaCode='80'}={}){
  if(isLocalMockDev())return {provider:'mock',number:'+91 '+areaCode+' '+rand(4)+' '+rand(4)};
  const number=carrierNumber(tenantId);
  if(!number)throw Object.assign(Error('A unique, verified carrier allocation is required.'),{status:409});
  return {provider:'verified carrier',number};
}

/**
 * Verify VoiceLink static-header webhook auth (`Authorization: Bearer <VOICELINK_WEBHOOK_SECRET>`).
 * Fail-closed unless explicit local mock dev mode.
 */
export function verifyVoiceLinkWebhook(authHeader) {
  const secret = config.voicelink.webhookSecret;
  if (!secret) {
    return isLocalMockDev();
  }
  const token = String(authHeader || '').startsWith('Bearer ') ? String(authHeader).slice(7).trim() : '';
  if (!token) return false;
  return safeStrEqual(token, secret);
}

/**
 * Verify an inbound webhook signature (fail-closed outside explicit local mock dev mode).
 */
export function verifyWebhook({ provider, signature, authHeader, url, params, body }) {
  if (provider === 'voicelink') {
    return verifyVoiceLinkWebhook(authHeader);
  }
  if (provider === 'twilio' && isReal('twilio')) {
    if (!signature || !config.twilio.token) return false;
    const data = url + Object.keys(params || {}).sort().map((k) => k + params[k]).join('');
    const expected = crypto.createHmac('sha1', config.twilio.token).update(Buffer.from(data, 'utf-8')).digest('base64');
    return safeStrEqual(expected, signature);
  }
  if (provider === 'exotel' && isReal('exotel')) {
    if (!signature || !config.exotel.token) return false;
    const expected = crypto.createHmac('sha256', config.exotel.token).update(body || '').digest('base64');
    return safeStrEqual(expected, signature);
  }
  if (isLocalMockDev()) {
    return true;
  }
  return false;
}

/** BYOC: Conditional Call Forwarding instructions for Indian GSM carriers. */
export function sipForwardingInstructions(slug, bridgeDid = '') {
  return {bridgeDid:bridgeDid||null,sipUri:null,steps:[
     'Use your carrier’s official forwarding controls for busy, unreachable and unanswered calls.',
     'Confirm the destination with your carrier. Keep a separate staff line that never forwards back.',
     'Run a supervised test and confirm how to turn off the route with your carrier.'
  ]};
}

const rand = (n) => String(Math.floor(Math.random() * 10 ** n)).padStart(n, '0');

let cachedVlToken = '';
let cachedVlExpiry = 0;

async function getVoiceLinkToken() {
  if (config.voicelink.token) return config.voicelink.token;
  if (cachedVlToken && Date.now() < cachedVlExpiry) return cachedVlToken;
  if (!config.voicelink.username || !config.voicelink.password) return '';
  const res = await fetch(`${config.voicelink.baseUrl}/v1/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ username: config.voicelink.username, password: config.voicelink.password }),
  });
  if (!res.ok) throw new Error(`VoiceLink login failed: HTTP ${res.status}`);
  const data = await res.json();
  cachedVlToken = data.token || data.access_token || data?.data?.token || '';
  cachedVlExpiry = Date.now() + 25 * 60 * 1000;
  return cachedVlToken;
}

async function voiceLinkHeaders(json = true) {
  const token = await getVoiceLinkToken();
  return {
    ...(json ? { 'Content-Type': 'application/json' } : {}),
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
  };
}

/** Release a VoiceLink DID assigned to a tenant (on churn/cancel). */
export async function releaseVoiceLinkDid(didId, { releaseMode = 2 } = {}) {
  if (!isReal('voicelink') || isLocalMockDev()) {
    console.log(`[telephony] mock: release DID ${didId} mode=${releaseMode}`);
    return { success: true, mock: true };
  }
  const res = await fetch(`${config.voicelink.baseUrl}/v1/reseller/did/release`, {
    method: 'POST',
    headers: await voiceLinkHeaders(true),
    body: JSON.stringify({ did_id: didId, release_mode: releaseMode }),
  });
  if (!res.ok) {
    const err = await res.text();
    throw new Error(`VoiceLink DID release failed: ${err}`);
  }
  return res.json();
}

/** Release VoiceLink channel capacity for a tenant (on churn/cancel). */
export async function releaseVoiceLinkChannel(clientId, channelCount) {
  if (!isReal('voicelink') || isLocalMockDev()) {
    console.log(`[telephony] mock: release ${channelCount} channels for client ${clientId}`);
    return { success: true, mock: true };
  }
  const res = await fetch(`${config.voicelink.baseUrl}/v1/reseller/channel/release`, {
    method: 'POST',
    headers: await voiceLinkHeaders(true),
    body: JSON.stringify({ client_id: clientId, channel_count: channelCount }),
  });
  if (!res.ok) {
    const err = await res.text();
    throw new Error(`VoiceLink channel release failed: ${err}`);
  }
  return res.json();
}

/** Request a BFSI 160-series DID (queued, manual approval by VoiceLink). */
export async function requestBfsi160Did(tenantSlug) {
  if (!isReal('voicelink') || isLocalMockDev()) {
    console.log(`[telephony] mock: BFSI 160 DID request for ${tenantSlug}`);
    return { success: true, mock: true, queued: true };
  }
  const res = await fetch(`${config.voicelink.baseUrl}/v1/reseller/did-purchase-request`, {
    method: 'POST',
    headers: await voiceLinkHeaders(true),
    body: JSON.stringify({ series: '160', label: tenantSlug, purpose: 'bfsi_inbound' }),
  });
  if (!res.ok) {
    const err = await res.text();
    throw new Error(`BFSI 160 DID request failed: ${err}`);
  }
  return res.json();
}

/** Get reseller profile (wallet balance, usage). */
export async function getResellerProfile() {
  if (!isReal('voicelink') || isLocalMockDev()) {
    return { mock: true, wallet_balance_inr: 9999, active_dids: 1, active_channels: 2 };
  }
  const res = await fetch(`${config.voicelink.baseUrl}/v1/reseller/profile`, {
    headers: await voiceLinkHeaders(false),
  });
  if (!res.ok) throw new Error(`VoiceLink profile fetch failed: ${await res.text()}`);
  return res.json();
}

/** List active WebSocket management entries (bot health check). */
export async function listWebsocketManagement() {
  if (!isReal('voicelink') || isLocalMockDev()) {
    return { mock: true, bots: [] };
  }
  const res = await fetch(`${config.voicelink.baseUrl}/v1/websocket-management/list`, {
    headers: await voiceLinkHeaders(false),
  });
  if (!res.ok) throw new Error(`VoiceLink ws-mgmt list failed: ${await res.text()}`);
  return res.json();
}
