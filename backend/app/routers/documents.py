from uuid import UUID

from fastapi import APIRouter, Depends, File, Form, Header, HTTPException, UploadFile
from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.config import settings
from app.database import get_db
from app.models.document import DocStatus, DocType, Document, DocumentChunk
from app.models.job import IngestionJob, JobStatus
from app.schemas.document import (
    DocumentListResponse,
    DocumentResponse,
    DocumentUploadResponse,
    ReclassifyAllResponse,
)
from app.services import storage
from app.services.document_sync import (
    ALLOWED_EXTENSIONS,
    MAX_FILE_SIZE,
    dedupe_filename_and_return_keeper_id,
)
from app.services.document_type_classification import classify_document_type
from app.workers.reclassify import reclassify_and_reindex_document
from app.workers.tasks import ingest_document

router = APIRouter(tags=["documents"])


def _require_reclassify_key(x_documents_reclassify_key: str | None) -> None:
    key = (settings.documents_reclassify_api_key or "").strip()
    if not key:
        raise HTTPException(
            status_code=503,
            detail="Bulk reclassify is not configured (set DOCUMENTS_RECLASSIFY_API_KEY).",
        )
    if not x_documents_reclassify_key or x_documents_reclassify_key != key:
        raise HTTPException(status_code=403, detail="Invalid or missing X-Documents-Reclassify-Key header.")


@router.post("/upload", response_model=DocumentUploadResponse)
async def upload_document(
    file: UploadFile = File(...),
    doc_type: DocType | None = Form(default=None),
    db: AsyncSession = Depends(get_db),
):
    filename = file.filename or "untitled"
    ext = "." + filename.rsplit(".", 1)[-1].lower() if "." in filename else ""
    if ext not in ALLOWED_EXTENSIONS:
        raise HTTPException(status_code=400, detail=f"File type '{ext}' not allowed. Use: {ALLOWED_EXTENSIONS}")

    content = await file.read()
    if len(content) > MAX_FILE_SIZE:
        raise HTTPException(status_code=400, detail="File too large. Max 10 MB.")

    text = content.decode("utf-8", errors="replace")
    resolved_type = doc_type if doc_type is not None else classify_document_type(filename, text)

    new_s3_key = storage.upload_file(content, filename)

    keeper_id = await db.run_sync(dedupe_filename_and_return_keeper_id, filename)
    existing = await db.get(Document, keeper_id) if keeper_id else None

    def _clear_vectors(sync_session, document_id):
        from app.services.ingestion import clear_document_vectors_for_document_id

        clear_document_vectors_for_document_id(sync_session, document_id)

    replaced = existing is not None
    if existing:
        old_s3_key = existing.s3_key
        await db.run_sync(_clear_vectors, existing.id)
        storage.delete_file(old_s3_key)
        existing.doc_type = resolved_type
        existing.s3_key = new_s3_key
        existing.file_size = len(content)
        existing.status = DocStatus.uploaded
        doc = existing
        await db.flush()
    else:
        doc = Document(
            filename=filename,
            doc_type=resolved_type,
            s3_key=new_s3_key,
            file_size=len(content),
        )
        db.add(doc)
        await db.flush()

    job = IngestionJob(document_id=doc.id, status=JobStatus.pending)
    db.add(job)
    await db.commit()
    await db.refresh(doc)
    await db.refresh(job)

    ingest_document.delay(str(job.id), str(doc.id))

    msg = (
        "Document replaced. Ingestion job queued."
        if replaced
        else "Document uploaded. Ingestion job queued."
    )
    return DocumentUploadResponse(
        id=doc.id,
        filename=doc.filename,
        doc_type=doc.doc_type,
        status=doc.status,
        job_id=job.id,
        message=msg,
    )


@router.post("/reclassify-all", response_model=ReclassifyAllResponse)
async def reclassify_all_documents(
    db: AsyncSession = Depends(get_db),
    x_documents_reclassify_key: str | None = Header(default=None, alias="X-Documents-Reclassify-Key"),
):
    """Enqueue Celery jobs to re-classify every document from S3 and re-index vectors."""
    _require_reclassify_key(x_documents_reclassify_key)

    result = await db.execute(select(Document.id))
    ids = [row[0] for row in result.all()]
    for doc_id in ids:
        reclassify_and_reindex_document.delay(str(doc_id))

    return ReclassifyAllResponse(
        enqueued=len(ids),
        document_ids=ids,
        message=f"Enqueued {len(ids)} reclassify_and_reindex_document task(s).",
    )


@router.get("", response_model=DocumentListResponse)
async def list_documents(db: AsyncSession = Depends(get_db)):
    result = await db.execute(select(Document).order_by(Document.created_at.desc()))
    docs = result.scalars().all()

    items = []
    for doc in docs:
        chunk_count_result = await db.execute(
            select(func.count()).where(DocumentChunk.document_id == doc.id)
        )
        chunk_count = chunk_count_result.scalar() or 0
        items.append(
            DocumentResponse(
                id=doc.id,
                filename=doc.filename,
                doc_type=doc.doc_type,
                status=doc.status,
                file_size=doc.file_size,
                chunk_count=chunk_count,
                created_at=doc.created_at,
                updated_at=doc.updated_at,
            )
        )

    return DocumentListResponse(documents=items, total=len(items))


@router.get("/{doc_id}", response_model=DocumentResponse)
async def get_document(doc_id: UUID, db: AsyncSession = Depends(get_db)):
    result = await db.execute(select(Document).where(Document.id == doc_id))
    doc = result.scalar_one_or_none()
    if not doc:
        raise HTTPException(status_code=404, detail="Document not found")

    chunk_count_result = await db.execute(
        select(func.count()).where(DocumentChunk.document_id == doc.id)
    )
    chunk_count = chunk_count_result.scalar() or 0

    return DocumentResponse(
        id=doc.id,
        filename=doc.filename,
        doc_type=doc.doc_type,
        status=doc.status,
        file_size=doc.file_size,
        chunk_count=chunk_count,
        created_at=doc.created_at,
        updated_at=doc.updated_at,
    )
