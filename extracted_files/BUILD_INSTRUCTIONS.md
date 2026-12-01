# Voice Agent SaaS — Complete Build Instructions
## For AI Coding Agent (Cursor / Claude Code)

**Read this entire document before writing a single line of code.**

---

## What You're Building

A **multi-tenant AI voice receptionist SaaS** for Indian SMBs.

One platform. Many businesses. Each business gets:
- Their own AI agent (named, language-configured)
- Their own phone number (or connected existing number)
- Their own knowledge base (FAQ, pricing, services)
- Their own call logs, recordings, analytics
- Zero visibility into other tenants' data

**Core pipeline per call:**
```
Exotel (phone) → Pipecat (orchestration) → STT → Groq LLM → TTS → Caller
```

---

## Final Tech Stack

| Layer | Tool | Cost | Fallback |
|---|---|---|---|
| Phone | Exotel | ₹0.75/min | Twilio ($15 trial) |
| Orchestration | Pipecat (open source) | ₹0 | — |
| STT English | Deepgram Nova-2 | $0.0043/min ($200 free) | Google STT → faster-whisper (free) |
| STT Hindi | Sarvam Saaras v2 | ₹0.50/min (free credits) | Google STT Hindi → faster-whisper |
| LLM | Groq Llama 3.3 70B | Free tier | Gemini Flash → NVIDIA free endpoints |
| TTS English | Deepgram Aura | In $200 credit | edge-tts (free) → gTTS (free) |
| TTS Hindi | Sarvam Bulbul-v2 | Free credits | edge-tts Hindi (free) → gTTS Hindi |
| Database | Supabase | Free (500MB) | Neon |
| Vector DB | Supabase pgvector | Included | — |
| Auth | Supabase Auth | Free | — |
| Recordings | Cloudflare R2 | 10GB free/mo | Supabase Storage |
| Email | Resend | 3K/mo free | SendGrid |
| SMS/WhatsApp | MSG91 | Trial credits | Twilio SMS |
| Calendar | Cal.com (self-hosted) | Free | Google Calendar API |
| Backend | FastAPI + Railway | Free tier | Render |
| Frontend | Next.js 14 + Vercel | Free | Netlify |
| Payments | Razorpay | 2% per txn | — |
| Automation | n8n (self-hosted) | Free | Make.com ($9/mo) |

---

## Project Structure

```
voice-agent-saas/
├── agent/
│   ├── agent.py              ← Pipecat pipeline (CORE — build first)
│   ├── tools.py              ← LLM tool definitions
│   ├── prompt_builder.py     ← Dynamic system prompt per tenant
│   ├── language_detector.py  ← Detect Hindi vs English in first 3s
│   └── fallback_chain.py     ← STT/TTS/LLM fallback logic
│
├── backend/
│   ├── main.py               ← FastAPI app + all routes
│   ├── webhooks.py           ← Exotel call-start / call-end webhooks
│   ├── rag.py                ← KB upload → chunk → embed → retrieve
│   ├── post_call.py          ← Post-call pipeline (transcript, summary, email)
│   ├── telephony.py          ← Exotel API: provision number, SIP config
│   ├── billing.py            ← Razorpay subscriptions + usage metering
│   └── retention.py          ← Auto-delete recordings (DPDP compliance)
│
├── supabase/
│   ├── migrations/
│   │   ├── 001_schema.sql    ← All tables
│   │   └── 002_rls.sql       ← Row Level Security policies
│   └── seed.sql              ← Test tenant data
│
├── frontend/
│   └── app/
│       ├── (auth)/
│       │   ├── login/page.tsx
│       │   └── signup/page.tsx
│       ├── dashboard/page.tsx        ← Call logs + analytics
│       ├── calls/[id]/page.tsx       ← Transcript + recording playback
│       ├── knowledge-base/page.tsx   ← Upload + manage KB
│       ├── settings/page.tsx         ← Agent config
│       ├── billing/page.tsx          ← Plan + usage
│       └── onboarding/page.tsx       ← 5-step wizard
│
├── docker-compose.yml
├── .env.example
└── requirements.txt
```

---

## Environment Variables (.env)

