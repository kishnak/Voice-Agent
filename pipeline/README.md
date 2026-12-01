# Pipecat Voice Agent Real-Time Microservice

Standalone Python FastAPI + Pipecat real-time audio pipeline for Exotel/Twilio SIP media streams with **Sarvam AI (Saaras-v2 + Bulbul-v2)**, **Deepgram (Nova-2 + Aura)**, and **Groq (Llama 3.3 70B)**.

---

## Architecture

```
[Exotel / Twilio / Browser]
          │ (WebSocket Media Stream)
          ▼
FastAPI (/ws/call/{tenant_id})
          │
      Silero VAD (Voice Activity Detection & Interruption)
          │
  STT: Sarvam Saaras-v2 (Hindi) / Deepgram Nova-2 (English)
          │
  LLM: Groq Llama 3.3 70B + Tool Calling (Appointments, SMS, Escalate)
          │
  TTS: Sarvam Bulbul-v2 (Hindi) / Deepgram Aura / ElevenLabs (English)
          ▼
   Audio Returned to Caller (<600ms latency)
```

---

## Quickstart

```bash
cd pipeline

# 1. Create and activate a virtual environment
python3 -m venv venv
source venv/bin/activate

# 2. Install dependencies
pip install -r requirements.txt

# 3. Configure environment keys
cp .env.example .env

# 4. Start the microservice
python backend/main.py
```

The service boots on `http://localhost:8000`.

- Health check: `GET http://localhost:8000/health`
- WebSocket stream: `ws://localhost:8000/ws/call/{tenant_id}`
- Inbound webhook: `POST http://localhost:8000/webhooks/call-start`
- Call-end webhook: `POST http://localhost:8000/webhooks/call-end`
- DPDP purge: `POST http://localhost:8000/retention/purge`
