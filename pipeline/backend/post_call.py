import os, re, asyncio


def _get_supabase():
    url = os.getenv("SUPABASE_URL", "").strip()
    key = (
        os.getenv("SUPABASE_SERVICE_ROLE_KEY") or os.getenv("SUPABASE_KEY") or ""
    ).strip()
    if not url or not key:
        return None
    from supabase import create_client

    return create_client(url, key)


def _summarize(transcript):
    """Keep a short local summary. The transcript never goes to a second LLM."""
    caller = " ".join(
        x.partition(":")[2].strip()
        for x in transcript.splitlines()
        if x.startswith("Caller:")
    )
    caller = re.sub(r"(?:[+]?[0-9][ -]?){7,}|\S+@\S+", "[private]", caller)
    sentiment = (
        "negative"
        if re.search("complaint|angry|unhappy|नाराज़|शिकायत", caller, re.I)
        else "positive"
        if re.search("thank|great|धन्यवाद", caller, re.I)
        else "neutral"
    )
    return (caller[:240] or "No caller text captured"), sentiment


async def handle_call_end(
    call_id,
    tenant_id,
    recording_url=None,
    duration_sec=0,
    caller_number="unknown",
    transcript="",
):
    # Carrier media is never fetched. Never include caller data in webhook responses.
    if not call_id or not tenant_id:
        return {"saved": False}
    summary, sentiment = _summarize(transcript)

    def commit():
        sb = _get_supabase()
        if not sb:
            return False
        return (
            sb.rpc(
                "reception_finish",
                {
                    "p_tenant": tenant_id,
                    "p_call": call_id,
                    "p_duration": max(0, int(duration_sec)),
                    "p_text": transcript,
                    "p_summary": summary,
                    "p_sentiment": sentiment,
                },
            )
            .execute()
            .data
        )

    return {"saved": bool(await asyncio.to_thread(commit)), "recording_archived": False}
