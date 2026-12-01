# KishnaxAI — Production Deployment Guide (`voice.kishnaxai.in`)

Target stack:
- **Frontend:** Cloudflare Pages (`https://voice.kishnaxai.in`) + built-in `/api/*` Pages Function proxy
- **Voice Pipeline (FastAPI + Pipecat):** Render (`kishnaxai-pipeline`)
- **REST API (Express):** Render (`kishnaxai-api`) — or Koyeb Free (see Free Tier Note below)
- **Database:** Supabase Postgres + pgvector (`https://isxfgbwotfgoenpreozj.supabase.co`)
- **Cron Jobs (₹0/mo):** Cloudflare Worker Cron (`infra/cloudflare-cron-worker/`) or `cron-job.org`

---

## Critical Free-Tier Constraint (Read First!)
Render Free Tier provides **750 free instance hours/month per workspace** and sleeps services after **15 minutes** of inactivity:
- Keeping **1 service** awake 24×7 with a cron ping uses ~744 hrs/month (fits free tier).
- Keeping **2 services** awake 24×7 uses ~1,488 hrs/month (exhausts the 750-hr workspace allowance around Day 15).
- **Recommended free layout:**
  1. Keep **`kishnaxai-pipeline`** (VoiceLink WebSocket) pinged every 12 mins 24×7 on Render Free so phone calls to `+91 94294 93007` never hit a 50s cold start.
  2. Either let **`kishnaxai-api`** sleep when the dashboard is idle (30–50s wake on first login), **OR** deploy `app/Dockerfile` on **Koyeb Free** (1 free Nano 512 MB service, no 750-hr split cap, ~2–5s wake).

---

## Step 1: Supabase Database Setup & Secret Keys
1. Log into Supabase (`growth.ai.001@gmail.com`) -> `https://supabase.com/dashboard/project/isxfgbwotfgoenpreozj/sql/new`.
2. Paste the entire contents of `supabase/PASTE_THIS_IN_SUPABASE_SQL_EDITOR.sql` and click **Run**.
3. Open **Project Settings -> API** and copy the **`service_role`** secret (`SUPABASE_SERVICE_ROLE_KEY`).
4. **Rotate seeded passwords immediately** before public traffic (generate a fresh scrypt hash with Node and run `UPDATE users SET password_hash = '...' WHERE email = 'admin@voiceagent.in';` in Supabase SQL Editor).

---

## Step 2: Push Code to GitHub
```bash
git init
git add .
git commit -m "Configure KishnaxAI for Cloudflare Pages + Render deployment"
gh repo create kishnaxai-voice-saas --private --source=. --push
```
*(`.gitignore` blocks all `.env` files, `venv/`, `node_modules/`, and `.data/`.)*

---

## Step 3: Deploy Backends on Render (`render.yaml`)
1. Go to **Render Dashboard -> New -> Blueprint** and select your GitHub repo (`render.yaml` is auto-detected in Singapore region).
2. Fill in the prompted `sync: false` secrets on both `kishnaxai-pipeline` and `kishnaxai-api`:
   - `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`
   - `JWT_SECRET`, `VOICELINK_WEBHOOK_SECRET`, `PIPELINE_WS_SECRET`, `INTERNAL_API_SECRET`
   - `SARVAM_API_KEY`, `DEEPGRAM_API_KEY`, `GROQ_API_KEY`, `RESEND_API_KEY`
   - `VOICELINK_API_TOKEN` (or `VOICELINK_USERNAME` + `VOICELINK_PASSWORD`)
   - When ready for billing/recording/WhatsApp/booking: `RAZORPAY_*`, `AWS_*` (S3 `ap-south-1`), `MSG91_*`, `CALCOM_API_KEY`, `AZURE_SPEECH_KEY`.
3. Note the generated URLs (e.g. `https://kishnaxai-pipeline.onrender.com` and `https://kishnaxai-api.onrender.com`) and verify `PUBLIC_BASE_URL` / `PIPELINE_PUBLIC_URL` match.

---

## Step 4: Connect GitHub to Cloudflare Pages (`kishnaxai-voice` -> `voice.kishnaxai.in`)
The Cloudflare Pages project **`kishnaxai-voice`**, custom domain **`voice.kishnaxai.in`**, DNS `CNAME` (`voice -> kishnaxai-voice.pages.dev`), and `API_ORIGIN` env var are **already provisioned** in your Cloudflare account (`kishnaxai@gmail.com`).
1. Open **Cloudflare Dashboard -> Workers & Pages -> `kishnaxai-voice` -> Settings -> Builds & deployments** and connect your GitHub repository (`main` branch).
2. Confirm build settings match (already pre-configured):
   - **Root directory / Path:** `app/web`
   - **Build command:** `npm install && npm run build`
   - **Build output directory:** `dist`
3. In **Settings -> Environment variables (Production)** verify/update `API_ORIGIN` to your live Render API URL (`https://kishnaxai-api.onrender.com`), then trigger **Retry deployment** (once the first build finishes, `https://voice.kishnaxai.in` SSL activates automatically).

---

## Step 5: Finish Free Cron Job Secret (`kishnaxai-cron-watchdog`)
The Cloudflare Worker **`kishnaxai-cron-watchdog`** is **already deployed** in your Cloudflare account with Cron Triggers `*/12 * * * *` (keep-alive) and `30 20 * * *` (daily 02:00 AM IST DPDP retention purge).
1. Open **Cloudflare Dashboard -> Workers & Pages -> `kishnaxai-cron-watchdog` -> Settings -> Variables and Secrets**:
   - Add secret **`INTERNAL_API_SECRET`** (matching `pipeline/.env` / Render `kishnaxai-pipeline`).
   - If your Render service URLs differ from `https://kishnaxai-pipeline.onrender.com` / `https://kishnaxai-api.onrender.com`, update `PIPELINE_URL` and `API_URL`.
- *(Alternative zero-config backup: `cron-job.org` calling `GET <PIPELINE_URL>/health` every 12 mins and `POST <PIPELINE_URL>/retention/purge` daily with `X-Internal-Secret`.)*

---

## Step 6: VoiceLink Portal Config (`+91 94294 93007`)
1. Top up VoiceLink reseller wallet (currently ₹201; min recharge ₹5,000 + fees = ~₹6,077 before Dec 31 renewal).
2. **WebSocket Bots (`/admin/websocket-bots/create`):**
   - `WebSocket URL`: `wss://kishnaxai-pipeline.onrender.com/v1/voicelink/ws?token=<VOICELINK_WEBHOOK_SECRET>&did=919429493007`
   - `WebSocket API`: **OFF (`0`)** | `Audio Format`: **`G.711 A-law (PCMA)`** | `Use same DIDs for outbound`: **OFF**
3. **DID Call Routing (`/admin/call-routing/create`):**
   - `DID`: `919429493007` -> `Inbound`: **Websocket bot** (`GoCartMania Demo Bot`) | `Outbound`: **Only answer (`4`)**
4. **Call Event API (`/call-event-api/create`):**
   - `API URL`: `https://kishnaxai-pipeline.onrender.com/v1/voicelink/call_status` (`POST`)
   - `Trigger`: `Hangup` (+ `Failed`) | `Call Types`: `Inbound` only
   - `Header 1`: `Authorization` = `Bearer <VOICELINK_WEBHOOK_SECRET>`
   - Parameter mappings: `call_id -> callId`, `virtual_number -> callerId`, `customer_number -> customerNumber`, `duration -> durationSeconds`, `recording_path -> recordingUrl`, `status -> callStatus`.
