// server/routes/contacts.js — CRM
import { Router } from 'express';
import { db } from '../db/store.js';
import { authRequired } from '../middleware/authRequired.js';
import { loadTenant, tenantRequired } from '../middleware/tenant.js';

const router = Router();
router.use(authRequired, loadTenant, tenantRequired);

router.get('/', async (req, res, next) => {
  try {
    const contacts = await db.select('contacts', { where: { tenant_id: req.tenant.id }, order: 'last_called', dir: 'desc' });
    res.json({ contacts });
  } catch (err) {
    next(err);
  }
});

router.post('/', async (req, res, next) => {
  try {
    const { name, phone, email, notes } = req.body || {};
    if (!name && !phone) return res.status(400).json({ error: 'Name or phone required' });
    const contact = await db.insert('contacts', { tenant_id: req.tenant.id, name: name || '', phone: phone || '', email: email || '', notes: notes || '', last_called: null });
    res.status(201).json({ contact });
  } catch (err) {
    next(err);
  }
});

router.patch('/:id', async (req, res, next) => {
  try {
    const c = await db.getById('contacts', req.params.id);
    if (!c || c.tenant_id !== req.tenant.id) return res.status(404).json({ error: 'Not found' });
    const patch = {};
    for (const k of ['name', 'phone', 'email', 'notes']) if (k in (req.body || {})) patch[k] = req.body[k];
    res.json({ contact: await db.update('contacts', c.id, patch) });
  } catch (err) {
    next(err);
  }
});

router.delete('/:id', async (req, res, next) => {
  try {
    const c = await db.getById('contacts', req.params.id);
    if (!c || c.tenant_id !== req.tenant.id) return res.status(404).json({ error: 'Not found' });
    await db.remove('contacts', c.id);
    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
});

export default router;
