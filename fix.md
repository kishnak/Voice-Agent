# KishnaxAI — Production Debug & Compliance Fix Checklist (`fix.md`)

> **Scope:** Strictly **INBOUND** AI Voice Receptionist & Appointment Booking (Outbound remains disabled; future reference in `outbond/mandetory_clauses.md`).
> **Entity (Public Display):** `KishnaxAI (MSME Registered)` — **Prayagraj, Uttar Pradesh, India** *(hide exact Udyam ID and residential street address from public pages until GSTIN / DUNS / business mailing address are ready)*.
> **Upstream Telco:** Elision Technologies / VoiceLink (`Pay As You Go`, ₹0.25/min inbound @ 60s pulse, ₹99/channel, ₹299/DID, `auto_renew=1`).
> **Note:** Pricing & COGS tiers below are locked from **Pricing Chat (28 Nov 2026 / Step 179)** — `GST-Unregistered` (`KishnaxAI (MSME Registered)`), India-resident AI baseline (Sarvam AI + Azure `centralindia` / Vertex `asia-south1`).

---

## P0 — Critical Security, Revenue & Legal Blockers

### 1. Billing & Top-Up Bypass Fixes (`app/server/routes/billing.js`)
- [x] **Fix `POST /api/billing/confirm` (lines 70–81):** Require `razorpay_order_id`, `razorpay_payment_id`, and `razorpay_signature`. Verify HMAC SHA256 (`crypto.createHmac('sha256', config.razorpay.keySecret)`) using `crypto.timingSafeEqual` against `"${orderId}|${paymentId}"` before upgrading `plan` or `minutes_limit`. Reject with `400/403` outside explicit local mock dev mode.
- [x] **Fix `POST /api/billing/topup` (lines 38–55):** Currently credits `carrier_balance` blindly from `req.body.amount`. Require Razorpay checkout order creation + HMAC signature verification (same flow as `/checkout` + `/confirm`) or remove client self-topup endpoint.
- [x] **Implement Razorpay Server Webhook (`POST /api/webhooks/razorpay`):** Verify `X-Razorpay-Signature` header (`payment.captured`) with idempotency tracking (`invoices.razorpay_payment_id` unique constraint) so dropped frontend redirects don't lose paid upgrades and replay attacks are blocked.

### 2. Fail-Closed Webhooks, Auth & FastAPI Lock (`pipeline/ & app/server/`)
- [x] **Fix Fail-Open Signature Verifiers:**
  - `pipeline/backend/telephony.py` (lines 8–9, 16–17): Remove `if not token or not signature: return True`. Return `False` unless `APP_ENV == "local_dev" and MOCK_MODE == "true"`.
  - `pipeline/backend/billing.py` (line 28): Remove fallback `return True`. Return `False` if `RAZORPAY_WEBHOOK_SECRET`, `signature`, or Razorpay client is missing in non-dev mode.
  - `app/server/services/telephony.js` (line 45): Remove unconditional `return true`; fail closed unless `MOCK_MODE === 'true' && !isProd`.
- [x] **Add VoiceLink Static-Header Webhook Verification:** Since VoiceLink has no HMAC signing in `/docs/api.json`, configure Call Event API (`header1: Authorization`) and verify `Authorization: Bearer <VOICELINK_WEBHOOK_SECRET>` in constant time (`hmac.compare_digest` / `crypto.timingSafeEqual`) PLUS validate `callerId` (our DID) and active `callId` in Supabase.
- [x] **Lock `pipeline/backend/main.py` (lines 21–72):**
  - Require signed token (`?token=...` or `Authorization`) on `WS /ws/call/*` and `WS /v1/voicelink/ws`.
  - Require `X-Internal-Secret` (`hmac.compare_digest`) on `POST /retention/purge`.
  - Replace `allow_origins=["*"]` with explicit allowed frontend/backend origins.
- [x] **Fail-Fast `JWT_SECRET` (`app/server/config.js` line 79):** On server startup, throw an Error and exit if `config.isProd || isReal('supabase')` and `JWT_SECRET` is empty, equals `'dev-insecure-secret-change-me'`, or `< 32` characters.

