import os
from datetime import datetime, timezone
import httpx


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
                "description": "Book an appointment for the caller once you have date, time, caller name, and phone.",
                "parameters": {
                    "type": "object",
                    "properties": {
                        "date": {"type": "string", "description": "Date formatted as YYYY-MM-DD"},
                        "time": {"type": "string", "description": "Time in 24hr format HH:MM"},
                        "service": {"type": "string", "description": "Service name or consultation requested"},
                        "caller_name": {"type": "string", "description": "Full name of the caller"},
                        "caller_phone": {"type": "string", "description": "Phone number with country code"},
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
                        "phone": {"type": "string", "description": "Recipient phone number"},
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
                "description": "Transfer call to human manager or emergency desk",
                "parameters": {
                    "type": "object",
                    "properties": {
                        "reason": {"type": "string", "description": "Reason for escalating to human"},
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
    ]


def _normalize_phone(phone: str) -> str:
    digits = "".join(c for c in str(phone or "") if c.isdigit())
    if len(digits) == 10:
        return f"91{digits}"
    return digits


def _iso_datetime(date_str: str, time_str: str) -> str:
    d = date_str if date_str and len(date_str) == 10 else datetime.now(timezone.utc).strftime("%Y-%m-%d")
    t = time_str if time_str and ":" in time_str else "10:00"
    if len(t) == 5:
        t = f"{t}:00"
    return f"{d}T{t}+05:30"


async def _send_msg91_whatsapp(phone: str, message: str):
    key = os.getenv("MSG91_AUTH_KEY", "").strip()
    num = os.getenv("MSG91_WHATSAPP_NUMBER", "").strip()
    to = _normalize_phone(phone)
    if not key or not num or not to:
        return False
    try:
        async with httpx.AsyncClient(timeout=8.0) as client:
            await client.post(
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
        return True
    except Exception as e:
        print(f"[tools] MSG91 WhatsApp error: {e}")
        return False


async def execute_tool(tool_name: str, args: dict, tenant_id: str = None, call_id: str = None, tenant: dict = None) -> str:
    """Executes real Supabase + Cal.com + MSG91 + Resend side effects scoped strictly by tenant_id."""
    sb = _get_supabase()
    args = args or {}

    if tool_name == "book_appointment":
        date = args.get("date", "")
        time_str = args.get("time", "")
        service = args.get("service") or "Consultation"
        caller_name = args.get("caller_name") or "Caller"
        phone = args.get("caller_phone") or "unknown"
        dt_iso = _iso_datetime(date, time_str)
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
                                "phoneNumber": phone,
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
                existing = sb.table("contacts").select("id").eq("tenant_id", tenant_id).eq("phone", phone).limit(1).execute()
                if existing.data:
                    contact_id = existing.data[0]["id"]
                    sb.table("contacts").update({"name": caller_name, "last_called": datetime.now(timezone.utc).isoformat()}).eq("id", contact_id).execute()
                else:
                    ins_c = sb.table("contacts").insert({
                        "tenant_id": tenant_id,
                        "phone": phone,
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
                    "message": f"Booked: {service} ({caller_name})",
                    "meta": {"datetime": dt_iso},
                }).execute()
            except Exception as e:
                print(f"[tools] Supabase book_appointment error: {e}")

        await _send_msg91_whatsapp(phone, f"Confirmed: {service} for {caller_name} on {date} at {time_str}.")
        return f"Booked {service} for {caller_name} on {date} at {time_str}."

    elif tool_name == "send_sms":
        phone = args.get("phone", "")
        message = args.get("message", "")
        key = os.getenv("MSG91_AUTH_KEY", "").strip()
        if key and phone:
            try:
                async with httpx.AsyncClient(timeout=8.0) as client:
                    await client.post(
                        "https://control.msg91.com/api/v5/flow/",
                        headers={"authkey": key, "content-type": "application/json"},
                        json={"sender": os.getenv("MSG91_SENDER_ID", "VOICEA"), "short_url": "0", "mobiles": _normalize_phone(phone), "message": message},
                    )
            except Exception as e:
                print(f"[tools] MSG91 SMS error: {e}")
        if sb and tenant_id:
            try:
                sb.table("events").insert({"tenant_id": tenant_id, "type": "sms", "message": f"SMS sent to {phone}"}).execute()
            except Exception:
                pass
        return f"SMS sent to {phone}."

    elif tool_name == "send_email":
        email = args.get("email", "")
        subject = args.get("subject") or "Booking Information"
        body = args.get("body", "")
        resend_key = os.getenv("RESEND_API_KEY", "").strip()
        if resend_key and email:
            try:
                import resend
                resend.api_key = resend_key
                resend.Emails.send({
                    "from": os.getenv("RESEND_FROM", "KishnaxAI <onboarding@resend.dev>"),
                    "to": [email],
                    "subject": subject,
                    "text": body,
                })
            except Exception as e:
                print(f"[tools] Resend email error: {e}")
        return f"Email sent to {email}."

    elif tool_name == "escalate_to_human":
        reason = args.get("reason") or "Caller requested human assistance"
        if sb and tenant_id:
            try:
                if call_id:
                    sb.table("calls").update({"escalated": True, "legal_hold": True}).eq("id", call_id).eq("tenant_id", tenant_id).execute()
                sb.table("events").insert({"tenant_id": tenant_id, "type": "escalation", "message": f"Escalated: {reason}"}).execute()
            except Exception as e:
                print(f"[tools] Supabase escalation error: {e}")
        esc_num = (tenant or {}).get("escalation_number") or ""
        return f"Escalated to human desk{f' ({esc_num})' if esc_num else ''}."

    elif tool_name == "lookup_contact":
        phone = args.get("phone", "")
        if sb and tenant_id and phone:
            try:
                res = sb.table("contacts").select("name, notes").eq("tenant_id", tenant_id).eq("phone", phone).limit(1).execute()
                if res.data:
                    c = res.data[0]
                    return f"Found {c.get('name') or 'caller'} — notes: {c.get('notes') or 'none'}."
            except Exception:
                pass
        return "No prior record found for this number."

    return f"Unknown tool: {tool_name}"
