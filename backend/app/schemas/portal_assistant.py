from __future__ import annotations

from typing import Literal

from pydantic import BaseModel, Field

from app.schemas.qa import Citation, RetrievedChunk


class PortalAssistantRequest(BaseModel):
    question: str = Field(..., min_length=3)
    customer_id: str | None = None
    conversation_context: list[str] = Field(default_factory=list)


class TicketOffer(BaseModel):
    subject: str
    body: str
    category: str
    reason: str
    confidence: float
    original_question: str


class PortalAssistantResponse(BaseModel):
    mode: Literal["answer", "ticket_offer"]
    answer: str | None = None
    citations: list[Citation] = Field(default_factory=list)
    retrieved_chunks: list[RetrievedChunk] = Field(default_factory=list)
    model: str
    tokens_used: dict[str, int] = Field(default_factory=lambda: {"input": 0, "output": 0})
    handoff_required: bool = False
    handoff_reason: str | None = None
    message: str | None = None
    ticket_offer: TicketOffer | None = None
