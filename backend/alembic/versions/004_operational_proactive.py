"""Proactive operations: signals, findings, ticket origin and proactive_finding_id.

Revision ID: 004_operational_proactive
Revises: 003_priority_semantic_labels
Create Date: 2026-04-20
"""

from __future__ import annotations

from alembic import op
import sqlalchemy as sa
from sqlalchemy import inspect
from sqlalchemy.dialects.postgresql import JSONB, UUID


revision = "004_operational_proactive"
down_revision = "003_priority_semantic_labels"
branch_labels = None
depends_on = None


def upgrade() -> None:
    conn = op.get_bind()
    insp = inspect(conn)

    if not insp.has_table("operational_findings"):
        op.create_table(
            "operational_findings",
            sa.Column("id", UUID(as_uuid=True), primary_key=True),
            sa.Column("fingerprint", sa.String(64), nullable=False),
            sa.Column("event_type", sa.String(64), nullable=False),
            sa.Column("status", sa.String(32), nullable=False),
            sa.Column("risk_score", sa.Float(), nullable=False, server_default="0"),
            sa.Column("confidence", sa.Float(), nullable=False, server_default="0"),
            sa.Column("summary", sa.Text(), nullable=True),
            sa.Column("recommended_team", sa.String(128), nullable=True),
            sa.Column("recommended_priority", sa.String(32), nullable=True),
            sa.Column("evidence", JSONB, nullable=True),
            sa.Column("policy_decision", sa.String(32), nullable=True),
            sa.Column("linked_ticket_id", UUID(as_uuid=True), nullable=True),
            sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.text("now()"), nullable=True),
            sa.Column("updated_at", sa.DateTime(timezone=True), server_default=sa.text("now()"), nullable=True),
        )
        op.create_index(
            "ix_operational_findings_fingerprint",
            "operational_findings",
            ["fingerprint"],
            unique=True,
        )

    if not insp.has_table("operational_signals"):
        op.create_table(
            "operational_signals",
            sa.Column("id", UUID(as_uuid=True), primary_key=True),
            sa.Column("event_type", sa.String(64), nullable=False),
            sa.Column("occurred_at", sa.DateTime(timezone=True), nullable=False),
            sa.Column("tenant_id", sa.String(256), nullable=True),
            sa.Column("customer_id", sa.String(256), nullable=True),
            sa.Column("payload", JSONB, nullable=True),
            sa.Column("source", sa.String(32), nullable=False, server_default="api"),
            sa.Column("fingerprint", sa.String(64), nullable=False),
            sa.Column("ingestion_batch_id", UUID(as_uuid=True), nullable=True),
            sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.text("now()"), nullable=True),
        )
        op.create_index("ix_operational_signals_fingerprint", "operational_signals", ["fingerprint"], unique=False)
        op.create_index("ix_operational_signals_occurred_at", "operational_signals", ["occurred_at"], unique=False)

    if insp.has_table("tickets"):
        cols = {c["name"] for c in insp.get_columns("tickets")}
        t_fks = {fk["name"] for fk in insp.get_foreign_keys("tickets")}
        if "origin" not in cols:
            op.add_column("tickets", sa.Column("origin", sa.String(32), nullable=True, server_default="reactive"))
        if "proactive_finding_id" not in cols:
            op.add_column(
                "tickets",
                sa.Column("proactive_finding_id", UUID(as_uuid=True), nullable=True),
            )
        t_fks_after = {fk["name"] for fk in inspect(conn).get_foreign_keys("tickets")}
        if "fk_tickets_proactive_finding_id" not in t_fks_after:
            op.create_foreign_key(
                "fk_tickets_proactive_finding_id",
                "tickets",
                "operational_findings",
                ["proactive_finding_id"],
                ["id"],
                ondelete="SET NULL",
            )

    # Link finding -> ticket after both tables exist
    insp = inspect(conn)
    if insp.has_table("operational_findings"):
        f_fks = {fk["name"] for fk in insp.get_foreign_keys("operational_findings")}
        if "fk_operational_findings_linked_ticket" not in f_fks:
            op.create_foreign_key(
                "fk_operational_findings_linked_ticket",
                "operational_findings",
                "tickets",
                ["linked_ticket_id"],
                ["id"],
                ondelete="SET NULL",
            )


def downgrade() -> None:
    conn = op.get_bind()
    insp = inspect(conn)
    if insp.has_table("operational_findings"):
        f_fks = {fk["name"] for fk in insp.get_foreign_keys("operational_findings")}
        if "fk_operational_findings_linked_ticket" in f_fks:
            op.drop_constraint("fk_operational_findings_linked_ticket", "operational_findings", type_="foreignkey")
    if insp.has_table("tickets"):
        t_fks = {fk["name"] for fk in insp.get_foreign_keys("tickets")}
        cols = {c["name"] for c in insp.get_columns("tickets")}
        if "fk_tickets_proactive_finding_id" in t_fks:
            op.drop_constraint("fk_tickets_proactive_finding_id", "tickets", type_="foreignkey")
        if "proactive_finding_id" in cols:
            op.drop_column("tickets", "proactive_finding_id")
        if "origin" in cols:
            op.drop_column("tickets", "origin")
    if insp.has_table("operational_signals"):
        op.drop_index("ix_operational_signals_occurred_at", "operational_signals")
        op.drop_index("ix_operational_signals_fingerprint", "operational_signals")
        op.drop_table("operational_signals")
    if insp.has_table("operational_findings"):
        op.drop_index("ix_operational_findings_fingerprint", "operational_findings")
        op.drop_table("operational_findings")
