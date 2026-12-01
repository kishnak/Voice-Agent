// server/routes/billing.js — usage, invoices, verified Razorpay checkout & webhooks
import { Router } from 'express';
import { db } from '../db/store.js';
import { PLANS, TAX_CONFIG, ADDONS, OVERAGE_INR_PER_MIN, isReal, isLocalMockDev, config } from '../config.js';
import { authRequired } from '../middleware/authRequired.js';
import { loadTenant, tenantRequired } from '../middleware/tenant.js';
import {
  createOrder,
  verifyPaymentSignature,
  verifyWebhookSignature,
} from '../services/integrations/razorpay.js';

const router = Router();

// In-memory order registry for verifying order amounts & tenant binding on confirmation
const pendingOrders = new Map();

function computePlanAmountInr(plan, billingCycle = 'monthly') {
  if (billingCycle === 'annual') {
    return Number(plan.annual_monthly_inr || Math.round(plan.price_inr * (1 - ADDONS.annual_discount_pct / 100))) * 12;
  }
  return plan.price_inr;
}

async function isPaymentAlreadyProcessed(paymentId) {
  if (!paymentId) return false;
  const existing = await db.select('invoices', { where: { razorpay_payment_id: paymentId } });
  return existing.length > 0;
}

async function applyPlanUpgrade({ tenantId, planId, billingCycle = 'monthly', orderId, paymentId, amountInr }) {
  const plan = PLANS[planId];
  if (!plan) throw new Error('Unknown plan');
  if (await isPaymentAlreadyProcessed(paymentId)) {
    const tenant = await db.getById('tenants', tenantId);
    return { tenant, duplicate: true };
  }

  const tenant = await db.update('tenants', tenantId, {
    plan: plan.id,
    minutes_limit: plan.minutes,
    billing_cycle: billingCycle,
    subscription_status: 'active',
  });
  await db.insert('invoices', {
    tenant_id: tenantId,
    plan: plan.id,
    amount_inr: amountInr,
    period: new Date().toLocaleDateString('en-IN', { month: 'short', year: 'numeric' }),
    status: 'paid',
    billing_cycle: billingCycle,
    gst_applied: TAX_CONFIG.gstRegistered,
    razorpay_order_id: orderId || null,
    razorpay_payment_id: paymentId,
  });
  await db.insert('events', {
    tenant_id: tenantId,
    type: 'billing',
    message: `Subscribed to ${plan.name} (${billingCycle}, ₹${amountInr.toLocaleString('en-IN')})`,
  });
  return { tenant, duplicate: false };
}

async function applyTopupCredit({ tenantId, amountInr, orderId, paymentId }) {
  if (await isPaymentAlreadyProcessed(paymentId)) {
    const tenant = await db.getById('tenants', tenantId);
    return { tenant, duplicate: true };
  }

  const currentTenant = await db.getById('tenants', tenantId);
  const current = Number(currentTenant?.carrier_balance ?? 0);
  const updatedBalance = +(current + Number(amountInr)).toFixed(2);
  const tenant = await db.update('tenants', tenantId, { carrier_balance: updatedBalance });
  await db.insert('invoices', {
    tenant_id: tenantId,
    plan: 'Prepaid Carrier Top-Up',
    amount_inr: Number(amountInr),
    period: new Date().toLocaleDateString('en-IN', { month: 'short', year: 'numeric' }),
    status: 'paid',
    billing_cycle: 'topup',
    gst_applied: TAX_CONFIG.gstRegistered,
    razorpay_order_id: orderId || null,
    razorpay_payment_id: paymentId,
  });
  await db.insert('events', {
    tenant_id: tenantId,
    type: 'billing',
    message: `Carrier wallet topped up by ₹${Number(amountInr).toLocaleString('en-IN')}`,
  });
  return { tenant, carrier_balance: updatedBalance, duplicate: false };
}

