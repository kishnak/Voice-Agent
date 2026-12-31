// server/routes/appointments.js — calendar view + status updates
import { Router } from 'express';
import { db } from '../db/store.js';
import { authRequired } from '../middleware/authRequired.js';
import { loadTenant, tenantRequired } from '../middleware/tenant.js';

import { slots, writeBooking } from '../services/booking.js';
const router = Router();
router.use(authRequired, loadTenant, tenantRequired);

router.get('/', async (req, res, next) => {
  try {
    const appts = await db.select('appointments', {
      where: { tenant_id: req.tenant.id },
      order: 'datetime',
      dir: 'asc',
    });
    // hydrate contact names
    const contacts = await db.select('contacts', { where: { tenant_id: req.tenant.id } });
    const byId = Object.fromEntries(contacts.map((c) => [c.id, c]));
    res.json({ appointments: appts.map((a) => ({ ...a, contact: byId[a.contact_id] || null })) });
  } catch (err) {
    next(err);
  }
});

router.get('/slots', async (req, res, next) => {
  try {
    res.json({ slots: await slots(req.tenant, req.query.date) });
  } catch (e) {
    next(e);
  }
});
router.post('/', async (req, res, next) => {
  try {
    const {
      datetime,
      contact_id,
      call_id,
      name,
      phone,
      service,
      request_key,
      status = 'confirmed',
    } = req.body || {};
    const appointment = await writeBooking(req.tenant, {
      datetime,
      contact_id,
      call_id,
      name,
      phone,
      service,
      request_key,
      status,
    });
    res.status(201).json({ appointment });
  } catch (e) {
    next(e);
  }
});
router.patch('/:id', async (req, res, next) => {
  try {
    const { datetime, status = 'confirmed', version, paid_inr } = req.body || {};
    const appointment = await writeBooking(req.tenant, {
      id: req.params.id,
      datetime,
      status,
      version,
      paid_inr,
    });
    res.json({ appointment });
  } catch (e) {
    next(e);
  }
});
export default router;
