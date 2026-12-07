// server/routes/appointments.js — calendar view + status updates
import { Router } from 'express';
import { db } from '../db/store.js';
import { authRequired } from '../middleware/authRequired.js';
import { loadTenant, tenantRequired } from '../middleware/tenant.js';

const router = Router();
router.use(authRequired, loadTenant, tenantRequired);

router.get('/', async (req, res, next) => {
  try {
    const appts = await db.select('appointments', { where: { tenant_id: req.tenant.id }, order: 'datetime', dir: 'asc' });
    // hydrate contact names
    const contacts = await db.select('contacts', { where: { tenant_id: req.tenant.id } });
    const byId = Object.fromEntries(contacts.map((c) => [c.id, c]));
    res.json({ appointments: appts.map((a) => ({ ...a, contact: byId[a.contact_id] || null })) });
  } catch (err) {
    next(err);
  }
});

router.post('/', async (req, res, next) => {
  try {
    const { contact_id, datetime, service, status, notes } = req.body || {};
    if (!datetime) return res.status(400).json({ error: 'Date and time required' });
    const appt = await db.insert('appointments', {
      tenant_id: req.tenant.id,
      contact_id: contact_id || null,
      datetime,
      service: service || 'General Consultation',
      status: status || 'confirmed',
      notes: notes || '',
    });
    res.status(201).json({ appointment: appt });
  } catch (err) {
    next(err);
  }
});

router.patch('/:id', async (req, res, next) => {
  try {
    const a = await db.getById('appointments', req.params.id);
    if (!a || a.tenant_id !== req.tenant.id) return res.status(404).json({ error: 'Not found' });
    const patch = {};
    for (const k of ['datetime', 'service', 'status']) if (k in (req.body || {})) patch[k] = req.body[k];
    res.json({ appointment: await db.update('appointments', a.id, patch) });
  } catch (err) {
    next(err);
  }
});

export default router;