### 3. Lock Ad/Sales Demo Page as Static Frontend (Zero Backend Endpoints) (`app/web/src/App.jsx`, `calls.js`)
- [x] **Remove Open Demo Auto-Login (`App.jsx` lines 42–64):** Stop `DemoOrProtected` from auto-logging every anonymous internet visitor into mutable `demo@apollodental.in` or triggering any backend/LLM/telephony endpoints (`calls.js`).
- [x] **Pure Frontend Static Showcase Page (`/app/test` or `/demo` guest view):**
  - Keep the Apollo Dental visual layout as a **100% client-side reference showcase page with ZERO backend API endpoints connected** (no calls to Supabase, Groq, Deepgram, Sarvam, WhatsApp, SMS, or Cal.com). All sample clinic/salon call recordings (`audio` files) and transcript animations run statically in frontend state, plus a **"Book 10-Min Live Custom Demo"** CTA.
  - Lock actual `/calls/simulate/*` testing strictly behind **authenticated customer login** (`Protected` wrapper) with quota caps for testing 2–3 random real test accounts.

### 4. Entity Identity, Address Privacy & Companies Act §453 Compliance
- [x] **Remove `"KishnaxAI Technologies Pvt. Ltd."`** across `Landing.jsx` (line 1079), `PrivacyPolicy.jsx` (lines 42, 89), `TermsOfService.jsx`, `Billing.jsx`, emails, and invoice templates.
- [x] **Use Clean Masked Entity & City-Only Public Address:**
  - Public Website Footers & UI (`Landing.jsx`, `PricingPage.jsx`, `ComparePage.jsx`, `TermsOfService.jsx`, `PrivacyPolicy.jsx`): Display **`KishnaxAI (MSME Registered)`** — do **not** show exact `: UDYAM-UP-03-0151139)` publicly until GSTIN/CIN/DUNS ("both numbers") are finalized.
  - Location Display: Show **`Prayagraj, Uttar Pradesh, India`** across public pages — **do not expose personal residential street address (`93/44 Naya Pura...`)**. *(Action before scale: attach a virtual/coworking business mailing address in Prayagraj for statutory Grievance Officer notices & GST registration.)*

### 5. India Data Residency & DPDP Act 2023 Compliance (`PrivacyPolicy.jsx`, `CompliancePage.jsx`, `fallback_chain.py`)
- [x] **Remove False Sovereignty Claim (`PrivacyPolicy.jsx` lines 64–67, `CompliancePage.jsx` lines 192–194):** Do NOT claim *"exclusively Mumbai AWS ap-south-1 / zero cross-border transfer"* while US APIs (Groq, Deepgram, OpenAI, ElevenLabs, Resend, global R2) are active.
- [x] **Architecture Decision — 100% India-Hosted Stack (Recommended Option):**
  - Replace US STT/TTS with **Sarvam AI** (`saaras` / `bulbul` — India DPDP & ISO 20001 compliant) or **AWS Transcribe/Polly Mumbai (`ap-south-1`)** / **Azure Speech Central India (`centralindia`)**.
  - Replace US Groq/OpenAI LLM & Embeddings with India-resident inference: **Sarvam AI (`sarvam-m` at `https://api.sarvam.ai/v1`)**, **GCP Vertex AI (`asia-south1` Mumbai Gemini)**, **Azure OpenAI (`centralindia` Pune)**, **AWS Bedrock (`ap-south-1` Mumbai)**, or Indian GPU cloud (**E2E Networks TIR / Krutrim**).
  - Pin **Supabase** to **AWS Mumbai (`ap-south-1`)**, audio storage to **AWS S3 Mumbai (`ap-south-1`)** (instead of Cloudflare R2 `region: 'auto'`), email alerts to **AWS SES Mumbai (`ap-south-1`)** + **MSG91** (India) for WhatsApp/SMS, and keep calendar booking inside local Mumbai DB + ICS/Cal.com self-hosted in Mumbai.
  - Only advertise *"100% India Data Processing & Storage"* once EVERY active provider in `.env` uses Indian endpoints! Otherwise, explicitly disclose encrypted TLS sub-processors + ZDR in `PrivacyPolicy.jsx`.

---

## P0 — VoiceLink Pipeline, Cost Bugs & Strict Guardrails

