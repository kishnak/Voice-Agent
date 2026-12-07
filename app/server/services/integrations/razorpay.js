// server/services/integrations/razorpay.js — subscriptions, top-ups & HMAC verification
import crypto from 'node:crypto';
import { config, isReal, isLocalMockDev } from '../../config.js';

function timingSafeHexEqual(a, b) {
  if (!a || !b) return false;
  const bufA = Buffer.from(String(a), 'utf8');
  const bufB = Buffer.from(String(b), 'utf8');
  return bufA.length === bufB.length && crypto.timingSafeEqual(bufA, bufB);
}

/** Create a checkout order for a plan or wallet top-up. */
export async function createOrder({ plan, amountInr, purpose = 'plan', tenantId, billingCycle = 'monthly' }) {
  const amountPaise = Math.round(Number(amountInr) * 100);
  if (!Number.isFinite(amountPaise) || amountPaise <= 0) {
    throw new Error('Invalid order amount');
  }

  if (isReal('razorpay')) {
    const auth = Buffer.from(`${config.razorpay.keyId}:${config.razorpay.keySecret}`).toString('base64');
    const res = await fetch('https://api.razorpay.com/v1/orders', {
      method: 'POST',
      headers: { authorization: `Basic ${auth}`, 'content-type': 'application/json' },
      body: JSON.stringify({
        amount: amountPaise,
        currency: 'INR',
        notes: { plan: plan || '', purpose, tenant_id: tenantId || '', billing_cycle: billingCycle },
      }),
    });
    if (!res.ok) throw new Error(`Razorpay error ${res.status}: ${await res.text().catch(() => '')}`);
    const data = await res.json();
    return {
      provider: 'razorpay',
      orderId: data.id,
      amount: data.amount,
      currency: data.currency,
      keyId: config.razorpay.keyId,
    };
  }

  if (!isLocalMockDev()) {
    throw new Error('Razorpay credentials are not configured');
  }

  const orderId = `order_mock_${Date.now().toString(36)}`;
  const mockPaymentId = `pay_mock_${Date.now().toString(36)}`;
  const mockSignature = signMockPayment(orderId, mockPaymentId);

  return {
    provider: 'mock',
    orderId,
    amount: amountPaise,
    currency: 'INR',
    keyId: 'rzp_test_mock',
    mockPaymentId,
    mockSignature,
  };
}

function signMockPayment(orderId, paymentId) {
  return crypto.createHmac('sha256', config.jwtSecret).update(`${orderId}|${paymentId}`).digest('hex');
}

/**
 * Verify Razorpay checkout payment signature using HMAC-SHA256 + timingSafeEqual.
 * Fail-closed outside explicit local mock dev mode.
 */
export function verifyPaymentSignature({ orderId, paymentId, signature }) {
  if (!orderId || !paymentId || !signature) return false;

  if (isReal('razorpay')) {
    if (!config.razorpay.keySecret) return false;
    const expected = crypto
      .createHmac('sha256', config.razorpay.keySecret)
      .update(`${orderId}|${paymentId}`)
      .digest('hex');
    return timingSafeHexEqual(expected, signature);
  }

  if (isLocalMockDev() && String(orderId).startsWith('order_mock_')) {
    const expectedMock = signMockPayment(orderId, paymentId);
    return timingSafeHexEqual(expectedMock, signature);
  }

  return false;
}

/**
 * Verify Razorpay server-to-server webhook (`X-Razorpay-Signature`).
 * Fail-closed outside explicit local mock dev mode.
 */
export function verifyWebhookSignature(rawBody, signature) {
  if (!rawBody || !signature) return false;
  const secret = config.razorpay.webhookSecret;
  if (!secret) {
    return isLocalMockDev() && timingSafeHexEqual(
      crypto.createHmac('sha256', config.jwtSecret).update(rawBody).digest('hex'),
      signature
    );
  }
  const expected = crypto.createHmac('sha256', secret).update(rawBody).digest('hex');
  return timingSafeHexEqual(expected, signature);
}
