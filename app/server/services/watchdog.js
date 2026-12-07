// server/services/watchdog.js
// Monitors VoiceLink reseller wallet (< ₹1,500 critical threshold),
// WebSocket bot availability, and recent failed/escalated carrier calls.
import { config, isLocalMockDev, isReal } from '../config.js';
import { db } from '../db/store.js';
import { getResellerProfile, listWebsocketManagement } from './telephony.js';
import { sendEmail } from './integrations/resend.js';
import { sendWhatsApp } from './integrations/msg91.js';

const WALLET_MIN_INR = Number(process.env.VOICELINK_MIN_WALLET_INR || 1500);
const ALERT_COOLDOWN_MS = 60 * 60 * 1000; // 1 alert/hour max

let state = {
  degraded: false,
  reason: null,
  walletBalanceInr: null,
  lowWallet: false,
  activeBotsCount: 0,
  recentFailedCalls: 0,
  checkedAt: null,
  mock: true,
};

let timer = null;
let lastWalletAlertAt = 0;

export async function runWatchdogCheck() {
  const checkedAt = new Date().toISOString();

  if (isLocalMockDev() || !isReal('voicelink')) {
    const allCalls = await db.select('calls', { order: 'started_at', dir: 'desc', limit: 20 }).catch(() => []);
    const oneHourAgo = Date.now() - 3600 * 1000;
    const recentFailed = allCalls.filter(
      (c) => (c.status === 'failed' || c.missed === true) && new Date(c.started_at || c.created_at).getTime() > oneHourAgo
    ).length;

    state = {
      degraded: false,
      reason: null,
      walletBalanceInr: 9999,
      lowWallet: false,
      activeBotsCount: 1,
      recentFailedCalls: recentFailed,
      checkedAt,
      mock: true,
    };
    return state;
  }

  let degraded = false;
  let reason = null;
  let walletBalanceInr = null;
  let lowWallet = false;
  let activeBotsCount = 0;

  try {
    const profile = await getResellerProfile();
    const rawBal = profile?.wallet_balance_inr ?? profile?.balance ?? profile?.wallet_balance ?? profile?.data?.balance;
    walletBalanceInr = typeof rawBal === 'number' || typeof rawBal === 'string' ? Number(rawBal) : null;
    if (walletBalanceInr !== null && Number.isFinite(walletBalanceInr) && walletBalanceInr < WALLET_MIN_INR) {
      lowWallet = true;
      degraded = true;
      reason = `VoiceLink reseller wallet critically low: ₹${walletBalanceInr} (< ₹${WALLET_MIN_INR})`;
      console.warn(`[watchdog] ${reason}`);
      if (Date.now() - lastWalletAlertAt > ALERT_COOLDOWN_MS) {
        lastWalletAlertAt = Date.now();
        await sendEmail({
          to: config.adminAlertEmail,
          subject: `[CRITICAL] KishnaxAI VoiceLink Wallet Low (₹${walletBalanceInr})`,
          text: `${reason}. Recharge immediately at VoiceLink dashboard to prevent DID/channel suspension.`,
        }).catch(() => {});
        if (config.adminAlertPhone) {
          await sendWhatsApp({
            to: config.adminAlertPhone,
            message: `CRITICAL: KishnaxAI VoiceLink wallet is ₹${walletBalanceInr} (< ₹${WALLET_MIN_INR}). Recharge immediately.`,
          }).catch(() => {});
        }
      }
    }
  } catch (err) {
    degraded = true;
    reason = `VoiceLink reseller API unreachable: ${err.message}`;
    console.warn(`[watchdog] ${reason}`);
  }

  try {
    const wsList = await listWebsocketManagement();
    const bots = Array.isArray(wsList?.bots) ? wsList.bots : Array.isArray(wsList?.data) ? wsList.data : [];
    activeBotsCount = bots.length;
  } catch (err) {
    degraded = true;
    reason = reason || `VoiceLink WebSocket monitor failed: ${err.message}`;
  }

  const allCalls = await db.select('calls', { order: 'started_at', dir: 'desc', limit: 20 }).catch(() => []);
  const oneHourAgo = Date.now() - 3600 * 1000;
  const recentFailedCalls = allCalls.filter(
    (c) => (c.status === 'failed' || c.missed === true) && new Date(c.started_at || c.created_at).getTime() > oneHourAgo
  ).length;

  if (recentFailedCalls >= 5) {
    degraded = true;
    reason = reason || `Upstream carrier spike: ${recentFailedCalls} failed/missed calls in the last hour`;
  }

  state = {
    degraded,
    reason,
    walletBalanceInr,
    lowWallet,
    activeBotsCount,
    recentFailedCalls,
    checkedAt,
    mock: false,
  };
  return state;
}

export function getTelephonyHealth() {
  return { ...state };
}

export function startWatchdog(intervalMs = 60_000) {
  if (timer) return;
  runWatchdogCheck().catch((e) => console.warn('[watchdog] initial check failed:', e.message));
  timer = setInterval(() => {
    runWatchdogCheck().catch((e) => console.warn('[watchdog] poll failed:', e.message));
  }, intervalMs);
  if (typeof timer.unref === 'function') timer.unref();
}