```bash
# Supabase
SUPABASE_URL=https://xxxx.supabase.co
SUPABASE_ANON_KEY=eyJ...
SUPABASE_SERVICE_ROLE_KEY=eyJ...

# Groq (LLM)
GROQ_API_KEY=gsk_...

# Deepgram (STT + TTS)
DEEPGRAM_API_KEY=...

# Sarvam (STT + TTS Hindi)
SARVAM_API_KEY=...

# ElevenLabs (TTS upgrade - optional)
ELEVENLABS_API_KEY=...

# Exotel (phone)
EXOTEL_API_KEY=...
EXOTEL_API_TOKEN=...
EXOTEL_SID=...

# Cloudflare R2
R2_ACCOUNT_ID=...
R2_ACCESS_KEY_ID=...
R2_SECRET_ACCESS_KEY=...
R2_BUCKET_NAME=voice-recordings

# Resend (email)
RESEND_API_KEY=re_...

# MSG91 (SMS/WhatsApp)
MSG91_AUTH_KEY=...
MSG91_SENDER_ID=...

# Cal.com
CALCOM_API_KEY=...
CALCOM_BASE_URL=https://your-calcom.railway.app

# Razorpay
RAZORPAY_KEY_ID=rzp_...
RAZORPAY_KEY_SECRET=...
RAZORPAY_WEBHOOK_SECRET=...

# Fallback keys (optional, activate if primary runs out)
GOOGLE_STT_CREDENTIALS=...  # JSON file path
GEMINI_API_KEY=...          # Gemini Flash fallback LLM
```

---

## Phase 1: Core Agent (agent/agent.py)

**Goal: Make one real call work end-to-end.**

```python
# agent/agent.py

import asyncio
from pipecat.pipeline.pipeline import Pipeline
from pipecat.pipeline.runner import PipelineRunner
from pipecat.pipeline.task import PipelineParams, PipelineTask
from pipecat.frames.frames import LLMMessagesFrame
from pipecat.services.deepgram import DeepgramSTTService, DeepgramTTSService
from pipecat.services.groq import GroqLLMService
from pipecat.transports.network.fastapi_websocket import (
    FastAPIWebsocketTransport, FastAPIWebsocketParams
)
from pipecat.processors.aggregators.llm_response import (
    LLMAssistantResponseAggregator, LLMUserResponseAggregator
)
from pipecat.vad.silero import SileroVADAnalyzer

from agent.tools import get_tools
from agent.prompt_builder import build_system_prompt
from agent.language_detector import LanguageDetector
from agent.fallback_chain import get_stt, get_tts

async def run_agent(websocket, tenant_id: str, caller_number: str):
    """Main Pipecat pipeline per call."""

    # 1. Load tenant config from Supabase
    tenant = await fetch_tenant(tenant_id)
    
    # 2. Language detector (first 3 seconds)
    lang_detector = LanguageDetector()
    detected_lang = "hi" if tenant.primary_language == "hindi" else "en"

    # 3. STT — with fallback chain
    stt = get_stt(detected_lang)  # Deepgram → Google → faster-whisper

    # 4. LLM — Groq with tool calling
    llm = GroqLLMService(
        api_key=GROQ_API_KEY,
        model="llama-3.3-70b-versatile",
    )

    # 5. TTS — with fallback chain
    tts = get_tts(detected_lang)  # Deepgram Aura / Sarvam → edge-tts → gTTS

    # 6. Transport (WebSocket from Exotel SIP)
    transport = FastAPIWebsocketTransport(
        websocket=websocket,
        params=FastAPIWebsocketParams(
            audio_in_enabled=True,
            audio_out_enabled=True,
            vad_enabled=True,
            vad_analyzer=SileroVADAnalyzer(),
            vad_audio_passthrough=True,
        )
    )

    # 7. System prompt with tenant KB (RAG-injected)
    system_prompt = await build_system_prompt(tenant, caller_number)
    messages = [{"role": "system", "content": system_prompt}]

    # 8. Build pipeline
    pipeline = Pipeline([
        transport.input(),           # Audio in from caller
        stt,                         # Voice → text
        LLMUserResponseAggregator(messages),
        llm,                         # Text → response + tool calls
        LLMAssistantResponseAggregator(messages),
        tts,                         # Response → voice
        transport.output(),          # Audio out to caller
    ])

    # 9. Register tools
    llm.register_function(None, get_tools(tenant_id, caller_number))

    # 10. Run
    task = PipelineTask(pipeline, PipelineParams(allow_interruptions=True))
    runner = PipelineRunner()
    await runner.run(task)
```

