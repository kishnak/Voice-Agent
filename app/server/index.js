// server/index.js — Express app entry
import reception from './routes/reception.js';
import { receiveMeta,verifyMeta,startWorker } from './services/channels.js';
import express from 'express';
import cors from 'cors';
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { config, modeSummary, assertSecureConfig } from './config.js';
import { seedIfEmpty } from './db/mockData.js';
import { notFound, errorHandler } from './middleware/errorHandler.js';

import authRoutes from './routes/auth.js';
import tenantRoutes from './routes/tenants.js';
import dashboardRoutes from './routes/dashboard.js';
import callRoutes from './routes/calls.js';
import knowledgeRoutes from './routes/knowledge.js';
import contactRoutes from './routes/contacts.js';
import appointmentRoutes from './routes/appointments.js';
import billingRoutes, { razorpayWebhookHandler } from './routes/billing.js';
import adminRoutes from './routes/admin.js';
import telephonyRoutes from './routes/telephony.js';
import ttsRoutes from './routes/tts.js';
import { startWatchdog, getTelephonyHealth, runWatchdogCheck } from './services/watchdog.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

export async function createApp() {
  assertSecureConfig();
  await seedIfEmpty(); // demo data in mock mode only

  const app = express();
  app.set('trust proxy', 1);
  app.use(
    cors({
      origin: (origin, cb) => {
        if (!origin || !config.isProd) return cb(null, true);
        if (config.allowedOrigins.includes(origin)) return cb(null, true);
        return cb(new Error('Origin not allowed by CORS'));
      },
      credentials: true,
    })
  );
  app.use(
    express.json({
      limit: '2mb',
      verify: (req, _res, buf) => {
        req.rawBody = buf;
      },
    })
  );
  app.use(express.urlencoded({ extended: true }));

  const mode = modeSummary();
  app.get('/api/health', (req, res) => res.json({ ok: true, mode, time: new Date().toISOString() }));
  app.get('/api/health/telephony', async (req, res) => {
    const h = getTelephonyHealth().checkedAt ? getTelephonyHealth() : await runWatchdogCheck();
    res.json({ ok: !h.degraded, ...h });
  });

  // Razorpay server-to-server webhook (rawBody HMAC checked, no user JWT)
  app.post('/api/webhooks/razorpay', razorpayWebhookHandler);

  app.get('/api/webhooks/whatsapp',verifyMeta);
  app.post('/api/webhooks/whatsapp',receiveMeta);
  app.use('/api/reception',reception);
  app.use('/api/auth', authRoutes);
  app.use('/api/tenants', tenantRoutes);
  app.use('/api/dashboard', dashboardRoutes);
  app.use('/api/calls', callRoutes);
  app.use('/api/knowledge', knowledgeRoutes);
  app.use('/api/contacts', contactRoutes);
  app.use('/api/appointments', appointmentRoutes);
  app.use('/api/billing', billingRoutes);
  app.use('/api/admin', adminRoutes);
  app.use('/api/telephony', telephonyRoutes);
  app.use('/api/tts', ttsRoutes);

  // Serve the built frontend in production (single-service deploy), or JSON status on API-only hosts (Render).
  const dist = path.join(__dirname, '..', 'web', 'dist');
  if (fs.existsSync(dist)) {
    app.use(express.static(dist));
    app.get(/^(?!\/api).*/, (req, res) => res.sendFile(path.join(dist, 'index.html')));
  } else {
    app.get('/', (req, res) =>
      res.json({
        ok: true,
        service: 'kishnaxai-api',
        health: '/api/health',
        telephonyHealth: '/api/health/telephony',
      })
    );
  }

  app.use('/api', notFound);
  app.use(errorHandler);
  return app;
}

// Start unless imported (e.g., by the smoke test).
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const app = await createApp();
  startWatchdog();
  startWorker();
  const mode = modeSummary();
  app.listen(config.port, () => {
    console.log(`\n🎙️  KishnaxAI Voice Agent server → http://localhost:${config.port}`);
    console.log(`    Database: ${mode.database}${mode.mockMode ? '  (MOCK MODE — no external keys; add them to .env to go live)' : ''}`);
    if (mode.real.length) console.log(`    Live providers: ${mode.real.join(', ')}`);
    if (mode.mock.length) console.log(`    Mocked providers: ${mode.mock.join(', ')}`);
  });
}
