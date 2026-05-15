"""Ticket vector memory: embed resolved tickets into Qdrant for similar-case retrieval."""

from __future__ import annotations

import logging
import uuid

from qdrant_client import QdrantClient
from qdrant_client.models import PointStruct

from app.config import settings
from app.services.ingestion import embed_texts

logger = logging.getLogger(__name__)

SCORE_CUTOFF = 0.30
TOP_K_DEFAULT = 5


def _get_qdrant() -> QdrantClient:
    return QdrantClient(host=settings.qdrant_host, port=settings.qdrant_port)


def index_resolved_ticket(
    ticket_id: str,
    subject: str | None,
    category: str | None,
    summary: str | None,
    resolution_notes: str | None,
    routed_team: str | None,
    priority: str | None,
) -> None:
    """Embed and upsert a resolved ticket into the ticket memory collection."""
    text_parts = [p for p in [subject, category, summary, resolution_notes] if p]
    if not text_parts:
        logger.warning(f"Skipping ticket {ticket_id}: no text to embed")
        return

    text_blob = " | ".join(text_parts)
    embeddings = embed_texts([text_blob])

    point = PointStruct(
        id=str(uuid.uuid5(uuid.NAMESPACE_URL, ticket_id)),
        vector=embeddings[0],
        payload={
            "ticket_id": ticket_id,
            "category": category,
            "routed_team": routed_team,
            "priority": priority,
            "summary": summary or "",
            "resolution_notes": resolution_notes or "",
            "text": text_blob,
        },
    )

    qdrant = _get_qdrant()
    qdrant.upsert(
        collection_name=settings.qdrant_ticket_collection,
        points=[point],
    )
    qdrant.close()
    logger.info(f"Indexed resolved ticket {ticket_id} into {settings.qdrant_ticket_collection}")


def search_similar_tickets(query: str, limit: int = TOP_K_DEFAULT) -> list[dict]:
    """Search the ticket memory collection for similar resolved cases."""
    if not query.strip():
        return []

    query_embedding = embed_texts([query])[0]
    qdrant = _get_qdrant()

    results = qdrant.search(
        collection_name=settings.qdrant_ticket_collection,
        query_vector=query_embedding,
        limit=limit,
        with_payload=True,
    )
    qdrant.close()

    matches = []
    for hit in results:
        if hit.score < SCORE_CUTOFF:
            continue
        payload = hit.payload or {}
        matches.append({
            "ticket_id": payload.get("ticket_id"),
            "category": payload.get("category"),
            "summary": payload.get("summary"),
            "resolution_notes": payload.get("resolution_notes"),
            "routed_team": payload.get("routed_team"),
            "priority": payload.get("priority"),
            "score": round(hit.score, 4),
        })

    logger.info(f"Found {len(matches)} similar tickets for query: {query[:80]}...")
    return matches