---

## Phase 1: Fallback Chain (agent/fallback_chain.py)

```python
# agent/fallback_chain.py

import os
from pipecat.services.deepgram import DeepgramSTTService, DeepgramTTSService

STT_PRIORITY = {
    "en": ["deepgram", "google", "faster_whisper"],
    "hi": ["sarvam",   "google_hi", "faster_whisper"],
}
TTS_PRIORITY = {
    "en": ["deepgram_aura", "edge_tts", "gtts"],
    "hi": ["sarvam_bulbul",  "edge_tts_hi", "gtts_hi"],
}

def get_stt(lang: str):
    """Return first available STT service in fallback chain."""
    for provider in STT_PRIORITY[lang]:
        if provider == "deepgram" and os.getenv("DEEPGRAM_API_KEY"):
            return DeepgramSTTService(api_key=os.getenv("DEEPGRAM_API_KEY"), model="nova-2")
        elif provider == "sarvam" and os.getenv("SARVAM_API_KEY"):
            from pipecat.services.sarvam import SarvamSTTService
            return SarvamSTTService(api_key=os.getenv("SARVAM_API_KEY"), language="hi-IN")
        elif provider in ("google", "google_hi"):
            from pipecat.services.google import GoogleSTTService
            return GoogleSTTService(language="hi-IN" if "hi" in provider else "en-IN")
        elif provider == "faster_whisper":
            from pipecat.services.whisper import WhisperSTTService
            return WhisperSTTService(model="base", language=lang)
    raise RuntimeError(f"No STT provider available for lang={lang}")

def get_tts(lang: str):
    """Return first available TTS service in fallback chain."""
    for provider in TTS_PRIORITY[lang]:
        if provider == "deepgram_aura" and os.getenv("DEEPGRAM_API_KEY"):
            return DeepgramTTSService(api_key=os.getenv("DEEPGRAM_API_KEY"), voice="aura-asteria-en")
        elif provider == "sarvam_bulbul" and os.getenv("SARVAM_API_KEY"):
            from pipecat.services.sarvam import SarvamTTSService
            return SarvamTTSService(api_key=os.getenv("SARVAM_API_KEY"), voice="bulbul")
        elif provider in ("edge_tts", "edge_tts_hi"):
            from pipecat.services.edge_tts import EdgeTTSService
            voice = "hi-IN-SwaraNeural" if "hi" in provider else "en-IN-NeerjaNeural"
            return EdgeTTSService(voice=voice)  # pip install edge-tts
        elif provider in ("gtts", "gtts_hi"):
            from pipecat.services.gtts import GTTSService
            return GTTSService(lang="hi" if "hi" in provider else "en")
    raise RuntimeError(f"No TTS provider available for lang={lang}")
```

---

## Phase 1: Tool Definitions (agent/tools.py)

