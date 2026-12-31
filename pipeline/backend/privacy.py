"""Operator attestations are release gates, not a geolocation service."""

import os
import re


def permission_required():
    return os.getenv("REQUIRE_CALL_PERMISSION_REF") == "true" or reviewed_transfers()


def permission_reference(value):
    # A pointer to evidence at the ingress/IVR, never an ID document or transcript.
    return (
        value
        if isinstance(value, str) and re.fullmatch(r"perm_[A-Za-z0-9_-]{8,100}", value)
        else None
    )


def reviewed_transfers():
    return (
        os.getenv("PROCESSING_POLICY") == "reviewed_international"
        and os.getenv("TRANSFER_REVIEWED") == "true"
    )


def processing_ready():
    if os.getenv("APP_ENV") == "local_dev" and os.getenv("MOCK_MODE") == "true":
        return not os.getenv("SUPABASE_URL")
    if not all(
        os.getenv(k) == "true"
        for k in (
            "PROCESSORS_REVIEWED",
            "SUPABASE_INDIA_VERIFIED",
            "CARRIER_RECORDING_OFF",
        )
    ):
        return False
    if not os.getenv("SUPABASE_SERVICE_ROLE_KEY") or not os.getenv("SUPABASE_URL"):
        return False
    return reviewed_transfers() or (
        os.getenv("PROCESSING_POLICY", "india_only") == "india_only"
        and os.getenv("RUNTIME_COUNTRY") == "IN"
        and not os.getenv("RENDER")
    )


def provider_key(name: str) -> str:
    if os.getenv("MOCK_MODE", "").lower() in ("true", "1", "yes"):
        return ""
    if name not in ("SARVAM_API_KEY", "AZURE_SPEECH_KEY") and not reviewed_transfers():
        return ""
    if name == "AZURE_SPEECH_KEY" and os.getenv(
        "AZURE_SPEECH_REGION", "centralindia"
    ) not in ("centralindia", "southindia", "westindia"):
        return ""
    return os.getenv(name, "").strip()


def assigned_did(tenant_id: str) -> str:
    """Unique inbound carrier allocation, kept in operator-controlled configuration."""
    import json

    def normalized(n):
        d = re.sub(r"[\s()+-]", "", str(n or ""))
        d = re.sub(r"^(?:91|0)(?=\d{10}$)", "", d)
        return d if re.fullmatch(r"[1-9][0-9]{9}", d) else ""

    try:
        routes = json.loads(os.getenv("VERIFIED_DIDS_JSON", "{}"))
        did = normalized(routes.get(tenant_id))
        if did and sum(normalized(v) == did for v in routes.values()) == 1:
            return did
    except (ValueError, AttributeError):
        pass
    return ""


def carrier_ready(t: dict) -> bool:
    did = assigned_did(t.get("id"))
    return bool(
        did
        and t.get("kyc_status") == "approved"
        and t.get("subscription_status") == "active"
        and (not t.get("is_bfsi") or t.get("bfsi_160_verified"))
        and re.sub(r"\D", "", str(t.get("phone_number") or ""))
        in {did, "91" + did, "0" + did}
        and all(
            re.sub(r"\D", "", str(t.get(k) or ""))[-10:] != did
            for k in ("public_business_number", "escalation_number")
        )
    )
