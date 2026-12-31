import os
import re
import sys
import hmac
import hashlib
import time
import base64
import json
import asyncio
from datetime import datetime, timezone

sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
import uvicorn
from dotenv import load_dotenv
from fastapi import FastAPI, WebSocket, WebSocketDisconnect, Request, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from backend.privacy import processing_ready, carrier_ready, assigned_did, permission_required, permission_reference
from backend.webhooks import router as webhooks_router
from backend.retention import purge_expired_recordings
from backend.rag import retrieve_relevant_chunks
from backend.post_call import handle_call_end
from backend.telephony import verify_internal_secret, verify_voicelink_webhook, is_local_mock_mode
from backend.voicelink import VoiceLinkService, resolve_voicelink_audio_format, resolve_voicelink_noise_cancel
from agent.agent import run_agent, warmup_pipeline

_KB_SNAPSHOT_QUERY = (
    "services pricing fees treatments consultations timings hours doctors "
    "address location emergency desk appointment booking policy"
)


async def _load_tenant_kb_context(tenant_id: str) -> str:
    return await retrieve_relevant_chunks(tenant_id=tenant_id, query=_KB_SNAPSHOT_QUERY, top_k=12)


def _extract_voicelink_start_fields(payload: dict) -> dict[str, str]:
    """Extract did, caller, call_sid, and tenant_id across VoiceLink start payload variations."""
    st = payload.get("start") if isinstance(payload.get("start"), dict) else {}
    cp = st.get("custom_parameters") if isinstance(st.get("custom_parameters"), dict) else {}
    if not cp and isinstance(payload.get("custom_parameters"), dict):
        cp = payload.get("custom_parameters") or {}

    def _first_clean(*vals) -> str:
        for v in vals:
            s = str(v or "").strip()
            if s and s.lower() not in ("unknown", "none", "null", "n/a"):
                return s
        return ""

    return {
        "did": _first_clean(
            st.get("to"), st.get("toNumber"), st.get("callerId"), st.get("did"),
            payload.get("to"), payload.get("toNumber"), cp.get("did"), cp.get("to"),
        ),
        "caller": _first_clean(
            st.get("from"), st.get("fromNumber"), st.get("customerNumber"), st.get("caller"),
            payload.get("from"), payload.get("fromNumber"), payload.get("customerNumber"),
            cp.get("caller"), cp.get("from"),
        ),
        "call_sid": _first_clean(
            st.get("call_sid"), st.get("callSid"), payload.get("call_sid"), payload.get("callSid"),
        ),
        "tenant_id": _first_clean(
            cp.get("tenant_id"), st.get("tenant_id"), payload.get("tenant_id"),
        ),
    }

load_dotenv()


def _allowed_origins() -> list[str]:
    raw = os.getenv("ALLOWED_ORIGINS", "http://localhost:5173,http://localhost:8080")
    origins = [o.strip() for o in raw.split(",") if o.strip() and o.strip() != "*"]
    return origins or ["http://localhost:5173"]


def _ws_secret() -> str:
    return (
        os.getenv("PIPELINE_WS_SECRET", "").strip()
        or os.getenv("VOICELINK_WEBHOOK_SECRET", "").strip()
        or os.getenv("JWT_SECRET", "").strip()
    )


def sign_ws_token(tenant_id: str, call_id: str = "", ttl_sec: int = 3600) -> str:
    secret = _ws_secret()
    if not secret:
        return ""
    payload = json.dumps({"tid": tenant_id, "cid": call_id, "exp": int(time.time()) + ttl_sec}, separators=(",", ":"))
    b64 = base64.urlsafe_b64encode(payload.encode()).decode().rstrip("=")
    sig = hmac.new(secret.encode(), b64.encode(), hashlib.sha256).hexdigest()
    return f"{b64}.{sig}"


def verify_ws_token(websocket: WebSocket, expected_tenant_id: str | None = None) -> bool:
    if is_local_mock_mode():
        return True

    token = websocket.query_params.get("token", "").strip()
    if not token:
        auth = websocket.headers.get("authorization", "").strip()
        if auth.lower().startswith("bearer "):
            token = auth[7:].strip()
    if not token:
        return False

    vl_secret = os.getenv("VOICELINK_WEBHOOK_SECRET", "").strip()
    if vl_secret and hmac.compare_digest(token, vl_secret):
        return True

    ws_sec = _ws_secret()
    if not ws_sec or "." not in token:
        return False

    try:
        b64, sig = token.split(".", 1)
        expected_sig = hmac.new(ws_sec.encode(), b64.encode(), hashlib.sha256).hexdigest()
        if not hmac.compare_digest(sig, expected_sig):
            return False
        pad = "=" * ((4 - len(b64) % 4) % 4)
        payload = json.loads(base64.urlsafe_b64decode(b64 + pad).decode())
        if payload.get("exp", 0) < int(time.time()):
            return False
        if payload.get("cid") and payload.get("cid") != websocket.query_params.get("call_id"):
            return False
        if not payload.get("tid") or payload.get("tid") != expected_tenant_id:
            return False
        return True
    except Exception:
        return False


