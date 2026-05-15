import logging
import re
import uuid

import tiktoken
from fastembed import TextEmbedding
from qdrant_client import QdrantClient
from qdrant_client.models import PointIdsList, PointStruct
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.config import settings
from app.models.document import Document, DocumentChunk
from app.services import storage

logger = logging.getLogger(__name__)

_embedding_model: TextEmbedding | None = None


def _get_embedding_model() -> TextEmbedding:
    global _embedding_model
    if _embedding_model is None:
        _embedding_model = TextEmbedding(model_name=settings.embedding_model)
    return _embedding_model


def _get_qdrant_client() -> QdrantClient:
    return QdrantClient(host=settings.qdrant_host, port=settings.qdrant_port)


# --- Parsing ---

def parse_markdown(text: str, filename: str) -> list[dict]:
    """Parse markdown into sections with headings.

    Returns a list of dicts: {section_title, parent_heading, text}
    """
    lines = text.split("\n")
    sections: list[dict] = []
    current_h1 = filename.replace(".md", "").replace("_", " ").title()
    current_h2 = None
    buffer: list[str] = []

    def flush():
        content = "\n".join(buffer).strip()
        if content:
            sections.append({
                "section_title": current_h2 or current_h1,
                "parent_heading": current_h1,
                "text": content,
            })

    for line in lines:
        h1_match = re.match(r"^#\s+(.+)$", line)
        h2_match = re.match(r"^##\s+(.+)$", line)

        if h1_match:
            flush()
            buffer = []
            current_h1 = h1_match.group(1).strip()
            current_h2 = None
        elif h2_match:
            flush()
            buffer = []
            current_h2 = h2_match.group(1).strip()
        else:
            buffer.append(line)

    flush()
    return sections


# --- Chunking ---

def chunk_sections(
    sections: list[dict],
    max_tokens: int = 500,
    overlap_fraction: float = 0.1,
) -> list[dict]:
    """Split sections into chunks of approximately max_tokens with overlap."""
    chunks: list[dict] = []
    overlap_tokens = int(max_tokens * overlap_fraction)
    enc = tiktoken.get_encoding("cl100k_base")

    for section in sections:
        text = section["text"]
        tokens = enc.encode(text)

        if len(tokens) <= max_tokens:
            chunks.append({
                "text": text,
                "section_title": section["section_title"],
                "parent_heading": section["parent_heading"],
                "token_count": len(tokens),
            })
            continue

        start = 0
        while start < len(tokens):
            end = min(start + max_tokens, len(tokens))
            chunk_tokens = tokens[start:end]
            chunk_text = enc.decode(chunk_tokens)
            chunks.append({
                "text": chunk_text,
                "section_title": section["section_title"],
                "parent_heading": section["parent_heading"],
                "token_count": len(chunk_tokens),
            })
            if end >= len(tokens):
                break
            start = end - overlap_tokens

    return chunks


# --- Embedding ---

def embed_texts(texts: list[str]) -> list[list[float]]:
    """Generate embeddings for a list of texts using FastEmbed."""
    model = _get_embedding_model()
    embeddings = list(model.embed(texts))
    return [e.tolist() for e in embeddings]


# --- Full pipeline ---


def clear_document_vectors_for_document_id(db: Session, document_id: uuid.UUID) -> int:
    """Remove Qdrant points and Postgres chunks for this document id. Returns chunk count removed."""
    chunks = db.scalars(
        select(DocumentChunk).where(DocumentChunk.document_id == document_id)
    ).all()
    point_ids: list[str] = []
    for c in chunks:
        if c.qdrant_point_id is not None:
            point_ids.append(str(c.qdrant_point_id))
    if point_ids:
        qdrant = _get_qdrant_client()
        batch = 256
        for i in range(0, len(point_ids), batch):
            qdrant.delete(
                collection_name=settings.qdrant_collection,
                points_selector=PointIdsList(points=point_ids[i : i + batch]),
            )
        qdrant.close()
        logger.info(f"Deleted {len(point_ids)} Qdrant points for document {document_id}")
    for c in chunks:
        db.delete(c)
    db.flush()
    logger.info(f"Deleted {len(chunks)} DocumentChunk rows for document {document_id}")
    return len(chunks)


def clear_document_vectors(db: Session, doc: Document) -> int:
    """Remove Qdrant points and Postgres chunks for this document. Returns chunk count removed."""
    return clear_document_vectors_for_document_id(db, doc.id)


def run_ingestion_pipeline(db: Session, doc: Document, *, replace_existing: bool = False):
    """Run the full ingestion pipeline: fetch -> parse -> chunk -> embed -> index -> persist.

    If replace_existing is True, existing chunks and Qdrant points for this document are removed first.
    """
    logger.info(f"Starting ingestion for document {doc.id}: {doc.filename} (replace_existing={replace_existing})")

    if replace_existing:
        clear_document_vectors(db, doc)

    # 1. Fetch from S3
    raw_content = storage.download_file(doc.s3_key)
    text = raw_content.decode("utf-8", errors="replace")

    # 2. Parse
    sections = parse_markdown(text, doc.filename)
    if not sections:
        raise ValueError(f"No content parsed from document {doc.filename}")
    logger.info(f"Parsed {len(sections)} sections from {doc.filename}")

    # 3. Chunk
    chunks = chunk_sections(sections)
    if not chunks:
        raise ValueError(f"No chunks generated from document {doc.filename}")
    logger.info(f"Generated {len(chunks)} chunks from {doc.filename}")

    # 4. Embed
    chunk_texts = [c["text"] for c in chunks]
    embeddings = embed_texts(chunk_texts)
    logger.info(f"Generated {len(embeddings)} embeddings")

    # 5. Index into Qdrant
    qdrant = _get_qdrant_client()
    points = []
    db_chunks = []

    for i, (chunk, embedding) in enumerate(zip(chunks, embeddings)):
        point_id = str(uuid.uuid4())
        points.append(
            PointStruct(
                id=point_id,
                vector=embedding,
                payload={
                    "doc_id": str(doc.id),
                    "chunk_index": i,
                    "doc_type": doc.doc_type.value,
                    "section_title": chunk["section_title"],
                    "parent_heading": chunk["parent_heading"],
                    "source_filename": doc.filename,
                    "text": chunk["text"],
                },
            )
        )
        db_chunks.append(
            DocumentChunk(
                document_id=doc.id,
                chunk_index=i,
                text=chunk["text"],
                section_title=chunk["section_title"],
                parent_heading=chunk["parent_heading"],
                token_count=chunk["token_count"],
                qdrant_point_id=point_id,
                chunk_metadata={
                    "doc_type": doc.doc_type.value,
                    "source_filename": doc.filename,
                },
            )
        )

    # Batch upsert to Qdrant (batches of 64)
    batch_size = 64
    for i in range(0, len(points), batch_size):
        qdrant.upsert(
            collection_name=settings.qdrant_collection,
            points=points[i : i + batch_size],
        )
    qdrant.close()
    logger.info(f"Indexed {len(points)} vectors into Qdrant")

    # 6. Persist chunks to Postgres
    for chunk in db_chunks:
        db.add(chunk)
    db.flush()
    logger.info(f"Persisted {len(db_chunks)} chunks to Postgres")
