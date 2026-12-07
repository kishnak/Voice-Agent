// server/lib/ids.js
import { randomUUID } from 'node:crypto';

export const uuid = () => randomUUID();

export function slugify(s) {
  return (
    String(s || '')
      .toLowerCase()
      .trim()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 48) || 'tenant'
  );
}
