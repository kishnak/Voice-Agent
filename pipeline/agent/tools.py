import asyncio
import os
from datetime import datetime, timezone
from zoneinfo import ZoneInfo
import re
from agent.guardrails import detect_emergency, detect_off_topic_query

_IST = ZoneInfo("Asia/Kolkata")


def _get_supabase():
    url = os.getenv("SUPABASE_URL", "").strip()
    key = (
        os.getenv("SUPABASE_SERVICE_ROLE_KEY") or os.getenv("SUPABASE_KEY") or ""
    ).strip()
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
                        "date": {
                            "type": "string",
                            "description": "Date formatted as YYYY-MM-DD in IST",
                        },
                        "time": {
                            "type": "string",
                            "description": "Time in 24hr format HH:MM IST",
                        },
                        "service": {
                            "type": "string",
                            "description": "Service name or consultation requested",
                        },
                        "caller_name": {
                            "type": "string",
                            "description": "Full name of the caller",
                        },
                        "caller_phone": {
                            "type": "string",
                            "description": "CALLER_ID if on file, otherwise valid Indian mobile",
                        },
                    },
                    "required": ["date", "time", "caller_name", "caller_phone"],
                },
            },
        },
        {
            "type": "function",
            "function": {
                "name": "check_slots",
                "description": "Read free IST half-hour slots before booking.",
                "parameters": {
                    "type": "object",
                    "properties": {
                        "date": {"type": "string", "description": "YYYY-MM-DD"}
                    },
                    "required": ["date"],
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
                        "reason": {
                            "type": "string",
                            "description": "Clinic-related reason for escalating to human staff",
                        },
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
                    "properties": {},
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
                        "reason": {
                            "type": "string",
                            "description": "Short reason for disconnecting",
                        },
                        "closing_message": {
                            "type": "string",
                            "description": "Brief polite goodbye sentence in the caller's language",
                        },
                    },
                },
            },
        },
    ]


def _validate_and_normalize_phone(phone):
    digits = re.sub(r"[\s()+-]", "", str(phone or ""))
    digits = re.sub(r"^(?:91|0)(?=\d{10}$)", "", digits)
    if not re.fullmatch(r"[6-9][0-9]{9}", digits):
        return False, "", ""
    return True, "91" + digits, "+91" + digits


def _iso_datetime(date_str, time_str):
    raw = f"{date_str}T{time_str}"
    if not re.fullmatch(r"[0-9]{4}-[0-9]{2}-[0-9]{2}T[0-9]{2}:[0-9]{2}", raw):
        raise ValueError("explicit date and time required")
    dt = datetime.fromisoformat(raw).replace(tzinfo=_IST)
    if dt <= datetime.now(_IST):
        raise ValueError("past slot")
    return dt.isoformat()


def transfer_target(tenant):
    # Only the owner's configured number may receive a live handover.
    _, phone, target = _validate_and_normalize_phone(tenant.get("escalation_number"))
    if not target or any(
        re.sub(r"\D", "", str(tenant.get(k) or ""))[-10:] == phone[-10:]
        for k in ("phone_number", "public_business_number", "_caller")
    ):
        return None
    return target


def _tool(tool_name, args, tenant_id, call_id, tenant):
    sb = _get_supabase()
    if tool_name == "check_slots" and sb and tenant_id:
        date = datetime.strptime(args["date"], "%Y-%m-%d").date()
        rows = (
            sb.rpc("reception_slots", {"p_tenant": tenant_id, "p_date": str(date)})
            .execute()
            .data
        )
        return {
            "ok": True,
            "available_ist": [
                datetime.fromisoformat(r["slot"]).astimezone(_IST).strftime("%H:%M")
                for r in rows
            ],
        }
    if tool_name == "book_appointment":
        raw_phone = args.get("caller_phone")
        ok, phone, _ = _validate_and_normalize_phone(
            tenant.get("_caller") if raw_phone == "CALLER_ID" else raw_phone
        )
        _, caller, _ = _validate_and_normalize_phone(tenant.get("_caller"))
        if not ok or (caller and phone != caller):
            return {
                "ok": False,
                "needs_phone": True,
                "error": "Use the caller's own 10 digit mobile or request staff.",
            }
        try:
            dt = _iso_datetime(args.get("date"), args.get("time"))
        except ValueError:
            return {"ok": False, "error": "Ask for an explicit future time in IST."}
        if (
            not sb
            or not tenant_id
            or not call_id
            or not args.get("caller_name", "").strip()
        ):
            return {"ok": False, "error": "No verified booking. Ask staff."}
        params = {
            "datetime": dt,
            "name": args["caller_name"],
            "phone": phone,
            "call_id": call_id,
            "status": "confirmed" if caller else "pending",
            "request_key": f"{call_id}:{dt}",
            "service": args.get("service") or "Appointment",
        }
        row = (
            sb.rpc("reception_write", {"p_tenant": tenant_id, "p_input": params})
            .execute()
            .data
        )
        if (
            not row
            or not row.get("id")
            or row.get("tenant_id") != tenant_id
            or row.get("status") != params["status"]
        ):
            return {"ok": False, "error": "Unable to verify slot. Ask staff."}
        return {
            "ok": True,
            "confirmed": row["status"] == "confirmed",
            "booking_id": row["id"],
            "datetime": dt,
            "whatsapp_sent": False,
            "sms_sent": False,
        }
    if tool_name == "lookup_contact":
        _, phone, _ = _validate_and_normalize_phone(tenant.get("_caller"))
        if sb and phone and tenant_id:
            rows = (
                sb.table("contacts")
                .select("id")
                .eq("tenant_id", tenant_id)
                .eq("phone", phone)
                .limit(1)
                .execute()
            )
            return {"returning": bool(rows.data)}
    if tool_name == "escalate_to_human":
        reason = str(args.get("reason") or "Staff requested")[:160]
        if detect_off_topic_query(reason) and not detect_emergency(reason):
            return {"ok": False, "rejected": True}
        target = transfer_target(tenant) if tenant.get("_can_transfer", False) else None
        logged = False
        if sb and tenant_id and call_id:
            updated = (
                sb.table("calls")
                .update(
                    {
                        "escalated": True,
                        "transfer_state": "requested" if target else "review",
                        "handover_context": reason,
                    }
                )
                .eq("id", call_id)
                .eq("tenant_id", tenant_id)
                .execute()
            )
            logged = bool(updated.data)
        if target:
            return {
                "ok": True,
                "_action": "transfer",
                "target": target,
                "transfer_requested": True,
                "callback_logged": logged,
            }
        return {
            "ok": logged,
            "callback_logged": logged,
            "live_transfer_available": False,
        }
    if tool_name == "end_call":
        return {
            "ok": True,
            "_action": "end_call",
            "reason": "end_call",
            "closing_message": "",
        }
    return {"ok": False, "sent": False, "error": "Action unavailable."}


async def execute_tool(
    tool_name: str, args: dict, tenant_id=None, call_id=None, tenant=None
):
    try:
        return await asyncio.to_thread(
            _tool, tool_name, args or {}, tenant_id, call_id, tenant or {}
        )
    except Exception:
        # A timeout can hide a successful commit. Never promise either outcome.
        return {
            "ok": False,
            "error": "Action unverified. Ask the desk to check before retrying.",
        }