```python
# agent/tools.py — LLM function definitions

from pipecat.services.groq import GroqLLMService

def get_tools(tenant_id: str, caller_number: str):
    """Return async tool handler functions registered with the LLM."""

    async def book_appointment(date: str, time: str, service: str,
                               caller_name: str, caller_phone: str) -> str:
        """Book an appointment via Cal.com API."""
        # TODO: Cal.com API call
        # 1. Check availability: GET /api/v1/slots?date={date}
        # 2. Book slot: POST /api/v1/bookings
        # 3. Send confirmation SMS via MSG91
        # 4. Save to Supabase appointments table
        return f"Appointment booked for {date} at {time}. SMS confirmation sent to {caller_phone}."

    async def send_sms(phone: str, message: str) -> str:
        """Send SMS via MSG91."""
        # TODO: MSG91 API call
        # POST https://api.msg91.com/api/v5/otp
        return f"SMS sent to {phone}."

    async def send_email(email: str, subject: str, body: str) -> str:
        """Send email via Resend."""
        # TODO: Resend API call
        return f"Email sent to {email}."

    async def escalate_to_human() -> str:
        """Transfer call to human agent."""
        # TODO: Exotel call transfer API
        # This ends the AI call and bridges to the escalation number
        return "Transferring you to our team now."

    async def lookup_contact(phone: str) -> str:
        """Look up existing customer info from Supabase."""
        # TODO: Supabase query: contacts where tenant_id=X and phone=Y
        return "Returning customer info."

    # Register with LLM tool schema
    tools = [
        {
            "type": "function",
            "function": {
                "name": "book_appointment",
                "description": "Book an appointment for the caller",
                "parameters": {
                    "type": "object",
                    "properties": {
                        "date": {"type": "string", "description": "YYYY-MM-DD"},
                        "time": {"type": "string", "description": "HH:MM 24hr format"},
                        "service": {"type": "string"},
                        "caller_name": {"type": "string"},
                        "caller_phone": {"type": "string"},
                    },
                    "required": ["date", "time", "caller_name", "caller_phone"],
                },
            },
        },
        {
            "type": "function",
            "function": {
                "name": "send_sms",
                "description": "Send SMS with info the caller requested",
                "parameters": {
                    "type": "object",
                    "properties": {
                        "phone": {"type": "string"},
                        "message": {"type": "string"},
                    },
                    "required": ["phone", "message"],
                },
            },
        },
        {
            "type": "function",
            "function": {
                "name": "escalate_to_human",
                "description": "Transfer call to human agent when AI cannot help or caller requests",
                "parameters": {"type": "object", "properties": {}},
            },
        },
    ]

    return tools
```

---

## Phase 1: System Prompt Builder (agent/prompt_builder.py)

```python
# agent/prompt_builder.py

from backend.rag import retrieve_relevant_chunks

async def build_system_prompt(tenant, caller_number: str) -> str:
    """Build dynamic system prompt with tenant KB injected."""

    # Retrieve top 5 relevant KB chunks for this tenant
    # (On first turn, use generic greeting context)
    kb_context = await retrieve_relevant_chunks(
        tenant_id=tenant.id,
        query="business information services pricing hours",
        top_k=5
    )

    return f"""You are {tenant.agent_name}, an AI receptionist for {tenant.business_name}.

BUSINESS INFORMATION:
{kb_context}

INSTRUCTIONS:
- Speak naturally, like a warm and helpful human receptionist
- Keep responses under 2 sentences unless the caller asks for detail
- Use natural filler phrases: "Sure, let me check...", "Of course!", "Ek second..." (if Hindi)
- Language: {tenant.primary_language}. If caller switches language, switch with them.
- Business hours: {tenant.business_hours}
- If you cannot answer something confidently, say: "Let me have someone from our team follow up with you."

AVAILABLE ACTIONS (use these tools when needed):
- book_appointment: when caller wants to schedule something
- send_sms: when caller asks for info to be sent to them  
- escalate_to_human: when caller is frustrated, has complex issue, or explicitly asks for human
- lookup_contact: at start of call to check if returning customer

NEVER:
- Make up prices, availability, or policies not in the business information above
- Keep caller waiting silently for more than 5 seconds — always give a verbal update
- Confirm an appointment without checking availability first
- Reveal you are an AI unless directly asked

START: Greet the caller warmly, state the business name and your name."""
```

---

## Phase 2: Database Schema (supabase/migrations/001_schema.sql)

