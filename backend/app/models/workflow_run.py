import uuid
from datetime import datetime, timezone

from sqlalchemy import Boolean, Column, DateTime, Float, ForeignKey, String, Text
from sqlalchemy.dialects.postgresql import JSONB, UUID

from app.database import Base


class WorkflowRun(Base):
    __tablename__ = "workflow_runs"

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    ticket_id = Column(UUID(as_uuid=True), ForeignKey("tickets.id", ondelete="SET NULL"), nullable=True)
    run_type = Column(String(32), nullable=False)  # "ticket" or "qa"
    graph_name = Column(String(128), nullable=False)
    state_snapshot = Column(JSONB, nullable=True)
    status = Column(String(32), nullable=False, default="completed")
    handoff_required = Column(Boolean, default=False)
    handoff_reason = Column(Text, nullable=True)
    total_duration_ms = Column(Float, nullable=True)
    tokens_used = Column(JSONB, nullable=True)
    created_at = Column(DateTime(timezone=True), default=lambda: datetime.now(timezone.utc))
