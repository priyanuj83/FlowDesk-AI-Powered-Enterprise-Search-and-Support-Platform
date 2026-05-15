import asyncio
import logging
from datetime import datetime, timezone

from sqlalchemy import create_engine, select
from sqlalchemy.orm import Session

from app.config import settings
from app.database import async_session
from app.models.document import DocStatus, Document
from app.models.job import IngestionJob, JobStatus
from app.workers.celery_app import celery_app

logger = logging.getLogger(__name__)

sync_engine = create_engine(settings.database_url_sync, pool_pre_ping=True)


@celery_app.task(name="ingest_document", bind=True, max_retries=2)
def ingest_document(self, job_id: str, document_id: str):
    """Run the full ingestion pipeline for a document."""
    # Import here to avoid circular imports and heavy module loading at worker start
    from app.services.ingestion import run_ingestion_pipeline

    with Session(sync_engine) as db:
        job = db.execute(select(IngestionJob).where(IngestionJob.id == job_id)).scalar_one()
        doc = db.execute(select(Document).where(Document.id == document_id)).scalar_one()

        job.status = JobStatus.processing
        job.started_at = datetime.now(timezone.utc)
        doc.status = DocStatus.processing
        db.commit()

        try:
            run_ingestion_pipeline(db, doc, replace_existing=False)

            job.status = JobStatus.completed
            job.completed_at = datetime.now(timezone.utc)
            doc.status = DocStatus.indexed
            db.commit()
            logger.info(f"Ingestion completed for document {document_id}")

        except Exception as exc:
            db.rollback()
            job = db.execute(select(IngestionJob).where(IngestionJob.id == job_id)).scalar_one()
            doc = db.execute(select(Document).where(Document.id == document_id)).scalar_one()
            job.status = JobStatus.failed
            job.completed_at = datetime.now(timezone.utc)
            job.error_message = str(exc)[:2000]
            doc.status = DocStatus.failed
            db.commit()
            logger.error(f"Ingestion failed for document {document_id}: {exc}")
            raise


@celery_app.task(name="proactive_scheduled_rollup", bind=True, max_retries=1)
def proactive_scheduled_rollup(self):
    """Hourly: emit ticket volume synthetic signals, then run detection on recent data."""

    async def _run():
        from app.services.operational_aggregation import build_ticket_volume_signals
        from app.services.operational_detection import run_proactive_detection

        async with async_session() as db:
            await build_ticket_volume_signals(db, at=datetime.now(timezone.utc))
            out = await run_proactive_detection(
                db, since_hours=24, only_signal_ids=None
            )
            await db.commit()
        return out

    try:
        return asyncio.run(_run())
    except Exception as exc:
        logger.error("proactive_scheduled_rollup failed: %s", exc)
        raise