```sql
-- Enable pgvector
CREATE EXTENSION IF NOT EXISTS vector;

-- Tenants (one row per business)
CREATE TABLE tenants (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name            TEXT NOT NULL,
  slug            TEXT UNIQUE NOT NULL,
  owner_id        UUID REFERENCES auth.users(id),
  business_name   TEXT NOT NULL,
  agent_name      TEXT DEFAULT 'Priya',
  primary_language TEXT DEFAULT 'both', -- 'english' | 'hindi' | 'both'
  business_hours  TEXT DEFAULT '9am-8pm Monday-Saturday',
  phone_number    TEXT,
  sip_uri         TEXT,
  escalation_number TEXT,
  plan            TEXT DEFAULT 'starter', -- 'starter'|'growth'|'agency'
  minutes_used    INTEGER DEFAULT 0,
  minutes_limit   INTEGER DEFAULT 300,
  recording_retention_days INTEGER DEFAULT 90,
  is_active       BOOLEAN DEFAULT true,
  created_at      TIMESTAMPTZ DEFAULT now()
);

-- Knowledge base chunks (RAG per tenant)
CREATE TABLE knowledge_chunks (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id   UUID REFERENCES tenants(id) ON DELETE CASCADE,
  content     TEXT NOT NULL,
  embedding   VECTOR(1536),
  source_file TEXT,
  created_at  TIMESTAMPTZ DEFAULT now()
);
CREATE INDEX ON knowledge_chunks USING ivfflat (embedding vector_cosine_ops);

-- Calls (every call logged)
CREATE TABLE calls (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id       UUID REFERENCES tenants(id),
  caller_number   TEXT,
  started_at      TIMESTAMPTZ,
  ended_at        TIMESTAMPTZ,
  duration_sec    INTEGER,
  language        TEXT, -- detected language
  recording_url   TEXT, -- Cloudflare R2 URL
  transcript      TEXT,
  summary         TEXT, -- Groq-generated 3-line summary
  sentiment       TEXT, -- 'positive'|'neutral'|'negative'
  resolved        BOOLEAN DEFAULT false,
  escalated       BOOLEAN DEFAULT false,
  missed          BOOLEAN DEFAULT false,
  created_at      TIMESTAMPTZ DEFAULT now()
);

-- Contacts (CRM per tenant)
CREATE TABLE contacts (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id   UUID REFERENCES tenants(id),
  phone       TEXT NOT NULL,
  name        TEXT,
  email       TEXT,
  notes       TEXT,
  last_called TIMESTAMPTZ,
  UNIQUE(tenant_id, phone)
);

-- Appointments (booked via agent)
CREATE TABLE appointments (
  id           UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id    UUID REFERENCES tenants(id),
  contact_id   UUID REFERENCES contacts(id),
  call_id      UUID REFERENCES calls(id),
  datetime     TIMESTAMPTZ NOT NULL,
  service      TEXT,
  status       TEXT DEFAULT 'confirmed', -- 'confirmed'|'cancelled'|'no-show'
  cal_event_id TEXT,
  created_at   TIMESTAMPTZ DEFAULT now()
);

-- Usage logs (billing)
CREATE TABLE usage_logs (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id   UUID REFERENCES tenants(id),
  call_id     UUID REFERENCES calls(id),
  minutes     NUMERIC NOT NULL,
  cost_inr    NUMERIC,
  billed_at   TIMESTAMPTZ DEFAULT now()
);
```

---

## Phase 2: Row Level Security (supabase/migrations/002_rls.sql)

```sql
-- Enable RLS on ALL tables
ALTER TABLE tenants           ENABLE ROW LEVEL SECURITY;
ALTER TABLE knowledge_chunks  ENABLE ROW LEVEL SECURITY;
ALTER TABLE calls             ENABLE ROW LEVEL SECURITY;
ALTER TABLE contacts          ENABLE ROW LEVEL SECURITY;
ALTER TABLE appointments      ENABLE ROW LEVEL SECURITY;
ALTER TABLE usage_logs        ENABLE ROW LEVEL SECURITY;

-- Helper: get current user's tenant_id
CREATE OR REPLACE FUNCTION current_tenant_id()
RETURNS UUID AS $$
  SELECT id FROM tenants WHERE owner_id = auth.uid() LIMIT 1;
$$ LANGUAGE SQL SECURITY DEFINER;

-- Policies (same pattern for all tables)
CREATE POLICY "tenant_isolation" ON knowledge_chunks
  USING (tenant_id = current_tenant_id());

CREATE POLICY "tenant_isolation" ON calls
  USING (tenant_id = current_tenant_id());

CREATE POLICY "tenant_isolation" ON contacts
  USING (tenant_id = current_tenant_id());

CREATE POLICY "tenant_isolation" ON appointments
  USING (tenant_id = current_tenant_id());

CREATE POLICY "tenant_isolation" ON usage_logs
  USING (tenant_id = current_tenant_id());

-- Tenants: owner can only see their own
CREATE POLICY "own_tenant_only" ON tenants
  USING (owner_id = auth.uid());
```

---

## Phase 3: Backend Webhooks (backend/webhooks.py)

