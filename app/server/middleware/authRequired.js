// server/middleware/authRequired.js
import { verifyToken } from '../lib/auth.js';
import { db } from '../db/store.js';

export async function authRequired(req, res, next) {
  try {
    const h = req.headers.authorization || '';
    const token = h.startsWith('Bearer ') ? h.slice(7) : null;
    const payload = token ? verifyToken(token) : null;
    if (!payload) return res.status(401).json({ error: 'Not authenticated' });
    const user = await db.getById('users', payload.sub);
    if (!user) return res.status(401).json({ error: 'Session invalid' });
    req.user = { id: user.id, email: user.email, name: user.name, role: user.role };
    next();
  } catch (err) {
    next(err);
  }
}

export function adminRequired(req, res, next) {
  if (req.user?.role !== 'admin') return res.status(403).json({ error: 'Admin access only' });
  next();
}
