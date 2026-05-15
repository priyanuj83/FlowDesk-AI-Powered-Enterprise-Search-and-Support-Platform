import enum
import uuid
from datetime import datetime, timezone

from sqlalchemy import Boolean, Column, DateTime, Enum, Float, ForeignKey, String, Text
from sqlalchemy.dialects.postgresql import JSONB, UUID

from app.database import Base


class TicketStatus(str, enum.Enum):
    pending = "pending"
    processing = "processing"
    open = "open"  # triage / pipeline done; work remains with support
    closed = "closed"  # resolved by the owning team
    failed = "failed"


class TicketOrigin(str, enum.Enum):
    reactive = "reactive"
    proactive = "proactive"


class Ticket(Base):
    __tablename__ = "tickets"

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    subject = Column(String(512), nullable=True)
    body = Column(Text, nullable=False)
    customer_id = Column(String(256), nullable=True)

    # Classification results
    category = Column(String(128), nullable=True)
    category_confidence = Column(Float, nullable=True)

    # Summarization results
    summary = Column(Text, nullable=True)

    # Extraction results
    extracted_fields = Column(JSONB, nullable=True)

    # Routing results
    routed_team = Column(String(128), nullable=True)
    priority = Column(String(16), nullable=True)
    escalation_needed = Column(Boolean, nullable=True)

    # Phase 3: Resolution & feedback
    resolution_notes = Column(Text, nullable=True)
    feedback_score = Column(Float, nullable=True)

    # Proactive ops: trace tickets created from finding detection
    origin = Column(
        String(32),
        nullable=True,
        default=TicketOrigin.reactive.value,
    )
    proactive_finding_id = Column(
        UUID(as_uuid=True),
        ForeignKey("operational_findings.id", ondelete="SET NULL"),
        nullable=True,
    )

    # Pipeline metadata
    run_id = Column(UUID(as_uuid=True), nullable=True)
    status = Column(Enum(TicketStatus), default=TicketStatus.pending, nullable=False)
    created_at = Column(DateTime(timezone=True), default=lambda: datetime.now(timezone.utc))
    processed_at = Column(DateTime(timezone=True), nullable=True)
    closed_at = Column(DateTime(timezone=True), nullable=True)
