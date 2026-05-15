from datetime import datetime
from typing import Any
from uuid import UUID

from pydantic import BaseModel, Field


# ── Request ──────────────────────────────────────────────────────────

class TicketRequest(BaseModel):
    subject: str | None = None
    body: str = Field(..., min_length=10)
    customer_id: str | None = None


# ── Classification ───────────────────────────────────────────────────

class ClassificationResult(BaseModel):
    category: str
    confidence: float
    reasoning: str


class ClassificationResponse(BaseModel):
    run_id: str
    classification: ClassificationResult
    model: str
    tokens_used: dict[str, int]


# ── Summarization ───────────────────────────────────────────────────

class SummarizationResult(BaseModel):
    summary: str
    key_points: list[str]
    customer_sentiment: str
    action_required: bool


class SummarizationResponse(BaseModel):
    run_id: str
    summarization: SummarizationResult
    model: str
    tokens_used: dict[str, int]


# ── Extraction ──────────────────────────────────────────────────────

class ExtractionResult(BaseModel):
    issue_type: str
    urgency: str
    affected_feature: str | None = None
    customer_impact: str
    requested_action: str | None = None
    deadlines: str | None = None
    risk_indicators: list[str] = []


class ExtractionResponse(BaseModel):
    run_id: str
    extraction: ExtractionResult
    model: str
    tokens_used: dict[str, int]


# ── Routing ─────────────────────────────────────────────────────────

class RoutingResult(BaseModel):
    team: str
    priority: str
    escalation_needed: bool
    routing_reasoning: str


class RoutingResponse(BaseModel):
    run_id: str
    routing: RoutingResult
    model: str
    tokens_used: dict[str, int]


# ── Combined Pipeline ───────────────────────────────────────────────

class TicketProcessResponse(BaseModel):
    run_id: str
    ticket_id: UUID
    classification: ClassificationResult
    summarization: SummarizationResult
    extraction: ExtractionResult
    routing: RoutingResult
    total_duration_ms: float
    tokens_used: dict[str, int]
    model: str
    status: str
    handoff_required: bool = False
    handoff_reason: str | None = None


# ── Persisted tickets (read API) ─────────────────────────────────────


class TicketUpdateRequest(BaseModel):
    """Support workspace: close a triaged ticket (from ``open`` only)."""

    status: str | None = None
    resolution_notes: str | None = None


class TicketListItem(BaseModel):
    id: UUID
    customer_id: str | None
    subject: str | None
    status: str
    priority: str | None
    run_id: UUID | None = None
    created_at: datetime
    processed_at: datetime | None
    category: str | None = None
    summary_preview: str | None = None
    urgency: str | None = None
    routed_team: str | None = None
    escalation_needed: bool | None = None


class TicketListResponse(BaseModel):
    tickets: list[TicketListItem]
    total: int


class TicketDetailResponse(BaseModel):
    id: UUID
    customer_id: str | None
    subject: str | None
    body: str
    category: str | None
    category_confidence: float | None
    summary: str | None
    extracted_fields: dict[str, Any] | None
    routed_team: str | None
    priority: str | None
    escalation_needed: bool | None
    resolution_notes: str | None
    feedback_score: float | None
    run_id: UUID | None
    status: str
    created_at: datetime
    processed_at: datetime | None
    closed_at: datetime | None = None
