// server/routes/auth.js — signup / login / me
import { Router } from 'express';
import { db } from '../db/store.js';
import { hashPassword, verifyPassword, signToken } from '../lib/auth.js';
import { authRequired } from '../middleware/authRequired.js';

const router = Router();

router.post('/signup', async (req, res, next) => {
  try {
    const { email, password, name } = req.body || {};
    if (!email || !password) return res.status(400).json({ error: 'Email and password are required' });
    if (String(password).length < 6) return res.status(400).json({ error: 'Password must be at least 6 characters' });

    if (req.body.terms_version !== '2026-12-31') return res.status(400).json({error:'Please review the current terms and privacy notice.'});
    const existing = (await db.select('users', { where: { email: String(email).toLowerCase() } }))[0];
    if (existing) return res.status(409).json({ error: 'An account with that email already exists' });

    const user = await db.insert('users', {
      email: String(email).toLowerCase(),
      password_hash: hashPassword(password),
      name: name || '',
      role: 'owner', terms_version: req.body.terms_version, terms_at: new Date().toISOString(),
    });
    const token = signToken({ sub: user.id, role: user.role });
    res.status(201).json({ token, user: { id: user.id, email: user.email, name: user.name, role: user.role } });
  } catch (err) {
    next(err);
  }
});

router.post('/login', async (req, res, next) => {
  try {
    const { email, password, portal } = req.body || {};
    const user = (await db.select('users', { where: { email: String(email || '').toLowerCase() } }))[0];
    if (!user || !verifyPassword(password, user.password_hash)) {
      return res.status(401).json({ error: 'Invalid email or password' });
    }
    if (portal === 'customer' && user.role === 'admin') {
      return res.status(403).json({ error: 'Platform admins must sign in at /admin-login.' });
    }
    const token = signToken({ sub: user.id, role: user.role });
    res.json({ token, user: { id: user.id, email: user.email, name: user.name, role: user.role } });
  } catch (err) {
    next(err);
  }
});

// Dedicated Platform Admin login endpoint (rejects customer accounts with 403)
router.post('/admin-login', async (req, res, next) => {
  try {
    const { email, password } = req.body || {};
    const user = (await db.select('users', { where: { email: String(email || '').toLowerCase() } }))[0];
    if (!user || !verifyPassword(password, user.password_hash)) {
      return res.status(401).json({ error: 'Invalid admin credentials' });
    }
    if (user.role !== 'admin') {
      return res.status(403).json({ error: 'Restricted: this portal is for KishnaxAI Platform Admins only. Customers should use /login.' });
    }
    const token = signToken({ sub: user.id, role: user.role });
    res.json({ token, user: { id: user.id, email: user.email, name: user.name, role: user.role } });
  } catch (err) {
    next(err);
  }
});

router.get('/me', authRequired, async (req, res, next) => {
  try {
    const tenants = await db.select('tenants', { where: { owner_id: req.user.id } });
    res.json({ user: req.user, tenant: tenants[0] || null });
  } catch (err) {
    next(err);
  }
});

export default router;