### 6. Fix Silent ElevenLabs Cost Drain (`pipeline/agent/fallback_chain.py`)
- [x] **Fix `get_tts()` Priority Bug (lines 52–64):** Move `if deepgram_key:` (or primary **Sarvam AI**) BEFORE `if elevenlabs_key:`. Currently `if elevenlabs_key:` executes first even for English calls, burning ~₹4.70/min instead of ~₹0.30/min! Reserve ElevenLabs strictly for emergency fallback or explicit custom-cloned `el_*` tenant voices.
- [x] **Enforce Hard Quota Block:** In `app/server/agent/engine.js` (`startCall`), `app/server/routes/telephony.js`, and `pipeline/backend/main.py`, reject/deflect calls when `minutes_used >= minutes_limit` (unless tenant opted into metered overage).

### 7. VoiceLink + Pipecat Inbound Integration (`pipeline/`, `app/server/`)
- [x] **Install Real Dependencies:** Add `pipecat-ai` and `voicelink[pipecat]` to `pipeline/requirements.txt` and `package.json`: add `@aws-sdk/client-s3` + `@aws-sdk/s3-request-presigner` to `app/package.json`.
- [x] **Support BOTH VoiceLink Inbound Routing Modes:**
  - **Immediate Launch (Static WebSocket Bot):** Provision bots via `POST /v1/websocket-bot/create` with **`websocket_api: 0` (OFF — NEVER 1)**, **`audio_format: "alaw"` (8 kHz)**, **`for_inbound_call: 3`**, and **`for_outbound_call: 4` (`Only answer`)** in `/v1/call-routing/create`. Resolve tenant dynamically from VoiceLink's `start.start.to` DID (or query param) in `pipeline/backend/main.py` — **remove hardcoded `"Apollo Dental Clinic"`**!
  - **Dynamic Future Hook:** Expose `POST /v1/voicelink/inbound_call` returning `{ ws_url, webhook_url }` (using `callerId` = our VoiceLink DID, `customerNumber` = caller) + `POST /v1/voicelink/call_status` once VoiceLink enables dynamic routing on our account.
- [x] **Wire Real Tools, Summaries & Vector RAG:**
  - Bind `get_tools_schema()` and `execute_tool()` to `GroqLLMService` / India LLM in `pipeline/agent/agent.py`, and invoke `post_call.handle_call_end()` after `runner.run(task)`.
  - Implement real Supabase + Cal.com booking writes in `pipeline/agent/tools.py`.
  - Fix `pipeline/backend/rag.py` line 26 to run real embedding similarity via unified Postgres RPC (`match_knowledge_chunks`) instead of `.limit(top_k)` blind fetch.
  - Implement real MSG91 WhatsApp API calls in `app/server/services/integrations/msg91.js` (line 18 stub) and real R2/S3 uploads in `post_call.py` & `r2.js` (remove `mock://recordings/...` hardcode in `engine.js` line 181).
- [x] **Universal Raw Multi-Tenant Customer Backend (For 2–3 Random Test Customers):**
  - Keep customer onboarding, agent config, prompts, and call handling **100% raw & tenant-agnostic** (strictly reading `tenant.business_name`, `hours`, `agent_name`, and uploaded `knowledge_chunks` — zero hardcoded clinic text anywhere in `main.py`, `agent.py`, `prompt_builder.py`, or `tools.py`).
  - Keep the Ad/Sales Demo showcase on its own **static frontend route with zero backend endpoints**, while logging in as 2–3 different test customers (e.g., Clinic, Salon, Coaching) to verify live multi-tenant isolation & VoiceLink phone calls. Optionally keep a manual **"Load Sample Preset"** button in Dashboard/Onboarding (without antibiotics/clinical wording) and a Superadmin **"Internal Test Sandbox"** flag in `Admin.jsx` so you can test those 2–3 accounts cleanly without weakening public KYC gates.

### 8. Mandatory Programmatic DPDP Consent (`pipeline/agent/agent.py`)
- [x] **Frame-1 Spoken Consent:** In `pipeline/agent/agent.py`, programmatically queue bilingual consent (`TTSSpeakFrame` / synthesized audio) immediately upon `StartFrame` BEFORE LLM turns begin:
  > Hindi + English: *"Namaste, yeh call appointment booking aur quality ke liye record ki jaa rahi hai / ki ja sakti hai. Sehmat na hone par aap call kaat sakte hain. This call may be recorded for booking and quality."*