// Public Razorpay server webhook (mounted on /api/webhooks/razorpay in index.js)
export async function razorpayWebhookHandler(req, res, next) {
  try {
    const signature = req.headers['x-razorpay-signature'];
    const rawBody = req.rawBody ? req.rawBody.toString('utf8') : JSON.stringify(req.body || {});
    if (!verifyWebhookSignature(rawBody, signature)) {
      return res.status(403).json({ error: 'Invalid Razorpay webhook signature' });
    }

    const event = req.body || {};
    if (event.event !== 'payment.captured') {
      return res.json({ ok: true, ignored: event.event || 'unknown' });
    }

    const payment = event.payload?.payment?.entity || {};
    const paymentId = payment.id;
    const orderId = payment.order_id;
    const notes = payment.notes || {};
    const tenantId = notes.tenant_id;
    const purpose = notes.purpose || 'plan';
    const amountInr = Math.round((Number(payment.amount) || 0) / 100);

    if (!paymentId || !tenantId) {
      return res.status(400).json({ error: 'Missing payment id or tenant_id note' });
    }

    if (await isPaymentAlreadyProcessed(paymentId)) {
      return res.json({ ok: true, duplicate: true });
    }

    if (purpose === 'topup') {
      await applyTopupCredit({ tenantId, amountInr, orderId, paymentId });
    } else if (notes.plan && PLANS[notes.plan]) {
      await applyPlanUpgrade({
        tenantId,
        planId: notes.plan,
        billingCycle: notes.billing_cycle || 'monthly',
        orderId,
        paymentId,
        amountInr: amountInr || computePlanAmountInr(PLANS[notes.plan], notes.billing_cycle),
      });
    }

    res.json({ ok: true, processed: paymentId });
  } catch (err) {
    next(err);
  }
}

router.use(authRequired, loadTenant, tenantRequired);

router.get('/', async (req, res, next) => {
  try {
    const t = req.tenant;
    const plan = PLANS[t.plan] || PLANS.starter;
    const usage = await db.select('usage_logs', { where: { tenant_id: t.id }, order: 'billed_at', dir: 'desc' });
    const invoices = await db.select('invoices', { where: { tenant_id: t.id }, order: 'created_at', dir: 'desc' });
    const minutesUsed = Number(t.minutes_used || 0);
    const overageMin = Math.max(0, minutesUsed - plan.minutes);
    res.json({
      plan,
      allPlans: Object.values(PLANS),
      taxConfig: TAX_CONFIG,
      addons: ADDONS,
      minutesUsed,
      minutesLimit: plan.minutes,
      overageMin: +overageMin.toFixed(1),
      overageInr: +(overageMin * OVERAGE_INR_PER_MIN).toFixed(0),
      overageRate: OVERAGE_INR_PER_MIN,
      carrierBalance: Number(t.carrier_balance ?? 0),
      usageLog: usage.slice(0, 50),
      invoices,
    });
  } catch (err) {
    next(err);
  }
});

// Create a Razorpay checkout order for a carrier top-up
router.post('/topup/checkout', async (req, res, next) => {
  try {
    const amount = Number(req.body?.amount);
    if (!Number.isFinite(amount) || amount < 500 || amount > 100000) {
      return res.status(400).json({ error: 'Top-up amount must be between ₹500 and ₹1,00,000' });
    }
    const order = await createOrder({
      plan: 'topup',
      amountInr: amount,
      purpose: 'topup',
      tenantId: req.tenant.id,
    });
    pendingOrders.set(order.orderId, {
      tenantId: req.tenant.id,
      purpose: 'topup',
      amountInr: amount,
      createdAt: Date.now(),
    });
    res.json({ order, amountInr: amount });
  } catch (err) {
    next(err);
  }
});

