#!/usr/bin/env python3
"""One-off: re-classify all documents from S3 and re-index (sync, no Celery).

Usage from repo root:
  cd backend && python scripts/reclassify_documents.py

Requires DATABASE_URL_SYNC, MinIO, Qdrant, ANTHROPIC_API_KEY, same as the API.
"""

from __future__ import annotations

import logging
import sys
from pathlib import Path

# package root: backend/
_BACKEND_ROOT = Path(__file__).resolve().parents[1]
if str(_BACKEND_ROOT) not in sys.path:
    sys.path.insert(0, str(_BACKEND_ROOT))

from sqlalchemy import create_engine, select
from sqlalchemy.orm import Session

from app.config import settings
from app.models.document import DocStatus, Document
from app.services import storage
from app.services.document_type_classification import classify_document_type_with_meta
from app.services.ingestion import run_ingestion_pipeline

logging.basicConfig(level=logging.INFO)
logger = logging.getLogger("reclassify_documents")


def main() -> int:
    engine = create_engine(settings.database_url_sync, pool_pre_ping=True)
    stats = {"ok": 0, "skipped_unchanged": 0, "skipped_fallback": 0, "errors": 0}

    with Session(engine) as db:
        doc_ids = list(db.scalars(select(Document.id)).all())

    for doc_id in doc_ids:
        with Session(engine) as db:
            doc = db.get(Document, doc_id)
            if not doc:
                continue
            try:
                raw = storage.download_file(doc.s3_key)
            except Exception as exc:
                logger.error("download failed %s: %s", doc_id, exc)
                stats["errors"] += 1
                continue

            text = raw.decode("utf-8", errors="replace")
            new_type, used_fallback = classify_document_type_with_meta(doc.filename, text)

            if used_fallback:
                logger.warning("skip %s (classification fallback)", doc_id)
                stats["skipped_fallback"] += 1
                continue

            if new_type == doc.doc_type:
                stats["skipped_unchanged"] += 1
                continue

            doc.doc_type = new_type
            doc.status = DocStatus.processing
            db.commit()
            db.refresh(doc)

            try:
                run_ingestion_pipeline(db, doc, replace_existing=True)
                doc.status = DocStatus.indexed
                db.commit()
                logger.info("updated %s -> %s", doc_id, new_type.value)
                stats["ok"] += 1
            except Exception as exc:
                db.rollback()
                doc = db.get(Document, doc_id)
                if doc:
                    doc.status = DocStatus.failed
                    db.commit()
                logger.error("reindex failed %s: %s", doc_id, exc)
                stats["errors"] += 1

    logger.info("done: %s", stats)
    return 0 if stats["errors"] == 0 else 1


if __name__ == "__main__":
    raise SystemExit(main())