- [x] **Consent Audit Timestamp:** Store `dpdp_consent_at` (`TIMESTAMPTZ`) on every `calls` row. (Also support tenant toggle for **Transcript-Only / No Audio Recording mode** via VoiceLink `call_recording: 0` if clinics prefer CallMeddy-style low-risk mode — while still locking CDR metadata for 2 years!)

### 9. 3-Layer Inbound Reception + Booking ONLY Guardrails (`prompt_builder.py`, `prompt.js`, `agent.py`, `engine.js`)
- [x] **Layer 1 — Immutable `SAFETY_POLICY` Footer:** Append *after* tenant prompt/KB so tenant custom instructions cannot override it: strictly restrict to greeting, verified KB facts (timings/fees/address), capturing caller info, and booking/rescheduling appointments. Ban medical diagnoses, tablets, dosages, legal, or financial advice.
- [x] **Layer 2 — Emergency Deflection:** Detect cardiac/bleeding/breathing/accident/poisoning emergencies -> instruct caller immediately to dial **108 / 112** or visit nearest hospital ER + trigger `escalate_to_human`.
- [x] **Layer 3 — Post-LLM Output Filter:** Deterministic regex/keyword check right before TTS (`mg`, `tablet`, `capsule`, `antibiotic`, `syrup`, `dosage`, `paracetamol`, `ibuprofen`, `amoxicillin`, `prescribe`, `diagnosis`, etc.). Block & speak safe deflection if triggered. Clean antibiotic/prescription wording from `tenants.js` seed data (line 144).
- [x] *Cross-reference:* Verify against all scenarios in `testcase.md`.

---

## P1 — KYC Gate, Schema Unification, BYOC Manual, Outage Handling & Erasure Vault

### 10. Unify SQL Schemas (`app/server/db/schema.sql` & `supabase/migrations/001_schema.sql`)
- [x] Merge into one canonical schema: standardize `business_name` / `business_hours` (or alias views), include `invoices`, `events`, `usage_logs`, add missing `tenants` PATCH columns (`speech_pace`, `interruption_sensitivity`, `multilingual_mode`, `hindi_model`, `english_model`, `regional_model`, `code_switch_sensitivity`, `carrier_balance`), standardize one vector RPC (`match_knowledge_chunks`), and add new KYC/hold/reseller columns (`voicelink_client_id`, `voicelink_did_id`, `public_business_number`, `legal_hold`, `dpdp_consent_at`, `deleted_audio_at`).

### 11. Mandatory Business KYC & Active Admin Audit Manual (`tenants.js`, `admin.js`, `Admin.jsx`, `Onboarding.jsx`)
- [x] **Two-Gate Access:** Gate 1 (self-serve signup -> KB -> account preview). Gate 2 (live telephony & DID binding) locked until KYC approved + paid plan active (plus optional Admin `"Internal Test Sandbox"` flag exclusively for founder test accounts).
- [x] **Collect Verification Docs:** Authorized Person PAN + Aadhaar/DigiLocker ID + mobile OTP, Business Proof (GST / Udyam / Clinical Registration / Shop & Est.), Live Business Website URL, Google Business Profile link, Public Privacy Policy URL, Signed Click-Wrap Inbound-Only AUP + Indemnity + *"Appointment Desk Only / No Clinical Advice"* (`accepted_aup_at`), BFSI check (`bfsi_160_verified`).
- [x] **Active KYC Verification Manual / Checklist Inside `Admin.jsx`:** Build a mandatory interactive **KYC Audit Reminder Checklist** directly inside the Admin tenant review drawer (all 5 items ticked by Superadmin before the **"Approve KYC"** button enables):
  1. `[x] Identity Verified:` Signatory PAN + Aadhaar / DigiLocker + mobile OTP matched.
  2. `[x] Business Legitimacy:` Valid GST / Udyam / Clinical Est. / Shop & Est. proof checked.
  3. `[x] Public Digital Presence:` Live Website + Google Business Profile + accessible Privacy Policy URL verified.
  4. `[x] Legal Shield Signed:` Click-wrap Inbound-Only AUP + Fraud Indemnity + "No Medical/Legal Advice" accepted.
  5. `[x] Sector Check (BFSI):` Confirm non-BFSI OR verified DLT `160`-series approval before unlocking telephony.
