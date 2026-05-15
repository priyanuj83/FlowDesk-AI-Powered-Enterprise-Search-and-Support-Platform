import logging

from qdrant_client import QdrantClient
from qdrant_client.models import Filter, FieldCondition, MatchValue

from app.config import settings
from app.models.document import DocType
from app.services.ingestion import embed_texts

logger = logging.getLogger(__name__)

SCORE_CUTOFF = 0.35
TOP_K_CANDIDATES = 20
TOP_K_RESULTS = 6


def retrieve_chunks(
    query: str,
    doc_type_filter: str | None = None,
    top_k: int = TOP_K_RESULTS,
    *,
    customer_safe: bool = False,
) -> list[dict]:
    """Embed query and search Qdrant for relevant chunks.

    Returns a list of dicts with: text, document, section, parent_heading, score, doc_type

    When ``customer_safe`` is True, internal ``support_playbook`` chunks are excluded
    (customer portal Help Center). Workspace QA passes ``customer_safe=False``.
    """
    query_embedding = embed_texts([query])[0]

    qdrant = QdrantClient(host=settings.qdrant_host, port=settings.qdrant_port)

    must: list[FieldCondition] = []
    must_not: list[FieldCondition] = []
    if doc_type_filter:
        must.append(
            FieldCondition(key="doc_type", match=MatchValue(value=doc_type_filter))
        )
    if customer_safe:
        must_not.append(
            FieldCondition(
                key="doc_type",
                match=MatchValue(value=DocType.support_playbook.value),
            )
        )

    search_filter = None
    if must or must_not:
        search_filter = Filter(
            must=must if must else None,
            must_not=must_not if must_not else None,
        )

    results = qdrant.search(
        collection_name=settings.qdrant_collection,
        query_vector=query_embedding,
        query_filter=search_filter,
        limit=TOP_K_CANDIDATES,
        with_payload=True,
    )
    qdrant.close()

    chunks = []
    for hit in results:
        if hit.score < SCORE_CUTOFF:
            continue
        payload = hit.payload or {}
        chunks.append({
            "text": payload.get("text", ""),
            "document": payload.get("source_filename", ""),
            "section": payload.get("section_title"),
            "parent_heading": payload.get("parent_heading"),
            "doc_type": payload.get("doc_type"),
            "score": round(hit.score, 4),
        })
        if len(chunks) >= top_k:
            break

    logger.info(f"Retrieved {len(chunks)} chunks for query: {query[:80]}...")
    return chunks
