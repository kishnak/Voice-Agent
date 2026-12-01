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

    const existing = (await db.select('users', { where: { email: String(email).toLowerCase() } }))[0];
    if (existing) return res.status(409).json({ error: 'An account with that email already exists' });

    const user = await db.insert('users', {
      email: String(email).toLowerCase(),
      password_hash: hashPassword(password),
      name: name || '',
      role: 'owner',
    });
    const token = signToken({ sub: user.id, role: user.role });
    res.status(201).json({ token, user: { id: user.id, email: user.email, name: user.name, role: user.role } });
  } catch (err) {
    next(err);
  }
});

router.post('/login', async (req, res, next) => {
  try {
    const { email, password } = req.body || {};
    const user = (await db.select('users', { where: { email: String(email || '').toLowerCase() } }))[0];
    if (!user || !verifyPassword(password, user.password_hash)) {
      return res.status(401).json({ error: 'Invalid email or password' });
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
