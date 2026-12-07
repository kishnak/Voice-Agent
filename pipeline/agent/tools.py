import asyncio
import os
from datetime import datetime, timezone
from zoneinfo import ZoneInfo
import httpx
from agent.guardrails import detect_emergency, detect_off_topic_query

_IST = ZoneInfo("Asia/Kolkata")


def _get_supabase():
    url = os.getenv("SUPABASE_URL", "").strip()
    key = (os.getenv("SUPABASE_SERVICE_ROLE_KEY") or os.getenv("SUPABASE_KEY") or "").strip()
    if not url or not key:
        return None
    try:
        from supabase import create_client
        return create_client(url, key)
    except Exception:
        return None


def get_tools_schema():
    """Returns OpenAI/Groq function calling schemas."""
    return [
        {
            "type": "function",
            "function": {
                "name": "book_appointment",
                "description": "Book an appointment for the caller once you have date, time, caller name, and a valid 10-digit mobile number.",
                "parameters": {
                    "type": "object",
                    "properties": {
                        "date": {"type": "string", "description": "Date formatted as YYYY-MM-DD in IST"},
                        "time": {"type": "string", "description": "Time in 24hr format HH:MM IST"},
                        "service": {"type": "string", "description": "Service name or consultation requested"},
                        "caller_name": {"type": "string", "description": "Full name of the caller"},
                        "caller_phone": {"type": "string", "description": "Valid 10-digit Indian mobile number (with or without +91)"},
                    },
                    "required": ["date", "time", "caller_name", "caller_phone"],
                },
            },
        },
        {
            "type": "function",
            "function": {
                "name": "send_sms",
                "description": "Send an SMS with verified business info or booking confirmation details",
                "parameters": {
                    "type": "object",
                    "properties": {
                        "phone": {"type": "string", "description": "Recipient 10-digit phone number"},
                        "message": {"type": "string", "description": "Text message body"},
                    },
                    "required": ["phone", "message"],
                },
            },
        },
        {
            "type": "function",
            "function": {
                "name": "send_email",
                "description": "Send an email to the caller or business desk",
                "parameters": {
                    "type": "object",
                    "properties": {
                        "email": {"type": "string", "description": "Target email address"},
                        "subject": {"type": "string", "description": "Subject line"},
                        "body": {"type": "string", "description": "Email content"},
                    },
                    "required": ["email", "subject", "body"],
                },
            },
        },
        {
            "type": "function",
            "function": {
                "name": "escalate_to_human",
                "description": (
                    "Transfer call or log urgent callback to clinic manager or emergency desk ONLY for "
                    "medical emergencies or genuine clinic/appointment requests — NEVER for off-topic "
                    "queries like recipes, weather, banking, or general trivia."
                ),
                "parameters": {
                    "type": "object",
                    "properties": {
                        "reason": {"type": "string", "description": "Clinic-related reason for escalating to human staff"},
                    },
                },
            },
        },
        {
            "type": "function",
            "function": {
                "name": "lookup_contact",
                "description": "Look up existing caller record strictly within this tenant by phone number",
                "parameters": {
                    "type": "object",
                    "properties": {
                        "phone": {"type": "string", "description": "Phone number to check"},
                    },
                    "required": ["phone"],
                },
            },
        },
        {
            "type": "function",
            "function": {
                "name": "end_call",
                "description": (
                    "Disconnect and end the current phone call when the caller asks to cut/hang up/disconnect "
                    "or finishes saying goodbye."
                ),
                "parameters": {
                    "type": "object",
                    "properties": {
                        "reason": {"type": "string", "description": "Short reason for disconnecting"},
                        "closing_message": {"type": "string", "description": "Brief polite goodbye sentence in the caller's language"},
                    },
                },
            },
        },
    ]


