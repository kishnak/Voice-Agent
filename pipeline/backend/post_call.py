import os
import re
from datetime import datetime, timezone
import httpx

_UUID_RE = re.compile(r"^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$")


def _is_uuid(val: str | None) -> bool:
    return bool(val and _UUID_RE.match(str(val).strip()))


def _get_supabase():
    url = os.getenv("SUPABASE_URL", "").strip()
    key = (os.getenv("SUPABASE_SERVICE_ROLE_KEY") or os.getenv("SUPABASE_KEY") or "").strip()
    if not url or not key:
        return None
    from supabase import create_client
    return create_client(url, key)


async def _archive_recording_to_india_s3(recording_url: str, tenant_slug: str, call_id: str) -> tuple[str | None, str | None]:
    """Pull VoiceLink recordingUrl into our Mumbai S3 (ap-south-1) or R2 bucket before VoiceLink's 30-day purge."""
    if not recording_url or str(recording_url).startswith("mock://"):
        return None, None

    s3_bucket = os.getenv("AWS_S3_BUCKET", "").strip()
    s3_key_id = os.getenv("AWS_ACCESS_KEY_ID", "").strip()
    s3_secret = os.getenv("AWS_SECRET_ACCESS_KEY", "").strip()
    s3_region = os.getenv("AWS_REGION", "ap-south-1").strip()

    r2_account = os.getenv("R2_ACCOUNT_ID", "").strip()
    r2_key_id = os.getenv("R2_ACCESS_KEY_ID", "").strip()
    r2_secret = os.getenv("R2_SECRET_ACCESS_KEY", "").strip()
    r2_bucket = os.getenv("R2_BUCKET_NAME") or os.getenv("R2_BUCKET", "voice-recordings")

    now = datetime.now(timezone.utc)
    ext = "wav" if str(recording_url).lower().endswith(".wav") else "mp3"
    key = f"{tenant_slug}/{now.year}/{now.month:02d}/{call_id}.{ext}"

    try:
        async with httpx.AsyncClient(timeout=30.0) as client:
            resp = await client.get(recording_url)
            resp.raise_for_status()
            audio_bytes = resp.content
            content_type = resp.headers.get("content-type", "audio/mpeg")
    except Exception as e:
        print(f"[post_call] Failed to download upstream recording: {e}")
        return recording_url, None

    try:
        import boto3
        if s3_bucket and s3_key_id and s3_secret:
            s3 = boto3.client("s3", region_name=s3_region, aws_access_key_id=s3_key_id, aws_secret_access_key=s3_secret)
            s3.put_object(Bucket=s3_bucket, Key=key, Body=audio_bytes, ContentType=content_type)
            signed = s3.generate_presigned_url("get_object", Params={"Bucket": s3_bucket, "Key": key}, ExpiresIn=3600)
            return signed, key
        if r2_account and r2_key_id and r2_secret:
            r2 = boto3.client(
                "s3",
                endpoint_url=f"https://{r2_account}.r2.cloudflarestorage.com",
                aws_access_key_id=r2_key_id,
                aws_secret_access_key=r2_secret,
            )
            r2.put_object(Bucket=r2_bucket, Key=key, Body=audio_bytes, ContentType=content_type)
            signed = r2.generate_presigned_url("get_object", Params={"Bucket": r2_bucket, "Key": key}, ExpiresIn=3600)
            return signed, key
    except Exception as e:
        print(f"[post_call] S3/R2 archive upload error: {e}")

    return recording_url, None