```python
# backend/webhooks.py

from fastapi import APIRouter, Request
from backend.post_call import handle_call_end
from agent.agent import run_agent
import hmac, hashlib

router = APIRouter()

@router.websocket("/ws/call/{tenant_id}")
async def call_websocket(websocket, tenant_id: str, caller: str = "unknown"):
    """Pipecat connects here when a call starts."""
    await websocket.accept()
    await run_agent(websocket, tenant_id=tenant_id, caller_number=caller)

@router.post("/webhook/call-end")
async def call_end_webhook(request: Request):
    """Exotel fires this when call ends."""
    # Verify Exotel signature (security)
    body = await request.json()
    call_id = body.get("CallSid")
    tenant_id = body.get("AccountSid")  # mapped via Exotel custom param
    recording_url = body.get("RecordingUrl")
    duration = int(body.get("Duration", 0))
    
    # Run post-call pipeline async
    await handle_call_end(
        call_id=call_id,
        tenant_id=tenant_id,
        recording_url=recording_url,
        duration_sec=duration,
        caller_number=body.get("From"),
    )
    return {"status": "ok"}
```

---

## Phase 4: Post-Call Pipeline (backend/post_call.py)

```python
# backend/post_call.py

import boto3, httpx
from groq import Groq
from deepgram import DeepgramClient
from resend import Resend

r2 = boto3.client("s3",
    endpoint_url=f"https://{R2_ACCOUNT_ID}.r2.cloudflarestorage.com",
    aws_access_key_id=R2_ACCESS_KEY_ID,
    aws_secret_access_key=R2_SECRET_ACCESS_KEY,
)

async def handle_call_end(call_id, tenant_id, recording_url, duration_sec, caller_number):
    tenant = await fetch_tenant(tenant_id)

    # 1. Download audio from Exotel
    async with httpx.AsyncClient() as client:
        audio_resp = await client.get(recording_url)
    audio_bytes = audio_resp.content

    # 2. Upload to Cloudflare R2
    from datetime import datetime
    now = datetime.now()
    r2_key = f"{tenant_id}/{now.year}/{now.month:02d}/{call_id}.mp3"
    r2.put_object(Bucket=R2_BUCKET, Key=r2_key, Body=audio_bytes, ContentType="audio/mpeg")
    r2_url = f"https://{R2_BUCKET}.{R2_ACCOUNT_ID}.r2.cloudflarestorage.com/{r2_key}"

    # 3. Transcribe (Deepgram batch)
    dg = DeepgramClient(DEEPGRAM_API_KEY)
    transcript_resp = dg.listen.prerecorded.v("1").transcribe_file(
        {"buffer": audio_bytes, "mimetype": "audio/mpeg"},
        {"model": "nova-2", "language": "hi" if tenant.primary_language == "hindi" else "en"},
    )
    transcript = transcript_resp.results.channels[0].alternatives[0].transcript

    # 4. Summarise + sentiment via Groq
    groq = Groq(api_key=GROQ_API_KEY)
    summary_resp = groq.chat.completions.create(
        model="llama-3.3-70b-versatile",
        messages=[{
            "role": "user",
            "content": f"Summarise this call transcript in exactly 3 bullet points. Be concise.\n\n{transcript}"
        }]
    )
    summary = summary_resp.choices[0].message.content

    sentiment_resp = groq.chat.completions.create(
        model="llama-3.3-70b-versatile",
        messages=[{
            "role": "user",
            "content": f"Classify caller sentiment as exactly one word: positive, neutral, or negative.\n\n{transcript}"
        }]
    )
    sentiment = sentiment_resp.choices[0].message.content.strip().lower()

    # 5. Save to Supabase
    await supabase.table("calls").update({
        "recording_url": r2_url,
        "transcript": transcript,
        "summary": summary,
        "sentiment": sentiment,
        "duration_sec": duration_sec,
        "ended_at": "now()",
    }).eq("id", call_id).execute()

    # 6. Meter usage
    minutes = duration_sec / 60
    await supabase.table("usage_logs").insert({
        "tenant_id": tenant_id,
        "call_id": call_id,
        "minutes": minutes,
        "cost_inr": round(minutes * 3.62, 2),  # Pipecat+Sarvam rate
    }).execute()

    # 7. Email summary to business owner
    resend = Resend(api_key=RESEND_API_KEY)
    resend.emails.send({
        "from": "calls@yourdomain.com",
        "to": tenant.owner_email,
        "subject": f"Call summary — {caller_number}",
        "text": f"Caller: {caller_number}\nDuration: {duration_sec//60}m {duration_sec%60}s\n\n{summary}",
    })

    # 8. WhatsApp alert if caller was angry
    if sentiment == "negative":
        await send_whatsapp_alert(tenant, caller_number, summary)
```