def _validate_and_normalize_phone(phone: str | None) -> tuple[bool, str, str]:
    """Validate >=10-digit phone number and normalize to (ok, digits_91, e164)."""
    raw = str(phone or "").strip()
    if not raw or raw.lower() in ("unknown", "none", "n/a", "na", "null"):
        return False, "", ""
    digits = "".join(c for c in raw if c.isdigit())
    if len(digits) == 11 and digits.startswith("0"):
        digits = digits[1:]
    if len(digits) < 10 or len(digits) > 13 or set(digits) == {"0"}:
        return False, "", ""
    if len(digits) == 10:
        norm = f"91{digits}"
        return True, norm, f"+{norm}"
    return True, digits, f"+{digits}"


def _normalize_phone(phone: str) -> str:
    ok, norm, _ = _validate_and_normalize_phone(phone)
    if ok:
        return norm
    digits = "".join(c for c in str(phone or "") if c.isdigit())
    if len(digits) == 10:
        return f"91{digits}"
    return digits


def _iso_datetime(date_str: str, time_str: str) -> str:
    d = date_str.strip() if date_str and len(date_str.strip()) == 10 else datetime.now(_IST).strftime("%Y-%m-%d")
    raw_t = (time_str or "").strip()
    hh, mm, ss = 10, 0, 0
    if ":" in raw_t:
        parts = raw_t.split(":")
        try:
            hh = max(0, min(23, int(parts[0])))
            mm = max(0, min(59, int(parts[1][:2])))
            if len(parts) > 2:
                ss = max(0, min(59, int(parts[2][:2])))
        except ValueError:
            hh, mm, ss = 10, 0, 0
    return f"{d}T{hh:02d}:{mm:02d}:{ss:02d}+05:30"


async def _send_msg91_whatsapp(phone: str, message: str) -> bool:
    key = os.getenv("MSG91_AUTH_KEY", "").strip()
    num = os.getenv("MSG91_WHATSAPP_NUMBER", "").strip()
    ok, to, _ = _validate_and_normalize_phone(phone)
    if not key or not num or not ok or not to:
        return False
    try:
        async with httpx.AsyncClient(timeout=8.0) as client:
            r = await client.post(
                "https://api.msg91.com/api/v5/whatsapp/whatsapp-outbound-message/",
                headers={"authkey": key, "content-type": "application/json"},
                json={
                    "integrated_number": num,
                    "content_type": "template",
                    "payload": {
                        "to": to,
                        "type": "template",
                        "template": {
                            "name": os.getenv("MSG91_WHATSAPP_TEMPLATE", "appointment_confirmation"),
                            "language": {"code": "en", "policy": "deterministic"},
                            "components": [{"type": "body", "parameters": [{"type": "text", "text": message[:500]}]}],
                        },
                    },
                },
            )
            if not r.is_success:
                print(f"[tools] MSG91 WhatsApp HTTP {r.status_code}: {r.text[:200]}")
                return False
        return True
    except Exception as e:
        print(f"[tools] MSG91 WhatsApp error: {e}")
        return False