async def handle_call_end(
    call_id: str,
    tenant_id: str | None = None,
    recording_url: str | None = None,
    duration_sec: int = 0,
    caller_number: str = "unknown",
    transcript: str = "",
):
    """Post-call processing pipeline: summary, sentiment, Mumbai S3 archive, legal_hold, billing, email, WhatsApp."""
    groq_key = os.getenv("GROQ_API_KEY", "").strip()
    resend_key = os.getenv("RESEND_API_KEY", "").strip()

    sb = _get_supabase()
    tenant = {}
    owner_email = ""
    escalated = False
    db_call_id = call_id if _is_uuid(call_id) else None
    existing_summary = ""
    existing_sentiment = ""
    already_billed = False

    if sb and tenant_id:
        try:
            t_res = sb.table("tenants").select("*").eq("id", tenant_id).limit(1).execute()
            if t_res.data:
                tenant = t_res.data[0]
                owner_id = tenant.get("owner_id")
                if owner_id:
                    u_res = sb.table("users").select("email").eq("id", owner_id).limit(1).execute()
                    if u_res.data:
                        owner_email = u_res.data[0].get("email") or ""
            if call_id:
                c_query = sb.table("calls").select("id, escalated, transcript, summary, sentiment")
                if db_call_id:
                    c_query = c_query.eq("id", db_call_id)
                else:
                    c_query = c_query.eq("voicelink_call_id", call_id)
                c_res = c_query.limit(1).execute()
                if c_res.data:
                    db_call_id = c_res.data[0].get("id")
                    escalated = bool(c_res.data[0].get("escalated"))
                    existing_summary = c_res.data[0].get("summary") or ""
                    existing_sentiment = c_res.data[0].get("sentiment") or ""
                    if not transcript:
                        transcript = c_res.data[0].get("transcript") or ""
            if db_call_id:
                u_log = sb.table("usage_logs").select("id, minutes").eq("call_id", db_call_id).limit(1).execute()
                if u_log.data:
                    already_billed = True
        except Exception as e:
            print(f"[post_call] Supabase tenant lookup error: {e}")

    summary = existing_summary or "• Caller enquired about business services.\n• Reception details shared."
    sentiment = existing_sentiment or "neutral"

    # 1. Groq 3-bullet summary + sentiment analysis (skip if already summarized)
    if groq_key and transcript and not existing_summary:
        try:
            from groq import Groq
            from agent.fallback_chain import resolve_groq_model
            client = Groq(api_key=groq_key)
            resp = client.chat.completions.create(
                model=resolve_groq_model(groq_key, os.getenv("GROQ_MODEL", "openai/gpt-oss-20b")),
                messages=[
                    {
                        "role": "system",
                        "content": "Summarize this call transcript in 2-3 short bullet points starting with '• '. Then output 'SENTIMENT: positive|neutral|negative' on a new line.",
                    },
                    {"role": "user", "content": f"Transcript:\n{transcript}"},
                ],
                max_tokens=250,
            )
            content = resp.choices[0].message.content or ""
            lines = [line.strip() for line in content.split("\n") if line.strip()]
            bullets = [l for l in lines if l.startswith("•")]
            if bullets:
                summary = "\n".join(bullets[:3])
            for l in lines:
                if "SENTIMENT:" in l.upper():
                    s = l.split(":")[-1].strip().lower()
                    if s in ("positive", "neutral", "negative"):
                        sentiment = s
        except Exception as e:
            print(f"[post_call] Groq summary error: {e}")

    # 2. Recording archive (skip completely in Privacy Mode: call_recording == 0)
    privacy_mode = int(tenant.get("call_recording", 1) or 0) == 0
    archived_url = None
    recording_key = None
    if not privacy_mode and recording_url:
        archived_url, recording_key = await _archive_recording_to_india_s3(
            recording_url, tenant.get("slug", "tenant"), call_id
        )

    # 3. Persist call update, legal_hold & usage metering (idempotent across WS finally + Call Event webhook)
    legal_hold = bool(escalated or sentiment == "negative")
    minutes = round(max(0, int(duration_sec or 0)) / 60.0, 2)
    cost_inr = round(minutes * 2.35, 2)  # India-resident 50/50 blended baseline (ex-GST)

    if sb and db_call_id:
        try:
            patch = {
                "ended_at": datetime.now(timezone.utc).isoformat(),
                "summary": summary,
                "sentiment": sentiment,
                "legal_hold": legal_hold,
                "resolved": not escalated,
                "status": "completed",
            }
            if int(duration_sec or 0) > 0:
                patch["duration_sec"] = int(duration_sec)
            if privacy_mode:
                patch["recording_url"] = None
                patch["recording_key"] = None
            elif archived_url:
                patch["recording_url"] = archived_url
                patch["recording_key"] = recording_key
            if transcript:
                patch["transcript"] = transcript
            sb.table("calls").update(patch).eq("id", db_call_id).execute()

            if tenant_id and not already_billed:
                sb.table("usage_logs").insert({
                    "tenant_id": tenant_id,
                    "call_id": db_call_id,
                    "minutes": minutes,
                    "cost_inr": cost_inr,
                    "billed_at": datetime.now(timezone.utc).isoformat(),
                }).execute()
                prev_used = float(tenant.get("minutes_used") or 0)
                sb.table("tenants").update({"minutes_used": round(prev_used + minutes, 2)}).eq("id", tenant_id).execute()
        except Exception as e:
            print(f"[post_call] Supabase update error: {e}")

    # 4. Resend email notification to real tenant owner (once per call)
    if resend_key and owner_email and not already_billed:
        try:
            import resend
            resend.api_key = resend_key
            biz_name = tenant.get("business_name") or tenant.get("name") or "Your Business"
            resend.Emails.send({
                "from": os.getenv("RESEND_FROM", "KishnaxAI <onboarding@resend.dev>"),
                "to": [owner_email],
                "subject": f"Call summary — {biz_name} ({caller_number})",
                "text": (
                    f"Caller: {caller_number}\nDuration: {duration_sec}s\nSentiment: {sentiment}\n\n"
                    f"{summary}\n\n— KishnaxAI (MSME Registered) Receptionist"
                ),
            })
        except Exception as e:
            print(f"[post_call] Resend email error: {e}")

    # 5. WhatsApp alert to tenant escalation_number if negative or escalated (once per call)
    esc_num = tenant.get("escalation_number") or ""
    if (sentiment == "negative" or escalated) and esc_num and not already_billed:
        msg91_key = os.getenv("MSG91_AUTH_KEY", "").strip()
        wa_num = os.getenv("MSG91_WHATSAPP_NUMBER", "").strip()
        if msg91_key and wa_num:
            try:
                digits = "".join(c for c in esc_num if c.isdigit())
                if len(digits) == 10:
                    digits = f"91{digits}"
                async with httpx.AsyncClient(timeout=8.0) as client:
                    wa_resp = await client.post(
                        "https://api.msg91.com/api/v5/whatsapp/whatsapp-outbound-message/",
                        headers={"authkey": msg91_key, "content-type": "application/json"},
                        json={
                            "integrated_number": wa_num,
                            "content_type": "template",
                            "payload": {
                                "to": digits,
                                "type": "template",
                                "template": {
                                    "name": os.getenv("MSG91_WHATSAPP_TEMPLATE", "urgent_call_alert"),
                                    "language": {"code": "en", "policy": "deterministic"},
                                    "components": [{"type": "body", "parameters": [{"type": "text", "text": summary[:200]}]}],
                                },
                            },
                        },
                    )
                    if not wa_resp.is_success:
                        print(f"[post_call] MSG91 alert HTTP {wa_resp.status_code}: {wa_resp.text[:200]}")
            except Exception as e:
                print(f"[post_call] MSG91 alert error: {e}")

    return {
        "summary": summary,
        "sentiment": sentiment,
        "duration_sec": duration_sec,
        "legal_hold": legal_hold,
        "privacy_mode": privacy_mode,
        "recording_archived": bool(archived_url),
    }