---

## Phase 5: RAG Pipeline (backend/rag.py)

```python
# backend/rag.py

from supabase import create_client
import openai  # for embeddings (or use nomic-embed-text free alternative)
import tiktoken

supabase = create_client(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY)

def chunk_text(text: str, chunk_size=500, overlap=50) -> list[str]:
    """Split text into overlapping chunks."""
    enc = tiktoken.get_encoding("cl100k_base")
    tokens = enc.encode(text)
    chunks = []
    start = 0
    while start < len(tokens):
        end = min(start + chunk_size, len(tokens))
        chunk_tokens = tokens[start:end]
        chunks.append(enc.decode(chunk_tokens))
        start += chunk_size - overlap
    return chunks

async def embed_text(text: str) -> list[float]:
    """Embed text using OpenAI or free alternative."""
    # Option 1: OpenAI (costs money after $5 credit)
    # client = openai.AsyncOpenAI(api_key=OPENAI_API_KEY)
    # resp = await client.embeddings.create(model="text-embedding-3-small", input=text)
    # return resp.data[0].embedding
    
    # Option 2: Free — nomic-embed-text via Ollama (self-hosted)
    import httpx
    async with httpx.AsyncClient() as client:
        resp = await client.post("http://localhost:11434/api/embeddings",
            json={"model": "nomic-embed-text", "prompt": text})
    return resp.json()["embedding"]

async def index_knowledge_base(tenant_id: str, text: str, source_file: str):
    """Chunk, embed, and store KB content for a tenant."""
    chunks = chunk_text(text)
    for chunk in chunks:
        embedding = await embed_text(chunk)
        supabase.table("knowledge_chunks").insert({
            "tenant_id": tenant_id,
            "content": chunk,
            "embedding": embedding,
            "source_file": source_file,
        }).execute()

async def retrieve_relevant_chunks(tenant_id: str, query: str, top_k=5) -> str:
    """Retrieve top-k relevant chunks for a query, scoped to tenant."""
    query_embedding = await embed_text(query)
    
    # pgvector similarity search — RLS enforces tenant isolation
    result = supabase.rpc("match_knowledge_chunks", {
        "query_embedding": query_embedding,
        "match_tenant_id": tenant_id,
        "match_count": top_k,
    }).execute()
    
    chunks = [row["content"] for row in result.data]
    return "\n\n".join(chunks)
```

---

## Phase 6: Billing (backend/billing.py)

```python
# backend/billing.py

import razorpay
from fastapi import APIRouter, Request

router = APIRouter()
razorpay_client = razorpay.Client(auth=(RAZORPAY_KEY_ID, RAZORPAY_KEY_SECRET))

PLANS = {
    "starter": {"price": 299900, "minutes": 300, "plan_id": "plan_xxx"},
    "growth":  {"price": 499900, "minutes": 800, "plan_id": "plan_yyy"},
    "agency":  {"price": 1299900, "minutes": 2500, "plan_id": "plan_zzz"},
}

@router.post("/billing/subscribe")
async def create_subscription(tenant_id: str, plan: str):
    """Create Razorpay subscription for tenant."""
    subscription = razorpay_client.subscription.create({
        "plan_id": PLANS[plan]["plan_id"],
        "total_count": 12,  # 12 months
        "quantity": 1,
    })
    return {"subscription_id": subscription["id"]}

@router.post("/webhook/razorpay")
async def razorpay_webhook(request: Request):
    """Handle Razorpay subscription events."""
    payload = await request.body()
    signature = request.headers.get("X-Razorpay-Signature")
    
    # Verify signature
    razorpay_client.utility.verify_webhook_signature(
        payload.decode(), signature, RAZORPAY_WEBHOOK_SECRET
    )
    
    body = await request.json()
    event = body.get("event")
    
    if event == "subscription.activated":
        tenant_id = body["payload"]["subscription"]["entity"]["notes"]["tenant_id"]
        plan = body["payload"]["subscription"]["entity"]["notes"]["plan"]
        await supabase.table("tenants").update({
            "plan": plan,
            "minutes_limit": PLANS[plan]["minutes"],
            "is_active": True,
        }).eq("id", tenant_id).execute()
    
    return {"status": "ok"}

async def check_and_meter_usage(tenant_id: str, call_duration_min: float):
    """Increment usage + check overage."""
    tenant = await fetch_tenant(tenant_id)
    new_usage = tenant.minutes_used + call_duration_min
    
    await supabase.table("tenants").update({
        "minutes_used": new_usage
    }).eq("id", tenant_id).execute()
    
    # Overage alert at 80%
    if new_usage >= tenant.minutes_limit * 0.8:
        await send_usage_alert_email(tenant, new_usage, tenant.minutes_limit)
    
    # Overage billing at ₹15/min
    if new_usage > tenant.minutes_limit:
        overage_min = new_usage - tenant.minutes_limit
        overage_amount = int(overage_min * 1500)  # paise
        razorpay_client.payment.capture(...)
```

