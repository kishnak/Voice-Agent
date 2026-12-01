// server/lib/auth.js
// JWT auth + scrypt password hashing — implemented with Node's built-in crypto
// only (no external packages), so the app runs with zero installs.
// NOTE: Blueprint calls for Supabase Auth in production; this Express-native
// auth keeps the app runnable offline. Swap `signToken`/middleware for Supabase
// JWT verification when SUPABASE_URL is set and you migrate to supabase.auth.
import { scryptSync, randomBytes, timingSafeEqual, createHmac } from 'node:crypto';
import { config } from '../config.js';

const b64url = (buf) =>
  Buffer.from(buf).toString('base64').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const b64urlJson = (obj) => b64url(JSON.stringify(obj));
const fromB64url = (s) => Buffer.from(s.replace(/-/g, '+').replace(/_/g, '/'), 'base64').toString('utf8');

export function hashPassword(password) {
  const salt = randomBytes(16).toString('hex');
  const hash = scryptSync(String(password), salt, 64).toString('hex');
  return `scrypt$${salt}$${hash}`;
}

export function verifyPassword(password, stored) {
  try {
    const [algo, salt, hash] = String(stored).split('$');
    if (algo !== 'scrypt' || !salt || !hash) return false;
    const test = scryptSync(String(password), salt, 64);
    const orig = Buffer.from(hash, 'hex');
    return test.length === orig.length && timingSafeEqual(test, orig);
  } catch {
    return false;
  }
}

// --- Minimal HS256 JWT (built-in crypto) -----------------------------------
const THIRTY_DAYS = 30 * 24 * 3600;

function sign(input, secret) {
  return b64url(createHmac('sha256', secret).update(input).digest());
}

export function signToken(payload, { expiresInSec = THIRTY_DAYS } = {}) {
  const now = Math.floor(Date.now() / 1000);
  const header = b64urlJson({ alg: 'HS256', typ: 'JWT' });
  const body = b64urlJson({ ...payload, iat: now, exp: now + expiresInSec });
  const data = `${header}.${body}`;
  return `${data}.${sign(data, config.jwtSecret)}`;
}

export function verifyToken(token) {
  try {
    const [header, body, sig] = String(token).split('.');
    if (!header || !body || !sig) return null;
    const expected = sign(`${header}.${body}`, config.jwtSecret);
    const a = Buffer.from(sig);
    const b = Buffer.from(expected);
    if (a.length !== b.length || !timingSafeEqual(a, b)) return null;
    const payload = JSON.parse(fromB64url(body));
    if (payload.exp && Math.floor(Date.now() / 1000) > payload.exp) return null;
    return payload;
  } catch {
    return null;
  }
}
