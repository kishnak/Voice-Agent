// server/db/store.js
// Unified data layer. Exposes a small generic repository API used by every
// route/service, backed by EITHER an in-memory store (mock, default) OR
// Supabase/Postgres (when SUPABASE_URL + SUPABASE_KEY are set).
//
//   db.insert(table, row)              -> row (id + created_at auto-filled)
//   db.getById(table, id)              -> row | null
//   db.select(table, {where,order,dir,limit}) -> row[]
//   db.update(table, id, patch)        -> row | null
//   db.remove(table, id)               -> boolean
//   db.count(table, where)             -> number
//
// `where` supports shallow equality; an array value means "IN".
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { config, usingMockDb } from '../config.js';
import { uuid } from '../lib/ids.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DATA_DIR = path.join(__dirname, '..', '.data');
const DATA_FILE = path.join(DATA_DIR, 'store.json');

export const TABLES = [
  'users',
  'tenants',
  'knowledge_chunks',
  'calls',
  'messages',
  'contacts',
  'appointments',
  'usage_logs',
  'invoices',
  'events',
  'deletion_requests',
  'erasure_audit',
  'demo_bookings',
  'reception_jobs', 'message_permissions', 'partner_grants',
];

function matchWhere(row, where) {
  if (!where) return true;
  return Object.entries(where).every(([k, v]) =>
    Array.isArray(v) ? v.includes(row[k]) : row[k] === v
  );
}

// ---- In-memory implementation (mock mode) ----------------------------------
class MemoryStore {
  constructor() {
    this.mode = 'in-memory';
    this.supabase = null;
    this.tables = Object.fromEntries(TABLES.map((t) => [t, []]));
    this._load();
  }
  _load() {
    try {
      if (fs.existsSync(DATA_FILE)) {
        const raw = JSON.parse(fs.readFileSync(DATA_FILE, 'utf8'));
        for (const t of TABLES) if (Array.isArray(raw[t])) this.tables[t] = raw[t];
      }
    } catch {
      /* ignore corrupt cache */
    }
  }
  _persist() {
    try {
      fs.mkdirSync(DATA_DIR, { recursive: true });
      fs.writeFileSync(DATA_FILE, JSON.stringify(this.tables));
    } catch {
      /* best-effort persistence only */
    }
  }
  async isEmpty() {
    return this.tables.tenants.length === 0;
  }
  async insert(table, row) {
    const rec = { ...row };
    rec.id = row.id || uuid();
    rec.created_at = row.created_at || new Date().toISOString();
    this.tables[table].push(rec);
    this._persist();
    return { ...rec };
  }
  async getById(table, id) {
    const r = this.tables[table].find((x) => x.id === id);
    return r ? { ...r } : null;
  }
  async select(table, { where, order, dir = 'asc', limit } = {}) {
    let rows = this.tables[table].filter((r) => matchWhere(r, where));
    if (order) {
      rows = rows.slice().sort((a, b) => {
        const x = a[order], y = b[order];
        if (x === y) return 0;
        return (x > y ? 1 : -1) * (dir === 'desc' ? -1 : 1);
      });
    }
    if (limit) rows = rows.slice(0, limit);
    return rows.map((r) => ({ ...r }));
  }
  async update(table, id, patch) {
    const r = this.tables[table].find((x) => x.id === id);
    if (!r) return null;
    Object.assign(r, patch);
    this._persist();
    return { ...r };
  }
  async remove(table, id) {
    const i = this.tables[table].findIndex((x) => x.id === id);
    if (i === -1) return false;
    this.tables[table].splice(i, 1);
    this._persist();
    return true;
  }
  async count(table, where) {
    return this.tables[table].filter((r) => matchWhere(r, where)).length;
  }
}

// ---- Supabase implementation (production) ----------------------------------
class SupabaseStore {
  constructor(client) {
    this.mode = 'supabase';
    this.supabase = client;
  }
  async isEmpty() {
    return (await this.count('tenants')) === 0;
  }
  async insert(table, row) {
    const rec = { id: row.id || uuid(), ...row };
    const { data, error } = await this.supabase.from(table).insert(rec).select().single();
    if (error) throw new Error(`[db.insert ${table}] ${error.message}`);
    return data;
  }
  async getById(table, id) {
    const { data, error } = await this.supabase.from(table).select('*').eq('id', id).maybeSingle();
    if (error) throw new Error(`[db.getById ${table}] ${error.message}`);
    return data || null;
  }
  async select(table, { where, order, dir = 'asc', limit } = {}) {
    let q = this.supabase.from(table).select('*');
    if (where) for (const [k, v] of Object.entries(where)) q = Array.isArray(v) ? q.in(k, v) : q.eq(k, v);
    if (order) q = q.order(order, { ascending: dir !== 'desc' });
    if (limit) q = q.limit(limit);
    const { data, error } = await q;
    if (error) throw new Error(`[db.select ${table}] ${error.message}`);
    return data || [];
  }
  async update(table, id, patch) {
    const { data, error } = await this.supabase.from(table).update(patch).eq('id', id).select().single();
    if (error) throw new Error(`[db.update ${table}] ${error.message}`);
    return data;
  }
  async remove(table, id) {
    const { error } = await this.supabase.from(table).delete().eq('id', id);
    if (error) throw new Error(`[db.remove ${table}] ${error.message}`);
    return true;
  }
  async count(table, where) {
    let q = this.supabase.from(table).select('*', { count: 'exact', head: true });
    if (where) for (const [k, v] of Object.entries(where)) q = Array.isArray(v) ? q.in(k, v) : q.eq(k, v);
    const { count, error } = await q;
    if (error) throw new Error(`[db.count ${table}] ${error.message}`);
    return count || 0;
  }
}

let store;
if (usingMockDb) {
  store = new MemoryStore();
} else {
  const { createClient } = await import('@supabase/supabase-js');
  const client = createClient(config.supabase.url, config.supabase.key);
  const { error } = await client.from('tenants').select('id,booking_enabled,wa_enabled,partner_id').limit(1);
  if (error) throw new Error('Supabase unavailable. Verify the schema and service identity.');
  store = new SupabaseStore(client);
}

export const db = store;
