# Voice Agent SaaS — Implementation Plan
### Multi-tenant AI Receptionist for Indian SMBs

---

## What We're Building

A production-grade, **multi-tenant AI voice receptionist platform** where Indian businesses (clinics, restaurants, coaching institutes) sign up, connect their existing phone number, upload their knowledge base, and get an AI agent live within minutes.

**Core pipeline:** `Exotel/SIP → LiveKit → Deepgram STT → Groq LLM → Deepgram TTS → Caller`

**Revenue:** ₹2,999 / ₹4,999 / ₹12,999/mo per tenant | Break-even: 1 customer

---

## Open Questions

> [!IMPORTANT]
> Please confirm before we start coding:
> 1. **Start with Vapi (fast, 2 days) or LiveKit (free, 2 weeks)?** — Recommendation: Vapi for pilot, migrate to LiveKit later
> 2. **Do you have any existing accounts?** — Supabase, Exotel, Deepgram, Groq, Cloudflare?
> 3. **Frontend framework preference?** — Next.js (recommended) or something else?
> 4. **Build order preference?** — Core agent first, or full-stack top-to-bottom?

---

## Proposed Changes

---

### Phase 1 — Project Scaffold + Core Agent (Weeks 1–2)

#### [NEW] Project structure
```
voice-agent-saas/
├── backend/          ← FastAPI (Python)
├── frontend/         ← Next.js 14
├── agent/            ← LiveKit Agent worker
├── supabase/         ← DB migrations + RLS policies
├── docker-compose.yml
└── .env.example
```

#### [NEW] `backend/main.py`
FastAPI app with:
- WebSocket endpoint for real-time audio
- Webhook handlers (Exotel call start/end)
- REST API for dashboard

#### [NEW] `agent/agent.py`
LiveKit Agent worker:
- VAD via Deepgram `endpointing` parameter
- Deepgram Nova-2 streaming STT
- Groq + Llama 3.3 70B with tool calling
- Deepgram Aura TTS
- Single hardcoded tenant → make one full call work

#### [NEW] `agent/tools.py`
LLM tool definitions:
- `book_appointment(date, time, service, caller_name, caller_phone)`
- `send_sms(phone, message)`
- `send_email(email, subject, body)`
- `escalate_to_human()`
- `lookup_contact(phone)`

---

### Phase 2 — Multi-Tenancy + Database (Weeks 3–4)

#### [NEW] `supabase/migrations/001_schema.sql`
Full database schema:

```sql
tenants (id, name, slug, owner_id, phone_number, sip_uri, plan, minutes_used, minutes_limit)
knowledge_chunks (id, tenant_id, content, embedding vector(1536), source_file)
calls (id, tenant_id, caller_number, duration_sec, recording_url, transcript, summary, sentiment, escalated)
contacts (id, tenant_id, phone, name, email, notes, last_called)
appointments (id, tenant_id, contact_id, call_id, datetime, service, status, cal_event_id)
usage_logs (id, tenant_id, call_id, minutes, cost_inr, billed_at)
```

#### [NEW] `supabase/migrations/002_rls.sql`
Row Level Security on ALL tables — tenant isolation enforced at DB level.

#### [NEW] `backend/rag.py`
RAG pipeline:
- File upload → chunk (500 tokens, 50 overlap) → embed → store in pgvector
- Per-call: embed user message → vector similarity search (tenant-scoped) → inject top 5 chunks into system prompt

#### [NEW] `agent/prompt_builder.py`
Dynamic system prompt injection per call:
```
You are {agent_name}, receptionist at {business_name}.
{rag_context}   ← top 5 relevant KB chunks
Language: {primary_language}
Hours: {hours}
...
```

---

### Phase 3 — SIP / Telephony + Number Portability (Week 5)

#### [NEW] `backend/telephony.py`
- Exotel SIP endpoint provisioning (new number)
- SIP trunking config for existing business numbers
- Call forwarding webhook handler
- Escalation / transfer back to human

**Number portability flow:**
```
Option A (SIP Trunk):  Business telecom → SIP URI → LiveKit
Option B (Forward):    Business number forward unanswered → Exotel number → LiveKit
Option C (Overlay):    New virtual number published on GMB/website
```

---

### Phase 4 — Call Recording + Post-Call Pipeline (Week 6)

#### [NEW] `backend/post_call.py`
```python
# Triggered by Exotel webhook on call end
async def handle_call_end(call_id, tenant_id, recording_url):
    audio = await download_audio(recording_url)
    r2_path = f"{tenant_id}/{year}/{month}/{call_id}.mp3"
    r2_url = await r2.upload(r2_path, audio)
    transcript = await deepgram.transcribe(audio)
    summary = await groq.summarize(transcript)
    sentiment = await groq.sentiment(transcript)
    await supabase.save_call(...)
    await resend.email_summary_to_owner(...)
```

