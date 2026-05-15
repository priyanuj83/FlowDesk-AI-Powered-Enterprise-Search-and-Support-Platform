"""Sync document registration for CLI/scripts (mirrors POST /documents/upload)."""

from __future__ import annotations

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.models.document import DocStatus, DocType, Document
from app.models.job import IngestionJob, JobStatus
from app.services import storage

ALLOWED_EXTENSIONS = {".md", ".txt"}
MAX_FILE_SIZE = 10 * 1024 * 1024  # 10 MB


def dedupe_filename_and_return_keeper_id(sync_session: Session, fname: str):
    """Lock rows for fname; delete duplicate documents (newest first), keep oldest id. Returns keeper id or None."""
    from app.services.ingestion import clear_document_vectors_for_document_id

    docs = list(
        sync_session.scalars(
            select(Document)
            .where(Document.filename == fname)
            .order_by(Document.created_at.asc())
            .with_for_update()
        ).all()
    )
    if not docs:
        return None
    keeper = docs[0]
    for d in docs[1:]:
        clear_document_vectors_for_document_id(sync_session, d.id)
        storage.delete_file(d.s3_key)
        sync_session.delete(d)
    sync_session.flush()
    return keeper.id


def _clear_vectors(sync_session: Session, document_id) -> None:
    from app.services.ingestion import clear_document_vectors_for_document_id

    clear_document_vectors_for_document_id(sync_session, document_id)


def register_document_sync(
    db: Session,
    filename: str,
    content: bytes,
    doc_type: DocType,
) -> tuple[Document, IngestionJob, bool]:
    """Register a document with explicit doc_type, upload to object storage, enqueue ingestion.

    Same semantics as the upload endpoint when ``doc_type`` is provided (no LLM classification).

    Returns:
        (document, job, replaced) where ``replaced`` is True if an existing row with the same filename was updated.
    """
    ext = "." + filename.rsplit(".", 1)[-1].lower() if "." in filename else ""
    if ext not in ALLOWED_EXTENSIONS:
        raise ValueError(f"File type '{ext}' not allowed. Use: {ALLOWED_EXTENSIONS}")
    if len(content) > MAX_FILE_SIZE:
        raise ValueError("File too large. Max 10 MB.")

    resolved_type = doc_type
    new_s3_key = storage.upload_file(content, filename)

    keeper_id = dedupe_filename_and_return_keeper_id(db, filename)
    existing = db.get(Document, keeper_id) if keeper_id else None

    replaced = existing is not None
    if existing:
        old_s3_key = existing.s3_key
        _clear_vectors(db, existing.id)
        storage.delete_file(old_s3_key)
        existing.doc_type = resolved_type
        existing.s3_key = new_s3_key
        existing.file_size = len(content)
        existing.status = DocStatus.uploaded
        doc = existing
        db.flush()
    else:
        doc = Document(
            filename=filename,
            doc_type=resolved_type,
            s3_key=new_s3_key,
            file_size=len(content),
        )
        db.add(doc)
        db.flush()

    job = IngestionJob(document_id=doc.id, status=JobStatus.pending)
    db.add(job)
    db.commit()
    db.refresh(doc)
    db.refresh(job)

    from app.workers.tasks import ingest_document

    ingest_document.delay(str(job.id), str(doc.id))
    return doc, job, replaced
