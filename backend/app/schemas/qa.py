from pydantic import BaseModel


class QARequest(BaseModel):
    question: str
    doc_type_filter: str | None = None
    """When True (customer portal), retrieval excludes internal support playbooks."""
    customer_safe: bool = False


class Citation(BaseModel):
    document: str
    section: str
    chunk_text: str


class RetrievedChunk(BaseModel):
    text: str
    document: str
    section: str | None
    score: float


class QAResponse(BaseModel):
    answer: str
    citations: list[Citation]
    retrieved_chunks: list[RetrievedChunk]
    model: str
    tokens_used: dict[str, int]
    handoff_required: bool = False
    handoff_reason: str | None = None
