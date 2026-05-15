"""Celery task: re-classify document type from S3 content and re-index vectors."""

import logging
from datetime import datetime, timezone

from sqlalchemy import create_engine, select
from sqlalchemy.orm import Session

from app.config import settings
from app.models.document import DocStatus, Document
from app.services import storage
from app.services.document_type_classification import classify_document_type_with_meta
from app.services.ingestion import run_ingestion_pipeline
from app.workers.celery_app import celery_app

logger = logging.getLogger(__name__)

sync_engine = create_engine(settings.database_url_sync, pool_pre_ping=True)


@celery_app.task(name="reclassify_and_reindex_document", bind=True, max_retries=2)
def reclassify_and_reindex_document(self, document_id: str):
    """Re-infer doc_type via Haiku and replace Qdrant + chunk rows. Skips on LLM fallback or unchanged type."""
    with Session(sync_engine) as db:
        doc = db.execute(select(Document).where(Document.id == document_id)).scalar_one_or_none()
        if not doc:
            logger.error("reclassify: document %s not found", document_id)
            return {"status": "error", "reason": "not_found"}

        try:
            raw = storage.download_file(doc.s3_key)
        except Exception as exc:
            logger.exception("reclassify: download failed for %s", document_id)
            return {"status": "error", "reason": f"download: {exc}"}

        text = raw.decode("utf-8", errors="replace")
        new_type, used_fallback = classify_document_type_with_meta(doc.filename, text)

        if used_fallback:
            logger.warning(
                "reclassify: skipped %s (classification fallback — check ANTHROPIC_API_KEY / model output)",
                document_id,
            )
            return {"status": "skipped", "reason": "classification_fallback"}

        if new_type == doc.doc_type:
            logger.info("reclassify: unchanged type for %s (%s)", document_id, new_type.value)
            return {"status": "skipped", "reason": "unchanged", "doc_type": new_type.value}

        doc.doc_type = new_type
        doc.status = DocStatus.processing
        db.commit()
        db.refresh(doc)

        try:
            run_ingestion_pipeline(db, doc, replace_existing=True)
            doc.status = DocStatus.indexed
            doc.updated_at = datetime.now(timezone.utc)
            db.commit()
            logger.info("reclassify: updated %s to %s and re-indexed", document_id, new_type.value)
            return {"status": "ok", "doc_type": new_type.value}
        except Exception as exc:
            db.rollback()
            doc = db.execute(select(Document).where(Document.id == document_id)).scalar_one()
            doc.status = DocStatus.failed
            db.commit()
            logger.error("reclassify: reindex failed for %s: %s", document_id, exc)
            raise
