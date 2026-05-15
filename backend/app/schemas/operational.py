from __future__ import annotations

from datetime import datetime, timezone
from typing import Any, Dict, List, Optional, Union
from uuid import UUID

from pydantic import BaseModel, ConfigDict, Field

StrOrDatetime = Union[datetime, str]


class SignalIngestItem(BaseModel):
    event_type: str = Field(..., min_length=1, max_length=64)
    occurred_at: StrOrDatetime
    tenant_id: str | None = None
    customer_id: str | None = None
    payload: dict[str, Any] | None = None
    source: str = "api"

    def occurred_at_parsed(self) -> datetime:
        o = self.occurred_at
        if isinstance(o, datetime):
            if o.tzinfo is None:
                return o.replace(tzinfo=timezone.utc)
            return o
        text = o.replace("Z", "+00:00") if isinstance(o, str) else str(o)
        return datetime.fromisoformat(text)


class SignalIngestRequest(BaseModel):
    signals: list[SignalIngestItem] = Field(..., min_length=1)
    run_detection: bool = True


class SignalIngestResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    ingested: int
    signal_ids: list[UUID]
    batch_id: UUID
    detection: dict[str, Any] | None = None


class FindingEvidenceChunk(BaseModel):
    text: str
    document: str
    section: str | None = None
    score: float | None = None
    doc_type: str | None = None


class FindingListItem(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    fingerprint: str
    event_type: str
    status: str
    risk_score: float
    confidence: float
    summary: str | None
    policy_decision: str | None
    recommended_team: str | None
    recommended_priority: str | None
    linked_ticket_id: UUID | None
    created_at: datetime
    updated_at: datetime | None = None


class FindingDetailResponse(FindingListItem):
    evidence: dict[str, Any] | None = None


class FindingListResponse(BaseModel):
    findings: list[FindingListItem]
    total: int


class DismissResponse(BaseModel):
    id: UUID
    status: str


class CreateTicketFromFindingResponse(BaseModel):
    finding_id: UUID
    ticket_id: UUID
    run_id: str | None = None


class DetectRequest(BaseModel):
    since_hours: float = 24.0


class DetectResponse(BaseModel):
    run_id: str
    finding_ids: list[str]
    candidates: int
    workflow: dict[str, Any]
