// server/routes/dashboard.js — tenant analytics (blueprint Part 9)
import { Router } from 'express';
import { db } from '../db/store.js';
import { PLANS, OVERAGE_INR_PER_MIN } from '../config.js';
import { authRequired } from '../middleware/authRequired.js';
import { loadTenant, tenantRequired } from '../middleware/tenant.js';

const router = Router();
router.use(authRequired, loadTenant, tenantRequired);

router.get('/', async (req, res, next) => {
  try {
    const t = req.tenant;
    const calls = (await db.select('calls', { where: { tenant_id: t.id } })).filter(c=>!db.supabase||!c.simulated);
    const completed = calls.filter((c) => c.status === 'completed');
    const events = await db.select('events', { where: { tenant_id: t.id }, order: 'created_at', dir: 'desc', limit: 12 });
    const appts = await db.select('appointments', { where: { tenant_id: t.id } });

    const resolved = completed.filter((c) => c.resolved).length;
    const escalated = completed.filter((c) => c.escalated).length;
    const totalDur = completed.reduce((s, c) => s + (c.duration_sec || 0), 0);

    // Calls per day (last 7 days)
    const days = [];
    for (let i = 6; i >= 0; i--) {
      const d = new Date();
      d.setHours(0, 0, 0, 0);
      d.setDate(d.getDate() - i);
      const next = new Date(d);
      next.setDate(next.getDate() + 1);
      const count = calls.filter((c) => {
        const ts = new Date(c.started_at).getTime();
        return ts >= d.getTime() && ts < next.getTime();
      }).length;
      days.push({ date: d.toISOString().slice(0, 10), label: d.toLocaleDateString('en-IN', { weekday: 'short' }), count });
    }

    // Busiest hours histogram
    const hours = new Array(24).fill(0);
    for (const c of calls) hours[new Date(c.started_at).getHours()]++;

    // Sentiment split
    const sentiment = { positive: 0, neutral: 0, negative: 0 };
    for (const c of completed) sentiment[c.sentiment || 'neutral'] = (sentiment[c.sentiment || 'neutral'] || 0) + 1;

    const plan = PLANS[t.plan] || PLANS.starter;
    const overageMin = Math.max(0, Number(t.minutes_used || 0) - plan.minutes);

    res.json({
      tenant: t,
      plan,
      stats: {
        totalCalls: calls.length,
        completed: completed.length,
        resolved,
        escalated,
        resolutionRate: completed.length ? Math.round((resolved / completed.length) * 100) : 0,
        avgDurationSec: completed.length ? Math.round(totalDur / completed.length) : 0,
        minutesUsed: Number(t.minutes_used || 0),
        minutesLimit: plan.minutes,
        minutesPct: plan.unlimited ? 0 : Math.min(100, Math.round((Number(t.minutes_used || 0) / plan.minutes) * 100)),
        overageMin: +overageMin.toFixed(1),
        overageInr: +(overageMin * OVERAGE_INR_PER_MIN).toFixed(0),
        upcomingAppointments: appts.filter((a) => new Date(a.datetime) > new Date() && a.status === 'confirmed').length,
      },
      charts: { callsPerDay: days, byHour: hours, sentiment },
      recentEvents: events,
    });
  } catch (err) {
    next(err);
  }
});

export default router;
