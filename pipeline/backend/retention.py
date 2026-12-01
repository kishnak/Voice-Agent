import os
from datetime import datetime, timedelta, timezone


def _delete_s3_object(key: str):
    """Best-effort delete from AWS S3 Mumbai (primary) or Cloudflare R2 (fallback)."""
    if not key:
        return {"deleted": False, "reason": "no_key"}

    import boto3

    s3_bucket = os.getenv("AWS_S3_BUCKET")
    aws_key = os.getenv("AWS_ACCESS_KEY_ID")
    aws_secret = os.getenv("AWS_SECRET_ACCESS_KEY")
    if s3_bucket and aws_key and aws_secret:
        client = boto3.client(
            "s3",
            region_name=os.getenv("AWS_REGION", "ap-south-1"),
            aws_access_key_id=aws_key,
            aws_secret_access_key=aws_secret,
        )
        client.delete_object(Bucket=s3_bucket, Key=key)
        return {"deleted": True, "provider": "s3-mumbai", "key": key}

    r2_bucket = os.getenv("R2_BUCKET")
    r2_account = os.getenv("R2_ACCOUNT_ID")
    r2_key = os.getenv("R2_ACCESS_KEY_ID")
    r2_secret = os.getenv("R2_SECRET_ACCESS_KEY")
    if r2_bucket and r2_account and r2_key and r2_secret:
        client = boto3.client(
            "s3",
            endpoint_url=f"https://{r2_account}.r2.cloudflarestorage.com",
            aws_access_key_id=r2_key,
            aws_secret_access_key=r2_secret,
        )
        client.delete_object(Bucket=r2_bucket, Key=key)
        return {"deleted": True, "provider": "r2", "key": key}

    return {"deleted": False, "reason": "no_storage_configured", "key": key}


async def purge_expired_recordings():
    """
    DPDP + DoT/TRAI retention enforcement:
    - Call Detail Records (CDR metadata rows) remain locked for 730 days (2 years).
    - legal_hold=True records are NEVER purged or scrubbed.
    - Audio recordings older than 90 days (not on legal_hold) are deleted from S3/R2
      and logged to erasure_audit, keeping the CDR metadata row intact.
    - Caller PII on calls older than 365 days (not on legal_hold) is scrubbed while
      preserving anonymized CDR timestamps & durations for 730-day compliance.
    """
    supabase_url = os.getenv("SUPABASE_URL")
    supabase_key = os.getenv("SUPABASE_SERVICE_ROLE_KEY") or os.getenv("SUPABASE_KEY")

    if not supabase_url or not supabase_key:
        return {"purged_audio": 0, "scrubbed_pii": 0, "cdr_retention_days": 730, "status": "no_supabase"}

    try:
        from supabase import create_client

        supabase = create_client(supabase_url, supabase_key)
        now = datetime.now(timezone.utc)
        now_iso = now.isoformat()
        audio_cutoff = (now - timedelta(days=90)).isoformat()
        pii_cutoff = (now - timedelta(days=365)).isoformat()

        # 1) Purge audio older than 90 days unless legal_hold=true
        audio_res = (
            supabase.table("calls")
            .select("id, tenant_id, recording_url, recording_key, legal_hold, created_at")
            .lt("created_at", audio_cutoff)
            .not_.is_("recording_url", "null")
            .execute()
        )
        purged_audio = 0
        skipped_hold = 0
        for call in audio_res.data or []:
            if call.get("legal_hold"):
                skipped_hold += 1
                continue
            s3_key = call.get("recording_key")
            if s3_key:
                _delete_s3_object(s3_key)
            supabase.table("calls").update(
                {"recording_url": None, "deleted_audio_at": now_iso}
            ).eq("id", call["id"]).execute()
            supabase.table("erasure_audit").insert(
                {
                    "tenant_id": call.get("tenant_id"),
                    "call_id": call["id"],
                    "action": "audio_deleted",
                    "s3_key": s3_key,
                    "note": "90-day DPDP audio retention purge (CDR retained for 730 days)",
                }
            ).execute()
            purged_audio += 1

        # 2) Scrub caller PII older than 365 days unless legal_hold=true (keep CDR metadata until 730 days)
        pii_res = (
            supabase.table("calls")
            .select("id, tenant_id, caller_number, caller_name, legal_hold, created_at")
            .lt("created_at", pii_cutoff)
            .neq("caller_number", "SCRUBBED")
            .execute()
        )
        scrubbed_pii = 0
        for call in pii_res.data or []:
            if call.get("legal_hold"):
                skipped_hold += 1
                continue
            supabase.table("calls").update(
                {"caller_number": "SCRUBBED", "caller_name": "SCRUBBED"}
            ).eq("id", call["id"]).execute()
            supabase.table("erasure_audit").insert(
                {
                    "tenant_id": call.get("tenant_id"),
                    "call_id": call["id"],
                    "action": "pii_scrubbed",
                    "note": "365-day DPDP PII scrub (anonymized CDR locked for 730 days)",
                }
            ).execute()
            scrubbed_pii += 1

        return {
            "purged_audio": purged_audio,
            "scrubbed_pii": scrubbed_pii,
            "skipped_legal_hold": skipped_hold,
            "cdr_retention_days": 730,
            "status": "completed",
        }
    except Exception as e:
        return {"purged_audio": 0, "scrubbed_pii": 0, "error": str(e)}
