// server/lib/text.js
// Text chunking + a deterministic mock embedding (hashed bag-of-words) with
// cosine similarity. The real embedding path (OpenAI) lives in services/rag.js;
// this is the offline fallback so RAG retrieval works with zero keys.
import { createHash } from 'node:crypto';

export const EMBED_DIM = 256;

/** Split text into overlapping chunks (~chunkSize chars) on paragraph boundaries. */
export function chunkText(text, { chunkSize = 900, overlap = 150 } = {}) {
  const clean = String(text || '')
    .replace(/\r/g, '')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
  if (!clean) return [];

  const paras = clean.split(/\n\n+/);
  const chunks = [];
  let buf = '';
  for (const p of paras) {
    if (buf && (buf.length + p.length + 2) > chunkSize) {
      chunks.push(buf.trim());
      buf = buf.slice(Math.max(0, buf.length - overlap));
    }
    buf += (buf ? '\n\n' : '') + p;
    while (buf.length > chunkSize * 1.5) {
      chunks.push(buf.slice(0, chunkSize).trim());
      buf = buf.slice(chunkSize - overlap);
    }
  }
  if (buf.trim()) chunks.push(buf.trim());
  return chunks.filter(Boolean);
}

function normalize(v) {
  const n = Math.sqrt(v.reduce((s, x) => s + x * x, 0)) || 1;
  return v.map((x) => x / n);
}

/** Deterministic hashed bag-of-words embedding — a stand-in for a real model. */
export function hashEmbed(text) {
  const vec = new Array(EMBED_DIM).fill(0);
  const tokens = String(text || '').toLowerCase().match(/[\p{L}\p{M}\p{N}]+/gu) || [];
  for (const t of tokens) {
    const h = parseInt(createHash('md5').update(t).digest('hex').slice(0, 8), 16);
    vec[h % EMBED_DIM] += 1;
  }
  return normalize(vec);
}

export function cosine(a, b) {
  let s = 0;
  const n = Math.min(a.length, b.length);
  for (let i = 0; i < n; i++) s += a[i] * b[i];
  return s;
}
