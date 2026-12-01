# Voice Agent SaaS

A multi-tenant **AI voice-agent platform** — businesses sign up, connect a phone number, upload a knowledge base, and get an AI receptionist that answers calls, books appointments, sends SMS/email, and escalates to a human. Monthly subscription + per-minute overage billing.

Built as a sub-product of **GrowthAI** (sells to the leads GrowthAI generates). Stack matches GrowthAI: **Express + React/Vite + Supabase + Groq**.

> Full spec: [`../extracted_files/voice-agent-saas-blueprint.md`](../extracted_files/voice-agent-saas-blueprint.md)

---

## ✨ Runs with zero setup (MOCK_MODE)

Every external provider (Groq, Deepgram, Exotel/Twilio, Cal.com, MSG91, Resend, Razorpay, Cloudflare R2, Supabase) has **two code paths**:

- **Real** — used automatically when that provider's API key is present in `.env`.
- **Mock** — an in-memory / simulated implementation used when the key is missing.

So the whole thing boots and is fully clickable offline. Add keys one at a time to light up real providers — no code changes.

The browser **Test Call** console drives the *real* agent engine: your typed (or spoken, via the browser mic) message is the STT transcript, it runs RAG over the tenant's knowledge base, calls Groq (or the mock LLM) with tool-calling, executes tools (booking, SMS, email, escalate), and speaks the reply back with the browser's speech synthesis.

---

## Quick start

```bash
cd "Voice Agent/app"

# 1. install (root = server, web = frontend)
npm run install:all

# 2. (optional) configure providers — skip to stay in mock mode
cp .env.example .env

# 3. run backend + frontend together
npm run dev
```

- Frontend: http://localhost:5173
- API:      http://localhost:8080/api

A demo tenant is seeded automatically in mock mode:

```
email:    demo@apollodental.in
password: demo1234
```

Or click **"Create account"** to onboard a fresh business through the 6-step wizard.

### Production build

```bash
npm run build      # builds the React app into web/dist
npm start          # Express serves the API + the built frontend on PORT (default 8080)
```

### Smoke test (no browser)

```bash
npm run smoke      # boots the API in mock mode and drives signup → onboard → call → billing
```

---

## Architecture

```
Caller ─▶ Telephony (Exotel/Twilio)  ─▶  Voice gateway ─▶  STT (Deepgram)
                                                                │
                                                                ▼
        TTS (Deepgram Aura) ◀── Agent engine (Groq Llama 3.3 + tools) ◀── RAG (pgvector)
                                                                │
                       tools: book_appointment · send_sms · send_email · lookup · escalate
                                                                │
                                        Post-call: recording→R2, transcript+summary→DB, email owner
```

| Layer | Real provider | Mock behaviour |
|---|---|---|
| Telephony | Exotel / Twilio | in-memory number provisioning, webhook simulation |
| STT | Deepgram Nova-2 | typed/spoken text used verbatim |
| LLM | Groq Llama 3.3 70B (OpenAI-compatible) | rule-based responder that still calls tools |
| TTS | Deepgram Aura / ElevenLabs | browser SpeechSynthesis |
| RAG | Supabase pgvector + OpenAI embeddings | hashed bag-of-words vectors + cosine search |
| DB / Auth | Supabase (Postgres) | in-memory store, JWT auth |
| Storage | Cloudflare R2 | simulated signed URLs |
| Appointments / SMS / Email / Pay | Cal.com / MSG91 / Resend / Razorpay | logged simulations |

## Project layout

```
app/
├── server/           Express API
│   ├── config.js         env + per-provider mock detection + plans
│   ├── db/               store.js (Supabase|mock) · schema.sql · mockData.js · seed.js
│   ├── lib/              auth (JWT + scrypt) · ids · text utils
│   ├── services/         llm · stt · tts · rag · telephony · integrations/*
│   ├── agent/            prompt · tools · engine (the call loop)
│   ├── routes/           auth · tenants · knowledge · calls · contacts ·
│   │                     appointments · billing · telephony(webhooks) · admin
│   └── index.js          app entry
└── web/              React + Vite dashboard
    └── src/pages/        Landing · Auth · Onboarding · Dashboard · Calls ·
                          TestCall · Knowledge · Appointments · Contacts · Settings · Billing · Admin
```

## Going to production

1. Create a Supabase project; run `server/db/schema.sql` in the SQL editor (creates tables, RLS, pgvector).
2. Set `SUPABASE_URL` / `SUPABASE_KEY` in `.env` — the app switches from the in-memory store to Postgres.
3. Add provider keys as you activate them (Groq → real brain, Deepgram → real speech, Exotel/Twilio → real calls, etc.).
4. Point your Exotel/Twilio number's voice webhook at `POST {PUBLIC_BASE_URL}/api/telephony/incoming`.
5. `npm run build && npm start` behind HTTPS.

Security notes (see blueprint Part 13): RLS on every table, signed R2 URLs, webhook HMAC verification, DPDP consent IVR, KB input sanitization — scaffolded in code and documented inline.
