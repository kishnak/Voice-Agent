from fastapi import APIRouter, Request, HTTPException
from backend.post_call import handle_call_end
from backend.telephony import (
    verify_exotel_signature,
    verify_twilio_signature,
    verify_voicelink_webhook,
    is_local_mock_mode,
)

router = APIRouter(prefix="/webhooks", tags=["webhooks"])


async def _enforce_webhook_auth(request: Request, body_bytes: bytes, form_data: dict | None = None):
    auth_header = request.headers.get("authorization")
    exotel_sig = request.headers.get("x-exotel-signature")
    twilio_sig = request.headers.get("x-twilio-signature")

    if auth_header:
        if not verify_voicelink_webhook(auth_header):
            raise HTTPException(status_code=403, detail="Invalid VoiceLink webhook authorization")
        return

    if twilio_sig:
        if not verify_twilio_signature(str(request.url), form_data or {}, twilio_sig):
            raise HTTPException(status_code=403, detail="Invalid Twilio signature")
        return

    if exotel_sig:
        if not verify_exotel_signature(body_bytes, exotel_sig):
            raise HTTPException(status_code=403, detail="Invalid Exotel signature")
        return

    if not is_local_mock_mode():
        raise HTTPException(status_code=401, detail="Missing webhook authentication")


@router.post("/call-start")
async def call_start_webhook(request: Request):
    """Inbound call webhook (fail-closed)."""
    raw_body = await request.body()
    content_type = request.headers.get("content-type", "")
    if "application/json" in content_type:
        data = await request.json()
    else:
        data = dict(await request.form())

    await _enforce_webhook_auth(request, raw_body, data if isinstance(data, dict) else {})

    caller = data.get("customerNumber") or data.get("From") or data.get("CallFrom") or "unknown"
    to_number = data.get("callerId") or data.get("To") or data.get("CallTo") or "unknown"

    return {
        "status": "ok",
        "action": "connect_websocket",
        "consent": "Namaste, yeh call appointment booking aur quality ke liye record ki jaa rahi hai. Sehmat na hone par aap call kaat sakte hain. This call may be recorded for booking and quality.",
        "caller": caller,
        "to": to_number,
    }


@router.post("/call-end")
async def call_end_webhook(request: Request):
    """Post-call webhook trigger (fail-closed)."""
    raw_body = await request.body()
    content_type = request.headers.get("content-type", "")
    if "application/json" in content_type:
        body = await request.json()
    else:
        body = dict(await request.form())

    await _enforce_webhook_auth(request, raw_body, body if isinstance(body, dict) else {})

    call_id = body.get("callId") or body.get("CallSid") or body.get("call_id")
    tenant_id = body.get("tenant_id") or body.get("AccountSid")
    if not call_id:
        raise HTTPException(status_code=400, detail="Missing call_id")

    duration = int(body.get("durationSeconds") or body.get("Duration") or body.get("duration_sec") or 0)
    recording_url = body.get("recordingUrl") or body.get("RecordingUrl")
    caller = body.get("customerNumber") or body.get("From") or "unknown"

    res = await handle_call_end(
        call_id=call_id,
        tenant_id=tenant_id,
        recording_url=recording_url,
        duration_sec=duration,
        caller_number=caller,
    )
    return {"status": "processed", "result": res}
