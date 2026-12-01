# KishnaxAI — Inbound AI Voice Receptionist SaaS

Multi-tenant, inbound-only AI voice receptionist and appointment booking platform built for Indian SMBs (clinics, salons, coaching institutes, hospitality, and automotive).

> **Scope:** Strictly **INBOUND** call reception, verified knowledge-base Q&A, appointment booking, and human escalation. Automated outbound calling is disabled.

---

## Architecture

| Component | Stack | Role |
|---|---|---|
| **Frontend** (`app/web/`) | React 19, Vite 8, Tailwind CSS v4, Cloudflare Pages Function (`/api/*` proxy) | Marketing site, static `/demo` showcase, tenant dashboard, admin KYC console |
| **Control-Plane API** (`app/server/`) | Node.js 20+, Express, Supabase JS, Razorpay, AWS S3 (`ap-south-1`) | Auth (JWT + scrypt), multi-tenant CRUD, Gate-2 KYC, Razorpay billing/webhooks, VoiceLink watchdog |
| **Voice Pipeline** (`pipeline/`) | Python 3.12, FastAPI, Pipecat `1.17.0`, `voicelink[pipecat]` | Real-time `alaw @ 8 kHz` WebSocket media streaming, Frame-1 DPDP consent, 3-layer guardrails, post-call summaries & retention purge |
| **Database** (`supabase/`) | Supabase Postgres + `pgvector` | Multi-tenant tables, RLS, `match_knowledge_chunks` vector RPC, 730-day CDR lock & `erasure_audit` |
| **Cron Watchdog** (`infra/cloudflare-cron-worker/`) | Cloudflare Workers Cron Triggers | 12-minute keep-alive ping & daily 02:00 AM IST DPDP `/retention/purge` |

---

## Production Safety & Compliance Controls

1. **Frame-1 Bilingual DPDP Consent:** Played via `TTSSpeakFrame` before LLM turns begin, with `dpdp_consent_at` persisted on every call (plus optional Privacy / Transcript-Only mode with `call_recording: 0`).
2. **3-Layer Guardrails:** Immutable `SAFETY_POLICY` footer, deterministic `108 / 112` emergency deflection + `escalate_to_human`, and pre-TTS output filtering against medical/legal/dosage advice.
3. **Gate-2 KYC & BFSI `160`-Series Lock:** Live telephony and DID binding stay locked (`403 KYC_REQUIRED` / `403 BFSI_160_REQUIRED`) until Superadmin completes the 5-point KYC checklist (or enables `Internal Test Sandbox` for internal testing).
4. **Fail-Closed Webhooks & Billing:** Constant-time Razorpay HMAC-SHA256 verification, VoiceLink Bearer verification + `callId` validation, signed pipeline WebSocket tokens, and `JWT_SECRET` startup enforcement.
5. **Legal-Hold & 730-Day CDR Vault:** Escalated/negative calls are auto-flagged `legal_hold = true`; non-held audio deletion uses request-only admin approval with `erasure_audit` logging.

---

## Quick Local Development

### 1. Control-Plane API + Web (`app/`)
```bash
cd app
cp .env.example .env   # fill in SUPABASE_URL, SUPABASE_KEY, JWT_SECRET, etc.
npm run install:all
npm run dev            # Express (:8080) + Vite (:5173)
```

Verify keys & run smoke tests:
```bash
node scripts/check-api-keys.mjs
MOCK_MODE=1 npm run smoke
npm run build
```

### 2. Pipecat Voice Pipeline (`pipeline/`)
```bash
cd pipeline
cp .env.example .env
python3 -m venv venv
source venv/bin/activate
pip install -r requirements.txt
uvicorn backend.main:app --host 0.0.0.0 --port 8001 --reload
```

---

## Live Deployment (`voice.kishnaxai.in`)

See **[`DEPLOYMENT.md`](./DEPLOYMENT.md)** for the complete step-by-step setup across:
- **Supabase** ([`supabase/PASTE_THIS_IN_SUPABASE_SQL_EDITOR.sql`](./supabase/PASTE_THIS_IN_SUPABASE_SQL_EDITOR.sql))
- **Render** ([`render.yaml`](./render.yaml) — `kishnaxai-pipeline` & `kishnaxai-api`)
- **Cloudflare Pages** (`kishnaxai-voice` -> `https://voice.kishnaxai.in` with [`app/web/functions/api/[[path]].js`](./app/web/functions/api/%5B%5Bpath%5D%5D.js))
- **Cloudflare Cron Worker** ([`infra/cloudflare-cron-worker/`](./infra/cloudflare-cron-worker/))
- **VoiceLink Portal** (Static WebSocket Bot, DID Call Routing, Call Event API)