- [x] **Enforce on API:** Block `POST /api/tenants/me/live` (`is_live=true`) and `POST /api/tenants/me/phone` (`403 KYC_REQUIRED`) until Admin approves `kyc_status === 'approved'` in `Admin.jsx`. Block BFSI/Finance businesses unless mapped to approved `DLT 160` series (`POST /v1/reseller/did-purchase-request`).

### 12. BYOC Call Forwarding Manual, Anti-Loop & Reseller Auto-Release
- [x] **Onboarding & `Settings.jsx` ("Phone & Forwarding" Tab):** Make Conditional Call Forwarding (BYOC) #1 default. Label VoiceLink DID internally as **"AI Forwarding Bridge Number"** (do not print on clinic signage/Google Maps).
- [x] **Built-In Operator Instructions & Owner FAQs:** Include clear carrier dial & cancel manuals in both Tenant Login (`Settings.jsx` / `Onboarding.jsx`) AND Owner FAQs (`HowItWorksPage.jsx`):
  - Conditional codes: No Answer `*61*<DID>#`, Busy `*67*<DID>#`, Unreachable `*62*<DID>#` (plus carrier-specific Airtel/Jio/Vi/BSNL notes & disable `##002#` / `##61#` / `##67#` / `##62#`). Explicitly warn **NEVER** to use `*21*` Unconditional Forward if `escalation_number` points to the same phone!
- [x] **Anti-Loop Validation:** Reject saving `escalation_number === public_business_number` or `=== phone_number` in `tenants.js`.
- [x] **Churn Auto-Release Guard (`auto_renew = 1` protection):** When a tenant cancels or expires, automatically call `POST /v1/reseller/did/release` and `POST /v1/reseller/channel/release` (`release_mode: 2` or `1`) so VoiceLink does not auto-renew ₹299 + ₹99/mo indefinitely. Also keep VoiceLink portal credentials hidden (`wallet_bypass: 1`, Step 5 permissions stripped) so end-clients only ever log into KishnaxAI.

### 13. Wallet Balance Alert, Carrier Outage Monitor & Support Hours (`Layout.jsx`, `Dashboard.jsx`, `TermsOfService.jsx`, `PricingPage.jsx`)
- [x] **Reseller Wallet Watchdog:** Scheduled background check polling `GET /v1/reseller/profile`; trigger urgent Admin Email/WhatsApp alert when `wallet.balance < ₹1,500` (giving lead time before all clients go dark, since min Razorpay top-up is ₹5,000 + fees = ₹6,077).
- [x] **Telephony Health & Outage Banner:** Poll VoiceLink API health, recent webhook failure rate (`callStatus: "failed"`), and `/v1/websocket-management/list` every 60s–2m. Expose `GET /api/health/telephony`. Show clean status in Tenant Dashboard **conditionally when degraded** (*"Upstream Telecom Carrier Degradation — Calls redirecting / instant missed-call WhatsApp alerts active"*).
- [x] **Terms, Zero-SLA Policy, Jurisdiction & Support Hours Updates (`TermsOfService.jsx`, `Landing.jsx`, `PricingPage.jsx`, `ContactPage.jsx`):**
  - Remove **ALL `%` uptime SLA numbers and `"Financial Guarantee"` claims everywhere** — including `Landing.jsx`, `PricingPage.jsx`, `ComparePage.jsx`, `Billing.jsx`, AND `TermsOfService.jsx` (do **not** show even `97%` anywhere, so customers cannot raise unnecessary SLA/refund claims). State simply in `TermsOfService.jsx`: *"Software platform is provided on an 'as-is / best-effort' basis subject to underlying licensed telecom carrier network availability, scheduled maintenance, and Force Majeure, with zero uptime refund or penalty liability"*, plus **3-month fee liability cap**.
  - State clearly: **AI call reception runs 24x7 automated**; **Human Customer Support operates Mon–Fri 9:00 AM – 7:00 PM IST**, with **off-day / weekend response SLA within 24 hours**.
  - Set client dispute jurisdiction exclusively to **Prayagraj, Uttar Pradesh**.

