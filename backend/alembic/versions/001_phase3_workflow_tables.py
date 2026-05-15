"""Phase 3: add workflow_runs, ticket_actions tables and extend tickets.

Revision ID: 001_phase3
Revises: 000_initial
Create Date: 2026-04-10

Idempotent: safe if create_all partially created objects (legacy) or columns already exist.
"""

from __future__ import annotations

from alembic import op
import sqlalchemy as sa
from sqlalchemy import inspect
from sqlalchemy.dialects.postgresql import JSONB, UUID


revision = "001_phase3"
down_revision = "000_initial"
branch_labels = None
depends_on = None


def upgrade() -> None:
    conn = op.get_bind()
    insp = inspect(conn)

    if insp.has_table("tickets"):
        cols = {c["name"] for c in insp.get_columns("tickets")}
        if "resolution_notes" not in cols:
            op.add_column("tickets", sa.Column("resolution_notes", sa.Text(), nullable=True))
        if "feedback_score" not in cols:
            op.add_column("tickets", sa.Column("feedback_score", sa.Float(), nullable=True))

    if not insp.has_table("workflow_runs"):
        op.create_table(
            "workflow_runs",
            sa.Column("id", UUID(as_uuid=True), primary_key=True),
            sa.Column("ticket_id", UUID(as_uuid=True), sa.ForeignKey("tickets.id", ondelete="SET NULL"), nullable=True),
            sa.Column("run_type", sa.String(32), nullable=False),
            sa.Column("graph_name", sa.String(128), nullable=False),
            sa.Column("state_snapshot", JSONB, nullable=True),
            sa.Column("status", sa.String(32), nullable=False, server_default="completed"),
            sa.Column("handoff_required", sa.Boolean(), server_default="false"),
            sa.Column("handoff_reason", sa.Text(), nullable=True),
            sa.Column("total_duration_ms", sa.Float(), nullable=True),
            sa.Column("tokens_used", JSONB, nullable=True),
            sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.func.now()),
        )

    if not insp.has_table("ticket_actions"):
        op.create_table(
            "ticket_actions",
            sa.Column("id", UUID(as_uuid=True), primary_key=True),
            sa.Column("ticket_id", UUID(as_uuid=True), sa.ForeignKey("tickets.id", ondelete="CASCADE"), nullable=False),
            sa.Column("workflow_run_id", UUID(as_uuid=True), sa.ForeignKey("workflow_runs.id", ondelete="SET NULL"), nullable=True),
            sa.Column("tool_name", sa.String(128), nullable=False),
            sa.Column("tool_input", JSONB, nullable=True),
            sa.Column("tool_output", JSONB, nullable=True),
            sa.Column("was_gated", sa.Boolean(), server_default="false"),
            sa.Column("was_approved", sa.Boolean(), nullable=True),
            sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.func.now()),
        )


def downgrade() -> None:
    op.drop_table("ticket_actions")
    op.drop_table("workflow_runs")
    op.drop_column("tickets", "feedback_score")
    op.drop_column("tickets", "resolution_notes")