---

## Dependencies (requirements.txt)

```txt
pipecat-ai[deepgram,silero,groq,sarvam]>=0.0.40
fastapi>=0.111.0
uvicorn[standard]>=0.29.0
supabase>=2.4.0
groq>=0.9.0
deepgram-sdk>=3.4.0
boto3>=1.34.0          # Cloudflare R2 (S3-compatible)
httpx>=0.27.0
razorpay>=1.3.5
resend>=0.7.0
tiktoken>=0.7.0
openai>=1.30.0         # for embeddings
edge-tts>=6.1.9        # free TTS fallback
gTTS>=2.5.1            # backup TTS fallback
faster-whisper>=1.0.0  # free STT fallback
python-dotenv>=1.0.0
```

---

## Test Sequence

Run in this exact order. Don't skip steps.

```bash
# 1. Set up Supabase
# Go to supabase.com → New project → SQL Editor
# Run 001_schema.sql then 002_rls.sql

# 2. Install dependencies
pip install -r requirements.txt

# 3. Create .env from .env.example, fill all keys

# 4. Test STT only (no phone needed)
python -c "
from agent.fallback_chain import get_stt
stt = get_stt('en')
print('STT loaded:', type(stt).__name__)
"

# 5. Test LLM only
python -c "
from groq import Groq
import os
c = Groq(api_key=os.getenv('GROQ_API_KEY'))
r = c.chat.completions.create(model='llama-3.3-70b-versatile',
  messages=[{'role':'user','content':'Say hello in one sentence.'}])
print(r.choices[0].message.content)
"

# 6. Test TTS only
python -c "
from agent.fallback_chain import get_tts
tts = get_tts('en')
print('TTS loaded:', type(tts).__name__)
"

# 7. Test RAG
python backend/rag.py --test

# 8. Start FastAPI
uvicorn backend.main:app --reload --port 8000

# 9. Make a test call
# Set up ngrok: ngrok http 8000
# Configure Exotel webhook to your ngrok URL
# Call the test number → hear agent respond
```

---

## Key Rules for the AI Coding Agent

1. **Never hardcode tenant data.** Every query must filter by `tenant_id`.
2. **Always check RLS is enabled** before writing any Supabase query.
3. **Never store API keys in code.** Always `os.getenv()`.
4. **Pipecat pipeline is linear** — audio flows left to right through the list. Don't branch inside the Pipeline object; branch before creating it.
5. **Fallback chain must be silent** — if Deepgram fails, switch to Google STT with no error to the caller.
6. **Language detection happens before building the pipeline.** Detect first, then instantiate the correct STT/TTS.
7. **Post-call pipeline is async** — never block the WebSocket waiting for R2 upload. Use `asyncio.create_task()`.
8. **DPDP compliance** — every call must play "This call may be recorded" before the agent speaks. Add this as the first TTS output.
9. **Test with 2 tenants before adding features.** Sign up as Tenant A, sign up as Tenant B, verify B cannot see A's calls.
10. **Build Phase 1 fully before starting Phase 2.** One working call > half-built dashboard.