async def execute_tool(tool_name: str, args: dict, tenant_id: str = None, call_id: str = None, tenant: dict = None):
    """Executes real Supabase + Cal.com + MSG91 + Resend side effects scoped strictly by tenant_id."""
    sb = _get_supabase()
    args = args or {}

    if tool_name == "book_appointment":
        date = str(args.get("date") or "").strip()
        time_str = str(args.get("time") or "").strip()
        service = str(args.get("service") or "Consultation").strip()
        caller_name = str(args.get("caller_name") or "Caller").strip()
        raw_phone = args.get("caller_phone")

        phone_ok, norm_phone, e164_phone = _validate_and_normalize_phone(raw_phone)
        if not phone_ok:
            return {
                "ok": False,
                "needs_phone": True,
                "error": "Ask the caller for their 10-digit mobile number before booking.",
            }

        dt_iso = _iso_datetime(date, time_str)
        effective_date = dt_iso[:10]
        cal_event_id = None

        # Optional Cal.com v2 booking
        cal_key = os.getenv("CALCOM_API_KEY", "").strip()
        if cal_key:
            try:
                async with httpx.AsyncClient(timeout=8.0) as client:
                    r = await client.post(
                        f"{os.getenv('CALCOM_BASE_URL', 'https://api.cal.com')}/v2/bookings",
                        headers={
                            "Authorization": f"Bearer {cal_key}",
                            "Content-Type": "application/json",
                            "cal-api-version": "2024-08-13",
                        },
                        json={
                            "start": dt_iso,
                            "attendee": {
                                "name": caller_name,
                                "email": "caller@example.com",
                                "phoneNumber": e164_phone,
                                "timeZone": "Asia/Kolkata",
                            },
                            "metadata": {"service": service, "tenant_id": tenant_id or ""},
                        },
                    )
                    if r.is_success:
                        data = r.json()
                        cal_event_id = (data.get("data") or data).get("uid")
            except Exception as e:
                print(f"[tools] Cal.com error: {e}")

        # Persist contact + appointment in Supabase scoped to tenant_id
        if sb and tenant_id:
            try:
                contact_id = None
                existing = sb.table("contacts").select("id").eq("tenant_id", tenant_id).eq("phone", norm_phone).limit(1).execute()
                if existing.data:
                    contact_id = existing.data[0]["id"]
                    sb.table("contacts").update({"name": caller_name, "last_called": datetime.now(timezone.utc).isoformat()}).eq("id", contact_id).execute()
                else:
                    ins_c = sb.table("contacts").insert({
                        "tenant_id": tenant_id,
                        "phone": norm_phone,
                        "name": caller_name,
                        "last_called": datetime.now(timezone.utc).isoformat(),
                    }).execute()
                    if ins_c.data:
                        contact_id = ins_c.data[0]["id"]

                sb.table("appointments").insert({
                    "tenant_id": tenant_id,
                    "contact_id": contact_id,
                    "call_id": call_id,
                    "datetime": dt_iso,
                    "service": service,
                    "status": "confirmed",
                    "cal_event_id": cal_event_id,
                }).execute()

                sb.table("events").insert({
                    "tenant_id": tenant_id,
                    "type": "appointment",
                    "message": f"Booked: {service} ({caller_name}, {norm_phone})",
                    "meta": {"datetime": dt_iso, "phone": norm_phone},
                }).execute()
            except Exception as e:
                print(f"[tools] Supabase book_appointment error: {e}")

        whatsapp_sent = await _send_msg91_whatsapp(
            norm_phone,
            f"Confirmed: {service} for {caller_name} on {effective_date} at {time_str or '10:00'}.",
        )
        return {
            "ok": True,
            "booking_id": cal_event_id,
            "datetime": dt_iso,
            "service": service,
            "caller_name": caller_name,
            "caller_phone": norm_phone,
            "whatsapp_sent": whatsapp_sent,
            "sms_sent": False,
            "message": f"Booked {service} for {caller_name} on {effective_date} at {time_str or '10:00'}.",
        }

    elif tool_name == "send_sms":
        raw_phone = args.get("phone", "")
        message = str(args.get("message") or "").strip()
        phone_ok, to, _ = _validate_and_normalize_phone(raw_phone)
        if not phone_ok:
            return {"ok": False, "sent": False, "reason": "Valid 10-digit mobile number required."}

        key = os.getenv("MSG91_AUTH_KEY", "").strip()
        template_id = os.getenv("MSG91_SMS_TEMPLATE_ID", "").strip()
        if not key or not template_id:
            return {"ok": False, "sent": False, "reason": "SMS provider not configured."}

        try:
            async with httpx.AsyncClient(timeout=8.0) as client:
                r = await client.post(
                    "https://control.msg91.com/api/v5/flow/",
                    headers={"authkey": key, "content-type": "application/json"},
                    json={
                        "template_id": template_id,
                        "short_url": "0",
                        "recipients": [{"mobiles": to, "message": message, "var1": message}],
                    },
                )
                if not r.is_success:
                    print(f"[tools] MSG91 SMS HTTP {r.status_code}: {r.text[:200]}")
                    return {"ok": False, "sent": False, "reason": f"SMS provider error HTTP {r.status_code}."}
        except Exception as e:
            print(f"[tools] MSG91 SMS error: {e}")
            return {"ok": False, "sent": False, "reason": f"SMS delivery failed: {e}"}

        if sb and tenant_id:
            try:
                sb.table("events").insert({"tenant_id": tenant_id, "type": "sms", "message": f"SMS sent to {to}"}).execute()
            except Exception:
                pass
        return {"ok": True, "sent": True, "phone": to}

    elif tool_name == "send_email":
        email = str(args.get("email") or "").strip()
        subject = str(args.get("subject") or "Booking Information").strip()
        body = str(args.get("body") or "").strip()
        if not email or "@" not in email:
            return {"ok": False, "sent": False, "reason": "Valid email address required."}

        resend_key = os.getenv("RESEND_API_KEY", "").strip()
        if not resend_key:
            return {"ok": False, "sent": False, "reason": "Email provider not configured."}

        try:
            import resend
            resend.api_key = resend_key
            await asyncio.to_thread(
                resend.Emails.send,
                {
                    "from": os.getenv("RESEND_FROM", "KishnaxAI <onboarding@resend.dev>"),
                    "to": [email],
                    "subject": subject,
                    "text": body,
                },
            )
            return {"ok": True, "sent": True, "email": email}
        except Exception as e:
            print(f"[tools] Resend email error: {e}")
            return {"ok": False, "sent": False, "reason": f"Email delivery failed: {e}"}

    elif tool_name == "escalate_to_human":
        reason = str(args.get("reason") or "Caller requested human assistance").strip()
        if detect_off_topic_query(reason) and not detect_emergency(reason):
            return {
                "ok": False,
                "rejected": True,
                "reason": "Off-topic requests cannot be escalated to clinic staff.",
            }

        esc_num = str((tenant or {}).get("escalation_number") or "").strip()
        esc_digits = "".join(c for c in esc_num if c.isdigit())
        has_valid_target = bool(esc_num) and (len(esc_digits) >= 10 or esc_num.lower().startswith("sip:"))

        if sb and tenant_id:
            try:
                if call_id:
                    sb.table("calls").update({"escalated": True, "legal_hold": True}).eq("id", call_id).eq("tenant_id", tenant_id).execute()
                sb.table("events").insert({
                    "tenant_id": tenant_id,
                    "type": "escalation" if has_valid_target else "callback_request",
                    "message": f"{'Escalated' if has_valid_target else 'Urgent callback requested'}: {reason}",
                }).execute()
            except Exception as e:
                print(f"[tools] Supabase escalation error: {e}")

        if has_valid_target:
            return {
                "ok": True,
                "_action": "transfer",
                "target": esc_num,
                "live_transfer_initiated": True,
                "message": f"Transferring caller to human desk ({esc_num}).",
            }
        return {
            "ok": True,
            "live_transfer_available": False,
            "callback_logged": True,
            "message": "No live transfer number is configured; urgent callback request has been logged for our team.",
        }

    elif tool_name == "end_call":
        reason = str(args.get("reason") or "Caller requested call end").strip()
        closing_message = str(args.get("closing_message") or "Thank you for calling. Goodbye!").strip()
        if sb and tenant_id:
            try:
                sb.table("events").insert({
                    "tenant_id": tenant_id,
                    "type": "call_ended",
                    "message": f"Call ended by agent: {reason}",
                }).execute()
            except Exception:
                pass
        return {
            "ok": True,
            "_action": "end_call",
            "reason": reason,
            "closing_message": closing_message,
        }

    elif tool_name == "lookup_contact":
        phone = str(args.get("phone") or "").strip()
        if sb and tenant_id and phone:
            try:
                _, norm, _ = _validate_and_normalize_phone(phone)
                candidates = [p for p in (phone, norm) if p]
                for cand in candidates:
                    res = sb.table("contacts").select("name, notes").eq("tenant_id", tenant_id).eq("phone", cand).limit(1).execute()
                    if res.data:
                        c = res.data[0]
                        return f"Found {c.get('name') or 'caller'} — notes: {c.get('notes') or 'none'}."
            except Exception:
                pass
        return "No prior record found for this number."

    return f"Unknown tool: {tool_name}"
