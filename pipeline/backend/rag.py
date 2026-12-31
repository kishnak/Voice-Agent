from backend.privacy import provider_key
import os
import hashlib
import math
import re
import httpx


def chunk_text(text: str, chunk_size: int = 500, overlap: int = 50) -> list[str]:
    """Splits raw text into overlapping chunks."""
    words = (text or "").split()
    chunks = []
    start = 0
    while start < len(words):
        end = min(start + chunk_size, len(words))
        chunks.append(" ".join(words[start:end]))
        start += chunk_size - overlap
    return chunks


def _hash_embed(text: str, dim: int = 1536) -> list[float]:
    vec = [0.0] * dim
    tokens = re.findall(r"[a-z0-9\u0900-\u097f]+", str(text or "").lower())
    for t in tokens:
        h = int(hashlib.md5(t.encode()).hexdigest()[:8], 16)
        vec[h % dim] += 1.0
    norm = math.sqrt(sum(x * x for x in vec)) or 1.0
    return [x / norm for x in vec]


async def embed_query(text: str) -> list[float]:
    """Generate 1536-dim embedding for vector similarity search."""
    openai_key = provider_key("OPENAI_API_KEY")
    if openai_key:
        try:
            async with httpx.AsyncClient(timeout=10.0) as client:
                r = await client.post(
                    "https://api.openai.com/v1/embeddings",
                    headers={"Authorization": f"Bearer {openai_key}", "Content-Type": "application/json"},
                    json={"model": os.getenv("EMBEDDING_MODEL", "text-embedding-3-small"), "input": str(text)[:8000]},
                )
                if r.is_success:
                    return r.json()["data"][0]["embedding"]
        except Exception as e:
            print(f"[rag] OpenAI embedding error: {e}")
    return _hash_embed(text, dim=1536)


def _cosine(a: list[float], b: list[float]) -> float:
    return sum(x * y for x, y in zip(a, b))


async def retrieve_relevant_chunks(tenant_id: str, query: str = "", top_k: int = 5) -> str:
    """Retrieves top-k relevant knowledge chunks strictly scoped to `tenant_id` via `match_knowledge_chunks` RPC."""
    supabase_url = os.getenv("SUPABASE_URL", "").strip()
    supabase_key = (os.getenv("SUPABASE_SERVICE_ROLE_KEY") or os.getenv("SUPABASE_KEY") or "").strip()

    if not supabase_url or not supabase_key or not tenant_id:
        return ""

    try:
        from supabase import create_client
        supabase = create_client(supabase_url, supabase_key)
        q_vec = await embed_query(query or "services pricing hours")

        if provider_key("OPENAI_API_KEY"):
            res = supabase.rpc(
                "match_knowledge_chunks",
                {
                    "query_embedding": f"[{','.join(str(x) for x in q_vec)}]",
                    "match_tenant_id": tenant_id,
                    "match_count": top_k,
                },
            ).execute()
            chunks = [row["content"] for row in (res.data or []) if row.get("content")]
            if chunks:
                return "\n\n".join(chunks)

        # Fallback keyword/cosine rank strictly scoped to this tenant_id
        rows = (
            supabase.table("knowledge_chunks")
            .select("content")
            .eq("tenant_id", tenant_id)
            .limit(50)
            .execute()
            .data
            or []
        )
        scored = sorted(
            rows,
            key=lambda r: _cosine(q_vec, _hash_embed(r.get("content", ""))),
            reverse=True,
        )
        return "\n\n".join(r["content"] for r in scored[:top_k] if r.get("content"))
    except Exception as e:
        print(f"[rag] Retrieval error: {e}")
        return ""
