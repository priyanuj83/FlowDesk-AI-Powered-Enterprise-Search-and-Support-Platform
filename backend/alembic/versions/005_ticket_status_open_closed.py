"""Ticket lifecycle: add closed, rename completed to open, add closed_at.

Revision ID: 005_ticket_status_open_closed
Revises: 004_operational_proactive
Create Date: 2026-04-21
"""

from __future__ import annotations

import sqlalchemy as sa
from alembic import op
from sqlalchemy import inspect
from sqlalchemy.dialects.postgresql import TIMESTAMP

revision = "005_ticket_status_open_closed"
down_revision = "004_operational_proactive"
branch_labels = None
depends_on = None


def upgrade() -> None:
    # Add new value, then rename pipeline-done value (PG 10+).
    op.execute("ALTER TYPE ticketstatus ADD VALUE IF NOT EXISTS 'closed'")
    op.execute("ALTER TYPE ticketstatus RENAME VALUE 'completed' TO 'open'")

    insp = inspect(op.get_bind())
    if insp.has_table("tickets"):
        cols = {c["name"] for c in insp.get_columns("tickets")}
        if "closed_at" not in cols:
            op.add_column(
                "tickets",
                sa.Column("closed_at", TIMESTAMP(timezone=True), nullable=True),
            )


def downgrade() -> None:
    insp = inspect(op.get_bind())
    if insp.has_table("tickets"):
        cols = {c["name"] for c in insp.get_columns("tickets")}
        if "closed_at" in cols:
            op.drop_column("tickets", "closed_at")

    # Revert main label; 'closed' remains on the type (dropping it requires a full type replace).
    op.execute("ALTER TYPE ticketstatus RENAME VALUE 'open' TO 'completed'")
