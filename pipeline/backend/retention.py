import os
from datetime import datetime, timedelta, timezone


async def purge_expired_recordings():
    """Apply an operator-approved content schedule. Preserve holds and unresolved media."""
    from backend.post_call import _get_supabase

    sb = _get_supabase()
    if not sb:
        return {"status": "no_supabase"}
    days = int(os.getenv("CALL_CONTENT_DAYS", "90"))
    if days < 1:
        raise ValueError("Invalid retention period")
    cutoff = (datetime.now(timezone.utc) - timedelta(days=days)).isoformat()
    rows = (
        sb.table("calls")
        .select("id,tenant_id,recording_key,recording_url")
        .lt("created_at", cutoff)
        .eq("status", "completed")
        .eq("legal_hold", False)
        .is_("scrubbed_at", "null")
        .is_("recording_key", "null")
        .is_("recording_url", "null")
        .order("created_at")
        .limit(500)
        .execute()
        .data
    )
    count = deferred = 0
    review = (
        sb.table("calls")
        .select("id", count="exact")
        .lt("created_at", cutoff)
        .or_("recording_key.not.is.null,recording_url.not.is.null")
        .limit(1)
        .execute()
        .count
    )
    for c in rows:
        try:
            sb.rpc(
                "reception_scrub", {"p_call": c["id"], "p_tenant": c["tenant_id"]}
            ).execute()
            count += 1
        except Exception:
            deferred += 1
    return {"scrubbed_pii": count, "deferred": deferred, "legacy_media_review": review}
