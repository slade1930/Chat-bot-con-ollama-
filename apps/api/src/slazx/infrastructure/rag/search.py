from __future__ import annotations

import math
from uuid import UUID

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from slazx.infrastructure.db.models import Document, DocumentChunk


def cosine_similarity(a: list[float], b: list[float]) -> float:
    if not a or not b or len(a) != len(b):
        return 0.0
    dot = sum(x * y for x, y in zip(a, b))
    na = math.sqrt(sum(x * x for x in a))
    nb = math.sqrt(sum(y * y for y in b))
    if na == 0 or nb == 0:
        return 0.0
    return dot / (na * nb)


async def retrieve_chunks(
    session: AsyncSession,
    conversation_id: UUID,
    query_embedding: list[float],
    *,
    top_k: int = 4,
    min_score: float = 0.25,
) -> list[dict]:
    """Recupera los fragmentos más relevantes de una conversación por similitud coseno."""
    rows = (
        await session.execute(
            select(DocumentChunk, Document.filename, Document.id.label("doc_id"))
            .join(Document, Document.id == DocumentChunk.document_id)
            .where(
                DocumentChunk.conversation_id == conversation_id,
                DocumentChunk.embedding.isnot(None),
            )
        )
    ).all()

    scored: list[tuple[float, dict]] = []
    for chunk, filename, doc_id in rows:
        score = cosine_similarity(query_embedding, chunk.embedding or [])
        if score >= min_score:
            scored.append((score, {
                "chunk_id": str(chunk.id),
                "document_id": str(doc_id),
                "filename": filename,
                "content": chunk.content,
                "score": round(score, 4),
            }))
    scored.sort(key=lambda x: x[0], reverse=True)
    return [item for _, item in scored[:top_k]]
