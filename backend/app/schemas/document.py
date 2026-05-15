from datetime import datetime
from uuid import UUID

from pydantic import BaseModel

from app.models.document import DocStatus, DocType


class DocumentUploadResponse(BaseModel):
    id: UUID
    filename: str
    doc_type: DocType
    status: DocStatus
    job_id: UUID
    message: str


class DocumentResponse(BaseModel):
    id: UUID
    filename: str
    doc_type: DocType
    status: DocStatus
    file_size: int | None
    chunk_count: int
    created_at: datetime
    updated_at: datetime | None

    model_config = {"from_attributes": True}


class DocumentListResponse(BaseModel):
    documents: list[DocumentResponse]
    total: int


class ReclassifyAllResponse(BaseModel):
    enqueued: int
    document_ids: list[UUID]
    message: str
