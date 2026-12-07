// server/middleware/tenant.js
// Loads the tenant (business) owned by the current user and enforces that a
// business exists before letting owner routes through. This is the app-layer
// half of tenant isolation — every domain query is scoped by req.tenant.id.
import { db } from '../db/store.js';

export async function loadTenant(req, res, next) {
  try {
    const tenants = await db.select('tenants', { where: { owner_id: req.user.id } });
    req.tenant = tenants[0] || null;
    next();
  } catch (err) {
    next(err);
  }
}

export function tenantRequired(req, res, next) {
  if (!req.tenant) {
    return res
      .status(409)
      .json({ error: 'No business set up yet. Complete onboarding first.', code: 'NO_TENANT' });
  }
  next();
}