// Verified top-up completion (NEVER credit blindly from req.body.amount)
router.post('/topup', async (req, res, next) => {
  try {
    const { razorpay_order_id, razorpay_payment_id, razorpay_signature } = req.body || {};
    if (!razorpay_order_id || !razorpay_payment_id || !razorpay_signature) {
      return res.status(400).json({
        error: 'Verified Razorpay payment credentials (razorpay_order_id, razorpay_payment_id, razorpay_signature) are required for top-up',
      });
    }

    if (config.isProd && !isReal('razorpay')) {
      return res.status(403).json({ error: 'Razorpay is not configured in production mode' });
    }

    if (
      !verifyPaymentSignature({
        orderId: razorpay_order_id,
        paymentId: razorpay_payment_id,
        signature: razorpay_signature,
      })
    ) {
      return res.status(403).json({ error: 'Invalid Razorpay payment signature' });
    }

    const expected = pendingOrders.get(razorpay_order_id);
    if (!expected || expected.tenantId !== req.tenant.id || expected.purpose !== 'topup') {
      return res.status(403).json({ error: 'Unknown or mismatched top-up order' });
    }

    const result = await applyTopupCredit({
      tenantId: req.tenant.id,
      amountInr: expected.amountInr,
      orderId: razorpay_order_id,
      paymentId: razorpay_payment_id,
    });
    pendingOrders.delete(razorpay_order_id);
    res.json(result);
  } catch (err) {
    next(err);
  }
});

// Start a plan change / checkout
router.post('/checkout', async (req, res, next) => {
  try {
    const plan = PLANS[req.body?.plan];
    if (!plan) return res.status(400).json({ error: 'Unknown plan' });
    const billingCycle = req.body?.billingCycle === 'annual' ? 'annual' : 'monthly';
    const amountInr = computePlanAmountInr(plan, billingCycle);
    const order = await createOrder({
      plan: plan.id,
      amountInr,
      purpose: 'plan',
      tenantId: req.tenant.id,
      billingCycle,
    });
    pendingOrders.set(order.orderId, {
      tenantId: req.tenant.id,
      purpose: 'plan',
      planId: plan.id,
      billingCycle,
      amountInr,
      createdAt: Date.now(),
    });
    res.json({ order, plan, billingCycle, amountInr });
  } catch (err) {
    next(err);
  }
});

// Confirm payment — fail-closed HMAC SHA256 signature verification
router.post('/confirm', async (req, res, next) => {
  try {
    const { plan: planId, razorpay_order_id, razorpay_payment_id, razorpay_signature, billingCycle } = req.body || {};
    const plan = PLANS[planId];
    if (!plan) return res.status(400).json({ error: 'Unknown plan' });

    if (!razorpay_order_id || !razorpay_payment_id || !razorpay_signature) {
      return res.status(400).json({
        error: 'razorpay_order_id, razorpay_payment_id, and razorpay_signature are required',
      });
    }

    if (!isLocalMockDev() && !isReal('razorpay')) {
      return res.status(403).json({ error: 'Billing confirmation disabled without live Razorpay credentials' });
    }

    const verified = verifyPaymentSignature({
      orderId: razorpay_order_id,
      paymentId: razorpay_payment_id,
      signature: razorpay_signature,
    });
    if (!verified) {
      return res.status(403).json({ error: 'Invalid Razorpay payment signature' });
    }

    const pending = pendingOrders.get(razorpay_order_id);
    if (pending && (pending.tenantId !== req.tenant.id || pending.planId !== plan.id)) {
      return res.status(403).json({ error: 'Order does not match tenant or plan' });
    }

    const cycle = pending?.billingCycle || (billingCycle === 'annual' ? 'annual' : 'monthly');
    const amountInr = pending?.amountInr || computePlanAmountInr(plan, cycle);
    const { tenant, duplicate } = await applyPlanUpgrade({
      tenantId: req.tenant.id,
      planId: plan.id,
      billingCycle: cycle,
      orderId: razorpay_order_id,
      paymentId: razorpay_payment_id,
      amountInr,
    });
    pendingOrders.delete(razorpay_order_id);
    res.json({ tenant, duplicate });
  } catch (err) {
    next(err);
  }
});

export default router;