def _get_supabase():
    url = os.getenv("SUPABASE_URL", "").strip()
    key = (os.getenv("SUPABASE_SERVICE_ROLE_KEY") or os.getenv("SUPABASE_KEY") or "").strip()
    if not url or not key:
        return None
    from supabase import create_client
    return create_client(url, key)


_UUID_RE = re.compile(r"^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$")


def _is_uuid(val: str | None) -> bool:
    return bool(val and _UUID_RE.match(str(val).strip()))


def _digits(s: str | None) -> str:
    return "".join(c for c in str(s or "") if c.isdigit())


def _lookup_tenant_by_id(tenant_id: str) -> dict | None:
    sb = _get_supabase()
    if not sb or not tenant_id:
        return None
    try:
        res = sb.table("tenants").select("*").eq("id", tenant_id).limit(1).execute()
        return res.data[0] if res.data else None
    except Exception:
        return None


def _lookup_tenant_by_did(did: str) -> dict | None:
    sb = _get_supabase()
    wanted = _digits(did)
    if not sb or len(wanted) < 10:
        return None
    try:
        # Look up the signed carrier destination without scanning other businesses.
        routes=json.loads(os.getenv("VERIFIED_DIDS_JSON","{}"))
        tenant_id=next((k for k in routes if assigned_did(k)==wanted[-10:]), None)
        if not tenant_id:
            return None
        t=_lookup_tenant_by_id(tenant_id)
        return t if t and _digits(t.get("phone_number"))[-10:]==wanted[-10:] else None
    except (ValueError,TypeError):
        return None


def _is_quota_exhausted(tenant: dict) -> bool:
    used = float(tenant.get("minutes_used") or 0)
    limit = float(tenant.get("minutes_limit") or 300)
    return used >= limit and not bool(tenant.get("overage_enabled"))


def _is_kyc_or_sandbox_allowed(tenant: dict) -> bool:
    return carrier_ready(tenant) or (is_local_mock_mode() and bool(tenant.get("internal_test_sandbox")))


app = FastAPI(
    title="KishnaxAI Voice Agent Pipecat Pipeline",
    description="Inbound real-time reception with configurable processing policy.",
    version="1.2.0",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=_allowed_origins(),
    allow_credentials=True,
    allow_methods=["GET", "POST", "OPTIONS"],
    allow_headers=["Authorization", "Content-Type", "X-Internal-Secret"],
)

app.include_router(webhooks_router)


@app.on_event("startup")
async def _startup_warmup():
    if not processing_ready():
        raise RuntimeError("Processing review required. See README.")
    if not is_local_mock_mode() and (not _ws_secret() or not os.getenv("VOICELINK_WEBHOOK_SECRET")):
        raise RuntimeError("VoiceLink webhook and media authentication required")
    asyncio.create_task(asyncio.to_thread(warmup_pipeline))


@app.get("/")
def root():
    return {"status": "ok", "service": "kishnaxai-pipecat-pipeline", "health": "/health"}


@app.get("/health")
def health():
    return {
        "status": "healthy",
        "service": "pipecat-voice-pipeline",
        "sarvam_configured": bool(os.getenv("SARVAM_API_KEY")),
        "azure_speech_configured": bool(os.getenv("AZURE_SPEECH_KEY")),
        "deepgram_configured": bool(os.getenv("DEEPGRAM_API_KEY")),
        "groq_configured": bool(os.getenv("GROQ_API_KEY")),
        "voicelink_audio_format": resolve_voicelink_audio_format(),
        "voicelink_noise_cancel": resolve_voicelink_noise_cancel(),
    }


