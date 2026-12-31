// server/services/rag.js
// Knowledge-base ingestion + retrieval (blueprint Part 6).
//   ingestDocument(): chunk -> embed -> store (with tenant_id)
//   retrieve():       embed query -> top-k similar chunks for THIS tenant
//
// Real path:  OpenAI embeddings + Supabase pgvector (match_knowledge RPC).
// Mock path:  hashed bag-of-words embeddings + in-JS cosine over the store.
import { config, isReal } from '../config.js';
import { db } from '../db/store.js';
import { chunkText, hashEmbed, cosine } from '../lib/text.js';

const useVectorDb = () => isReal('supabase') && isReal('openai');

/** Embed a single string. 1536-dim (OpenAI) when configured, else 256-dim mock. */
export async function embed(text) {
  if (isReal('openai')) {
    const res = await fetch('https://api.openai.com/v1/embeddings', {
      method: 'POST',
      headers: { 'content-type': 'application/json', authorization: `Bearer ${config.openai.key}` },
      body: JSON.stringify({ model: config.openai.embeddingModel, input: String(text).slice(0, 8000) }),
    });
    if (!res.ok) throw new Error(`OpenAI embeddings error ${res.status}: ${await res.text().catch(() => '')}`);
    const data = await res.json();
    return data.data[0].embedding;
  }
  return hashEmbed(text);
}

const toPgVector = (arr) => `[${arr.join(',')}]`;
const parseVec = (v) => (Array.isArray(v) ? v : typeof v === 'string' ? JSON.parse(v) : []);

/** Split a document, embed each chunk, and persist under the tenant. */
export async function ingestDocument(tenantId, text, sourceFile = 'pasted-text') {
  const chunks = chunkText(text, { chunkSize: 900, overlap: 150 });
  const created = [];
  for (const content of chunks) {
    const embedding = await embed(content);
    if (db.mode === 'supabase' && db.supabase) {
      const { data, error } = await db.supabase
        .from('knowledge_chunks')
        .insert({ tenant_id: tenantId, content, embedding: useVectorDb() ? toPgVector(embedding) : null, source_file: sourceFile })
        .select()
        .single();
      if (error) throw new Error(`[rag.ingest] ${error.message}`);
      created.push(data);
    } else {
      created.push(await db.insert('knowledge_chunks', { tenant_id: tenantId, content, embedding, source_file: sourceFile }));
    }
  }
  return created;
}

/** Return the top-k KB chunks most relevant to `query` for this tenant. */
export async function retrieve(tenantId, query, k = 5) {
  if (!query) return [];
  const qv = await embed(query);

  if (useVectorDb() && db.mode === 'supabase' && db.supabase) {
    const { data, error } = await db.supabase.rpc('match_knowledge_chunks', {
      query_embedding: toPgVector(qv),
      match_tenant_id: tenantId,
      match_count: k,
    });
    if (error) throw new Error(`[rag.retrieve] ${error.message}`);
    return (data || []).map((r) => ({ content: r.content, source_file: r.source_file, score: r.similarity }));
  }

  // In-JS cosine over stored chunks (mock DB, or Supabase without OpenAI).
  const chunks = await db.select('knowledge_chunks', { where: { tenant_id: tenantId } });
  return chunks
    .map((c) => ({ content: c.content, source_file: c.source_file, score: cosine(qv, !isReal('openai') ? hashEmbed(c.content) : parseVec(c.embedding)) }))
    .filter((c) => c.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, k);
}

/** Convenience: list KB chunks for a tenant (for the KB manager UI). */
export async function listChunks(tenantId) {
  const rows = await db.select('knowledge_chunks', { where: { tenant_id: tenantId }, order: 'created_at', dir: 'asc' });
  return rows.map(({ embedding, ...rest }) => rest); // never ship vectors to the client
}
