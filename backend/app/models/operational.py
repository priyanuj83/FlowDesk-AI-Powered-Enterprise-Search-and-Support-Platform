import enum
import uuid
from datetime import datetime, timezone

from sqlalchemy import Column, DateTime, Float, ForeignKey, Index, String, Text
from sqlalchemy.dialects.postgresql import JSONB, UUID

from app.database import Base


class SignalSource(str, enum.Enum):
    api = "api"
    scheduler = "scheduler"
    manual = "manual"


class FindingStatus(str, enum.Enum):
    open = "open"
    dismissed = "dismissed"
    converted_to_ticket = "converted_to_ticket"
    auto_executed = "auto_executed"


class PolicyDecision(str, enum.Enum):
    recommend_only = "recommend_only"
    auto_create = "auto_create"
    require_approval = "require_approval"


class OperationalSignal(Base):
    """Normalized signal row (ingestion API, scheduler, or manual)."""

    __tablename__ = "operational_signals"
    __table_args__ = (
        Index("ix_operational_signals_fingerprint", "fingerprint"),
        Index("ix_operational_signals_occurred_at", "occurred_at"),
    )

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    event_type = Column(String(64), nullable=False)
    occurred_at = Column(DateTime(timezone=True), nullable=False)
    tenant_id = Column(String(256), nullable=True)
    customer_id = Column(String(256), nullable=True)
    payload = Column(JSONB, nullable=True)
    source = Column(String(32), nullable=False, default=SignalSource.api.value)
    fingerprint = Column(String(64), nullable=False)
    ingestion_batch_id = Column(UUID(as_uuid=True), nullable=True)
    created_at = Column(
        DateTime(timezone=True),
        default=lambda: datetime.now(timezone.utc),
    )


class OperationalFinding(Base):
    """Deduped risk candidate; may link to a created support ticket."""

    __tablename__ = "operational_findings"
    __table_args__ = (Index("ix_operational_findings_fingerprint", "fingerprint"),)

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    fingerprint = Column(String(64), nullable=False, unique=True)
    tenant_id = Column(String(256), nullable=False, default="demo")
    event_type = Column(String(64), nullable=False)
    status = Column(String(32), nullable=False, default=FindingStatus.open.value)
    risk_score = Column(Float, nullable=False, default=0.0)
    confidence = Column(Float, nullable=False, default=0.0)
    summary = Column(Text, nullable=True)
    recommended_team = Column(String(128), nullable=True)
    recommended_priority = Column(String(32), nullable=True)
    evidence = Column(JSONB, nullable=True)
    policy_decision = Column(String(32), nullable=True)
    linked_ticket_id = Column(
        UUID(as_uuid=True),
        ForeignKey("tickets.id", ondelete="SET NULL"),
        nullable=True,
    )
    created_at = Column(
        DateTime(timezone=True),
        default=lambda: datetime.now(timezone.utc),
    )
    updated_at = Column(
        DateTime(timezone=True),
        default=lambda: datetime.now(timezone.utc),
        onupdate=lambda: datetime.now(timezone.utc),
    )