@app.post("/v1/voicelink/inbound_call")
async def voicelink_inbound_call(request: Request):
    """
    VoiceLink Dynamic Routing Hook (fail-closed):
    Receives { callerId (our DID), customerNumber (caller), callId, sid }.
    """
    if not verify_voicelink_webhook(request.headers.get("authorization")):
        raise HTTPException(status_code=403, detail="Unauthorized VoiceLink webhook")

    body = await request.json()
    did = body.get("callerId") or body.get("toNumber") or body.get("to") or ""
    caller_number = body.get("customerNumber") or body.get("fromNumber") or body.get("from") or body.get("caller") or "unknown"
    call_id = body.get("callId") or body.get("call_id") or ""

    tenant = _lookup_tenant_by_did(did)
    if not tenant or not tenant.get("is_live"):
        raise HTTPException(status_code=404, detail="No live tenant for DID")

    if not _is_kyc_or_sandbox_allowed(tenant):
        raise HTTPException(status_code=403, detail="KYC_REQUIRED")

    if _is_quota_exhausted(tenant):
        return {
            "deflected": True,
            "reason": "QUOTA_EXHAUSTED",
            "message": "Monthly call minute limit reached. Please contact our desk directly.",
        }

    if not call_id and not is_local_mock_mode():
        raise HTTPException(status_code=400, detail="Carrier call ID required")
    reference = permission_reference(body.get("permissionRef"))
    if permission_required() and not reference:
        raise HTTPException(status_code=403,detail="Use staff route. Pre-call permission reference required.")
    # Persist in-progress call row so post-call webhook can correlate callId
    sb = _get_supabase()
    db_call_id = None
    if sb:
        try:
            ins = sb.table("calls").insert({
                "tenant_id": tenant["id"],
                "caller_number": caller_number,
                "permission_ref": reference,
                "voicelink_call_id": call_id or None,
                "started_at": datetime.now(timezone.utc).isoformat(),
                "status": "in-progress",
            }).execute()
            if ins.data:
                db_call_id = ins.data[0]["id"]
        except Exception:
            previous=sb.table("calls").select("id,status,caller_number,permission_ref").eq("tenant_id",tenant["id"]).eq("voicelink_call_id",call_id).limit(1).execute().data
            if previous and previous[0]["status"]=="in-progress" and previous[0]["caller_number"]==caller_number and previous[0].get("permission_ref")==reference:
                db_call_id=previous[0]["id"]
    if not db_call_id and not is_local_mock_mode():
        raise HTTPException(status_code=503,detail="Call persistence unavailable")

    base_url = os.getenv("PUBLIC_BASE_URL", "http://localhost:8001").rstrip("/")
    ws_base = base_url.replace("https://", "wss://").replace("http://", "ws://")
    ws_token = sign_ws_token(tenant["id"], call_id=db_call_id)

    return {
        "ws_url": f"{ws_base}/v1/voicelink/ws?token={ws_token}&tenant_id={tenant['id']}&call_id={db_call_id}&did={_digits(did)}",
        "webhook_url": f"{base_url}/v1/voicelink/call_status",
    }


@app.post("/v1/voicelink/call_status")
async def voicelink_call_status(request: Request):
    """
    VoiceLink Post-Call Webhook (fail-closed):
    Verifies static Authorization Bearer token, validates callerId (our DID) + callId in Supabase.
    """
    if not verify_voicelink_webhook(request.headers.get("authorization")):
        raise HTTPException(status_code=403, detail="Unauthorized VoiceLink call_status webhook")

    body = await request.json()
    call_id = body.get("callId") or body.get("call_id") or ""
    did = body.get("callerId") or body.get("toNumber") or body.get("to") or ""
    caller_number = body.get("customerNumber") or body.get("fromNumber") or body.get("from") or body.get("caller") or "unknown"
    if not call_id:
        raise HTTPException(status_code=400,detail="Call ID required")
    duration_sec = int(body.get("durationSeconds") or body.get("duration") or 0)
    recording_url = body.get("recordingUrl") or body.get("recording_url")

    tenant = _lookup_tenant_by_did(did)
    if not tenant:
        raise HTTPException(status_code=404, detail="Unknown VoiceLink DID")

    sb = _get_supabase()
    db_call_id = call_id
    missed = str(body.get("status") or body.get("callStatus") or "").lower() in {"missed","busy","no-answer","no_answer","failed"}
    if sb and call_id:
        q = sb.table("calls").select("id").eq("tenant_id", tenant["id"])
        if _is_uuid(call_id):
            q = q.or_(f"id.eq.{call_id},voicelink_call_id.eq.{call_id}")
        else:
            q = q.eq("voicelink_call_id", call_id)
        match = q.limit(1).execute()
        if not match.data and missed and tenant.get("is_live"):
            match = sb.table("calls").insert({"tenant_id":tenant["id"],"caller_number":caller_number,
                "voicelink_call_id":call_id,"started_at":datetime.now(timezone.utc).isoformat(),
                "missed":True,"status":"completed"}).execute()
        if not match.data and not is_local_mock_mode():
            raise HTTPException(status_code=404, detail="Call ID not recognized for tenant")
        if match.data:
            db_call_id = match.data[0]["id"]
            if missed:
                sb.table("calls").update({"missed":True}).eq("tenant_id",tenant["id"]).eq("id",db_call_id).execute()

    res = await handle_call_end(
        call_id=db_call_id,
        tenant_id=tenant["id"],
        recording_url=recording_url,
        duration_sec=duration_sec,
        caller_number=caller_number,
    )
    return {"status": "processed", "result": res}