#### [NEW] `backend/retention.py`
- Cron job: auto-delete recordings after tenant-set policy (30/60/90/180 days)
- DPDP Act 2023 compliance
- Consent IVR message: "This call may be recorded for quality purposes"

**Storage path:** `/{tenant_id}/{year}/{month}/{call_id}.mp3` on Cloudflare R2

---

### Phase 5 — Tenant Dashboard Frontend (Weeks 7–8)

#### [NEW] `frontend/` — Next.js 14 app

Pages:
- `/dashboard` — live call status, call log table, analytics
- `/calls/[id]` — transcript viewer + recording playback
- `/knowledge-base` — upload PDF/TXT/DOCX, manage chunks
- `/settings` — agent name, voice, language, escalation number
- `/billing` — plan, minutes used, invoices
- `/onboarding` — 5-step self-serve setup wizard

Components:
- Call log table (date, caller, duration, resolved/escalated, play button)
- Analytics charts (calls handled, resolution rate, busiest hours)
- KB uploader with chunking progress
- Live call status indicator (green dot = agent active)

---

### Phase 6 — Billing + Onboarding (Week 9)

#### [NEW] `backend/billing.py`
- Razorpay subscription plans (₹2,999 / ₹4,999 / ₹12,999)
- Usage metering — increment `minutes_used` per call
- Overage billing: ₹15/min above plan limit
- 80% usage alert → email warning to tenant
- Webhook: subscription activated → tenant created in DB

#### [NEW] `frontend/app/onboarding/` — 5-step wizard
```
Step 1: Sign up (Supabase Auth)
Step 2: Business info (name, type, hours, language)
Step 3: Knowledge base upload
Step 4: Phone number (new via Exotel OR connect existing via SIP)
Step 5: Test call → Go Live toggle
```

---

### Phase 7 — Launch Prep (Week 10)

- 3 pilot businesses (clinic, restaurant, coaching institute)
- End-to-end QA on all call flows
- DPDP compliance audit
- Admin dashboard (your view): all tenants, usage, revenue, system health
- Sentiment alerts: if caller sentiment = angry → instant WhatsApp to owner (MSG91)

---

## Tech Stack Summary

| Layer | Tool | Cost |
|---|---|---|
| Telephony | Exotel (SIP) | Pay-per-use ~₹0.75/min |
| Voice orchestration | LiveKit Agents (open source) | Free |
| STT | Deepgram Nova-2 | \$200 free credit |
| LLM | Groq + Llama 3.3 70B | Free tier |
| TTS | Deepgram Aura | Included in credit |
| Database | Supabase (Postgres + pgvector) | Free tier |
| Auth | Supabase Auth | Free |
| Storage | Cloudflare R2 | 10GB free/mo |
| Email | Resend | 3K/mo free |
| SMS/WhatsApp | MSG91 | Trial credits |
| Calendar | Cal.com (self-hosted) | Free |
| Backend | FastAPI + Railway | Free tier |
| Frontend | Next.js + Vercel | Free |
| Payments | Razorpay | 2% per txn |
| **Total launch cost** | | **≈ ₹0** |

---

## Verification Plan

### Automated Tests
```bash
# Unit tests
pytest backend/tests/

# Agent integration test (make a real test call)
python agent/test_call.py --tenant=test --number=+91XXXXXXXXXX

# RAG retrieval test
python backend/tests/test_rag.py
```

### Manual Verification (per phase)
- **Phase 1:** Make one real call, hear AI respond — end-to-end working
- **Phase 2:** Sign up as 2 different tenants, verify data isolation (RLS)
- **Phase 3:** Test SIP forwarding from a real Airtel/Jio number
- **Phase 4:** After call ends, verify recording in R2 + email received
- **Phase 5:** Dashboard shows correct call logs per tenant
- **Phase 6:** Razorpay subscription → tenant created → billing metered
- **Phase 7:** Pilot with 3 real businesses

---

## Cost at Scale (per tenant, Growth Plan)

| Component | Per min | 500 min/mo |
|---|---|---|
| Exotel | ₹0.75 | ₹375 |
| Deepgram STT | ₹0.35 | ₹175 |
| Groq LLM | ₹0.10 | ₹50 |
| Deepgram TTS | ₹0.40 | ₹200 |
| R2 + misc | — | ₹20 |
| **Total infra** | | **~₹820/mo** |
| **You charge** | | **₹4,999/mo** |
| **Gross profit** | | **₹4,179/mo (~83%)** |

> **Break-even = 1 customer.** At 10 customers: ~₹40K/mo. At 50: ~₹2L/mo.