### 14. Legal-Hold Vault & Request-Only Deletion (`retention.py`, `r2.js`, `calls.js`)
- [x] **Immediate Recording Sync:** Pull VoiceLink `recordingUrl` into our Mumbai S3 / R2 bucket immediately via post-call webhook (`post_call.py`) BEFORE VoiceLink's 30-day cloud purge!
- [x] **Request-Only Deletion Workflow:** Never expose hard-delete to tenants. Create `deletion_requests` table (`id`, `tenant_id`, `call_id`, `reason`, `status`, `reviewed_by`, `reviewed_at`) + `legal_hold BOOLEAN DEFAULT false` on `calls` (auto-flag `true` when `escalated=true` or `sentiment='negative'`).
- [x] **2-Year Immutable CDR Lock (`Schedule 3 §1.10` + `DPDP §8(7) & §17(1)(a),(c)`):** Keep CDR metadata + `dpdp_consent_at` immutable for **730 days**. When Admin approves an erasure request (`legal_hold === false`), fix `retention.py` & `r2.js` to execute actual object deletion (`DeleteObjectCommand` / `s3.delete_object`) + PII scrub + immutable `erasure_audit` log.

---

## P2 — LOCKED PRICING SPEC (28 Nov 2026 — India-Resident COGS & GST-Unregistered)
- [x] Sync final Starter (`₹2,999` / `300m` / `1 ch` / `1 Bridge DID`), Growth (`₹4,999` / `800m` / `2 ch` / `1 DID`), Agency (`₹12,999` / `2,000m` cap / `4 ch` / `2 DIDs`), Enterprise (`Custom 5,000+ mins`), `₹8/min` overage, `10%` annual discount, `+₹499/DID/mo` & `+₹299/ch/mo` add-ons, `TaxMode: GST-Unregistered` (no `+18% GST` surcharge until GSTIN is registered), and India AI baseline (`Sarvam Saaras v2` + `Sarvam 105B / Vertex asia-south1` + `Azure centralindia / Sarvam Bulbul` 50/50 TTS = `₹2.27/min` AI + `₹0.08/min` infra = `₹2.35/min` ex-GST) across:
  - `app/web/src/pages/Landing.jsx`
  - `app/web/src/pages/PricingPage.jsx`
  - `app/web/src/pages/ComparePage.jsx` (`calcKishnaxMonthly`, `OVERAGE_INR = 8`, `HUMAN_RECEPTIONIST_INR = 15000`, `300–2,500` min slider)
  - `app/web/src/pages/Billing.jsx` & `Onboarding.jsx` & `Admin.jsx`
  - `app/server/config.js` (`TAX_CONFIG`, `PLANS`, `ADDONS`, `OVERAGE_INR_PER_MIN = 8`, `COST_PER_MIN_INR`)
  - `pipeline/backend/billing.py` (`PLANS`, `OVERAGE_INR_PER_MIN = 8`, `ADDON_DID_INR_PER_MO = 499`, `ADDON_CHANNEL_INR_PER_MO = 299`)

### Locked Backend & Calculator Constants Reference
- **`TAX_CONFIG` (`gstRegistered: false`):** `voicelinkCashMultiplier: 1.2154`, `aiGstMultiplier: 1.18`, `razorpayFeeRate: 0.0236`.
- **`PLANS`:**
  - `starter`: `₹2,999/mo` (`₹2,699/mo` annual), `300 mins`, `1 ch`, `1 Bridge DID (BYOC)`, `₹8/min` overage
  - `growth`: `₹4,999/mo` (`₹4,499/mo` annual), `800 mins`, `2 ch`, `1 Dedicated DID (BYOC)`, `₹8/min` overage
  - `agency`: `₹12,999/mo` (`₹11,699/mo` annual), `2,000 mins` (hard cap), `4 ch`, `2 Dedicated DIDs`, `₹8/min` overage
- **Unit Cost Ex-GST Baseline (`COST_PER_MIN_INR`):** `telephony: 0.28`, `stt: 0.50`, `llm: 0.11`, `tts_hybrid: 1.06`, `tts_sarvam: 2.25`, `tts: 1.66`, `misc: 0.08`, `channel_fixed_inr: 99`, `did_fixed_inr: 299`.