class _ReplayWebSocket:
    """Thin Starlette WebSocket proxy that replays peeked ASGI receive frames to Pipecat."""

    def __init__(self, ws: WebSocket, buffered: list[dict]):
        self._ws = ws
        self._buffered = list(buffered)

    async def receive(self) -> dict:
        if self._buffered:
            return self._buffered.pop(0)
        return await self._ws.receive()

    def __getattr__(self, name: str):
        return getattr(self._ws, name)


@app.websocket("/v1/voicelink/ws")
async def voicelink_websocket(websocket: WebSocket, tenant_id: str = "", call_id: str = "", did: str = "", caller: str = "unknown"):
    """VoiceLink inbound media WebSocket endpoint (supports Static Bot & Dynamic Routing)."""
    if not verify_ws_token(websocket, expected_tenant_id=tenant_id or None):
        print("[vl-ws] Rejected: invalid or missing WS token")
        await websocket.close(code=1008, reason="Unauthorized")
        return

    await websocket.accept()

    # In Static Bot mode VoiceLink sends caller/to numbers inside the WebSocket `start` frame
    # right after handshake. Peek up to 2 frames cleanly and replay them to Pipecat unchanged.
    buffered_msgs: list[dict] = []
    resolved_tenant_id = tenant_id
    resolved_did = did or os.getenv("VOICELINK_DEFAULT_DID", "").strip()
    resolved_caller = caller or "unknown"
    resolved_vl_call_id = call_id or ""

    if not resolved_tenant_id or not resolved_did or resolved_caller in ("", "unknown"):
        for _ in range(2):
            try:
                msg = await asyncio.wait_for(websocket.receive(), timeout=1.5)
                buffered_msgs.append(msg)
                if msg.get("type") == "websocket.disconnect":
                    break
                raw_text = msg.get("text")
                if not raw_text:
                    continue
                payload = json.loads(raw_text)
                if payload.get("event") == "start":
                    extracted = _extract_voicelink_start_fields(payload)
                    if extracted["did"] and not did:
                        resolved_did = extracted["did"]
                    if extracted["caller"] and resolved_caller in ("", "unknown"):
                        resolved_caller = extracted["caller"]
                    if extracted["call_sid"] and not resolved_vl_call_id:
                        resolved_vl_call_id = extracted["call_sid"]
                    if extracted["tenant_id"] and not resolved_tenant_id:
                        resolved_tenant_id = extracted["tenant_id"]
                    break
            except (asyncio.TimeoutError, ValueError, TypeError):
                break
            except Exception:
                break

    # If client disconnected immediately (e.g., VoiceLink reachability probe) with no `start` frame
    if buffered_msgs and buffered_msgs[-1].get("type") == "websocket.disconnect" and not resolved_did and not resolved_tenant_id:
        return

    tenant = _lookup_tenant_by_id(resolved_tenant_id) if resolved_tenant_id else None
    if not tenant and resolved_did:
        tenant = _lookup_tenant_by_did(resolved_did)

    if not tenant:
        print("[vl-ws] tenant not resolved")
        await websocket.close(code=1008, reason="Tenant not resolved for DID")
        return

    if not tenant.get("is_live") or not _is_kyc_or_sandbox_allowed(tenant) or _is_quota_exhausted(tenant):
        print(f"[vl-ws] Rejected: tenant {tenant.get('id')} kyc_status={tenant.get('kyc_status')} sandbox={tenant.get('internal_test_sandbox')} quota_exhausted={_is_quota_exhausted(tenant)}")
        await websocket.close(code=1008, reason="Quota exhausted or KYC required")
        return

    if resolved_did and _digits(resolved_did)[-10:] != _digits(tenant.get("phone_number"))[-10:]:
        await websocket.close(code=1008,reason="DID mismatch")
        return
    # Bind the caller number to the persisted carrier event, never to a URL hint.
    if call_id and not is_local_mock_mode():
        sb=_get_supabase()
        known=sb.table("calls").select("caller_number,permission_ref").eq("tenant_id",tenant["id"]).eq("id",call_id).eq("status","in-progress").eq("simulated",False).limit(1).execute().data if sb and _is_uuid(call_id) else []
        if not known or (permission_required() and not known[0].get("permission_ref")):
            await websocket.close(code=1008,reason="Call not active")
            return
        resolved_caller=known[0].get("caller_number") or "unknown"
    # Static bot sessions need a durable call row too.
    db_call_id = call_id or None
    if not db_call_id and permission_required():
        await websocket.close(code=1008, reason="Use a permission-gated carrier route")
        return
    if not db_call_id:
        sb = _get_supabase()
        if sb:
            try:
                ins = sb.table("calls").insert({
                    "tenant_id": tenant["id"],
                    "caller_number": resolved_caller,
                    "voicelink_call_id": resolved_vl_call_id or None,
                    "started_at": datetime.now(timezone.utc).isoformat(),
                    "status": "in-progress",
                }).execute()
                if ins.data:
                    db_call_id = ins.data[0]["id"]
            except Exception as e:
                print("[vl-ws] operation failed")

    if not db_call_id and not is_local_mock_mode():
        await websocket.close(code=1011, reason="Call persistence unavailable")
        return
    ws_for_pipeline = _ReplayWebSocket(websocket, buffered_msgs) if buffered_msgs else websocket
    kb_context = await _load_tenant_kb_context(tenant["id"])
    try:
        await run_agent(
            websocket=ws_for_pipeline,
            tenant=tenant,
            caller_number=resolved_caller,
            kb_context=kb_context,
            call_id=db_call_id or resolved_vl_call_id or None,
            use_voicelink_serializer=True,
        )
    except WebSocketDisconnect:
        print(f"[vl-ws] Call disconnected for tenant {tenant['id']}")
    except Exception as e:
        print("[vl-ws] operation failed")
        try:
            await websocket.close()
        except Exception:
            pass


