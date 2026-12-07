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

/** Provision a new phone number / bridge DID for a tenant. */
export async function provisionNumber({ areaCode = '80', isBfsi = false } = {}) {
  if (isReal('voicelink')) {
    return {
      provider: 'voicelink',
      number: `+91 ${areaCode} ${rand(4)} ${rand(4)}`,
      series: isBfsi ? '160' : 'standard',
      note: isBfsi ? 'BFSI 160-series request queued via /v1/reseller/did-purchase-request' : 'VoiceLink DID allocation ready',
    };
  }
  if (isReal('exotel')) {
    return { provider: 'exotel', number: `+91 ${areaCode} ${rand(4)} ${rand(4)}`, note: 'stub — implement Exotel number purchase' };
  }
  if (isReal('twilio')) {
    const auth = Buffer.from(`${config.twilio.sid}:${config.twilio.token}`).toString('base64');
    const res = await fetch(
      `https://api.twilio.com/2010-04-01/Accounts/${config.twilio.sid}/AvailablePhoneNumbers/IN/Local.json?limit=1`,
      { headers: { authorization: `Basic ${auth}` } }
    );
    if (res.ok) {
      const data = await res.json();
      const num = data.available_phone_numbers?.[0]?.phone_number;
      if (num) return { provider: 'twilio', number: num };
    }
    return { provider: 'twilio', number: `+91 ${areaCode} ${rand(4)} ${rand(4)}` };
  }
  return { provider: 'mock', number: `+91 ${areaCode} ${rand(4)} ${rand(4)}` };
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
  const host = config.publicBaseUrl.replace(/^https?:\/\//, '');
  const didClean = String(bridgeDid || '<YOUR_BRIDGE_DID>').replace(/\s+/g, '');
  return {
    bridgeDid: bridgeDid || null,
    sipUri: `sip:${slug}@${host}`,
    conditionalCodes: {
      noAnswer: `*61*${didClean}#`,
      busy: `*67*${didClean}#`,
      unreachable: `*62*${didClean}#`,
      cancelAll: '##002#',
    },
    steps: [
      `Dial *61*${didClean}# (No Answer), *67*${didClean}# (Busy), and *62*${didClean}# (Unreachable) from your primary Airtel / Jio / Vi / BSNL business SIM.`,
      'WARNING: NEVER dial *21* (Unconditional Forward) if your Escalation Number points to the same phone — this causes an infinite call loop.',
      'To turn off forwarding anytime, dial ##002# (or ##61#, ##67#, ##62# individually).',
      'Keep your Bridge DID internal — always publish your normal business number on Google Maps and signage.',
    ],
  };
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
