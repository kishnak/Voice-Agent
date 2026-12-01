// server/routes/knowledge.js — KB manager: list / add text / upload file / delete
import { Router } from 'express';
import { db } from '../db/store.js';
import { authRequired } from '../middleware/authRequired.js';
import { loadTenant, tenantRequired } from '../middleware/tenant.js';
import { ingestDocument, listChunks, retrieve } from '../services/rag.js';
import { singleFile } from '../lib/multipart.js';

const upload = { single: () => singleFile('file', { maxBytes: 5 * 1024 * 1024 }) };
const router = Router();
router.use(authRequired, loadTenant, tenantRequired);

router.get('/', async (req, res, next) => {
  try {
    res.json({ chunks: await listChunks(req.tenant.id) });
  } catch (err) {
    next(err);
  }
});

// Test RAG Retrieval
router.post('/query', async (req, res, next) => {
  try {
    const { query } = req.body || {};
    if (!query) return res.json({ results: [] });
    const results = await retrieve(req.tenant.id, query, 3);
    res.json({ results });
  } catch (err) {
    next(err);
  }
});

// Paste text
router.post('/text', async (req, res, next) => {
  try {
    const { text, source } = req.body || {};
    if (!text || String(text).trim().length < 10) return res.status(400).json({ error: 'Provide at least a sentence of text' });
    const created = await ingestDocument(req.tenant.id, sanitize(text), source || 'pasted-text');
    res.status(201).json({ added: created.length });
  } catch (err) {
    next(err);
  }
});

// Upload a .txt / .md file (PDF/DOCX parsing is a documented extension point)
router.post('/upload', upload.single('file'), async (req, res, next) => {
  try {
    if (!req.file) return res.status(400).json({ error: 'No file uploaded' });
    const type = req.file.mimetype || '';
    if (!/text\/|markdown|octet-stream/.test(type) && !/\.(txt|md)$/i.test(req.file.originalname)) {
      return res.status(415).json({ error: 'Only .txt / .md supported in this build. For PDF/DOCX, extract text first (documented in README).' });
    }
    const text = req.file.buffer.toString('utf8');
    const created = await ingestDocument(req.tenant.id, sanitize(text), req.file.originalname);
    res.status(201).json({ added: created.length, source: req.file.originalname });
  } catch (err) {
    next(err);
  }
});

router.delete('/:id', async (req, res, next) => {
  try {
    const chunk = await db.getById('knowledge_chunks', req.params.id);
    if (!chunk || chunk.tenant_id !== req.tenant.id) return res.status(404).json({ error: 'Not found' });
    await db.remove('knowledge_chunks', req.params.id);
    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
});

// Basic prompt-injection hygiene on KB input (blueprint Part 13)
function sanitize(text) {
  return String(text)
    .replace(/ignore (all )?(previous|prior) instructions/gi, '[removed]')
    .replace(/system prompt/gi, '[removed]')
    .slice(0, 200_000);
}

export default router;