@app.websocket("/ws/call/{tenant_id}")
async def call_websocket(websocket: WebSocket, tenant_id: str, caller: str = "unknown", did: str = ""):
    """Authenticated real-time bi-directional audio/text WebSocket (tenant-agnostic)."""
    if not verify_ws_token(websocket, expected_tenant_id=tenant_id):
        await websocket.close(code=1008, reason="Unauthorized")
        return

    if permission_required() and not is_local_mock_mode():
        await websocket.close(code=1008, reason="Use the authenticated carrier route")
        return
    tenant = _lookup_tenant_by_id(tenant_id)
    if not tenant:
        if is_local_mock_mode():
            tenant = {"id": tenant_id, "business_name": "Tenant Workspace", "agent_name": "Riya", "primary_language": "English", "hours": "9am-7pm Mon-Sat"}
        else:
            await websocket.close(code=1008, reason="Tenant not found")
            return

    if not is_local_mock_mode() and (not tenant.get("is_live") or _is_quota_exhausted(tenant) or not _is_kyc_or_sandbox_allowed(tenant)):
        await websocket.close(code=1008, reason="Quota exhausted or KYC required")
        return

    await websocket.accept()
    kb_context = await _load_tenant_kb_context(tenant["id"])

    try:
        await run_agent(websocket=websocket, tenant=tenant, caller_number=caller, kb_context=kb_context)
    except WebSocketDisconnect:
        print(f"[ws] Call disconnected for tenant {tenant['id']}")
    except Exception as e:
        print("[ws] operation failed")
        try:
            await websocket.close()
        except Exception:
            pass


@app.post("/retention/purge")
async def trigger_retention_purge(request: Request):
    """DPDP data compliance cleanup endpoint (internal secret required)."""
    secret_hdr = request.headers.get("x-internal-secret")
    if not verify_internal_secret(secret_hdr):
        raise HTTPException(status_code=403, detail="Forbidden: invalid X-Internal-Secret")
    res = await purge_expired_recordings()
    return {"status": "ok", "purged": res}


if __name__ == "__main__":
    port = int(os.getenv("PORT", 8001))
    is_dev = os.getenv("APP_ENV", "").strip().lower() in ("", "local_dev", "development") and not os.getenv("RENDER")
    print(f"\n🚀 KishnaxAI Pipecat Pipeline microservice starting on port {port}...")
    uvicorn.run("backend.main:app", host="0.0.0.0", port=port, reload=is_dev)
