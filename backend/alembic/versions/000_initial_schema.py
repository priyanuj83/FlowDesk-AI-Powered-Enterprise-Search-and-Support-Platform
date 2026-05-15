"""Initial schema: documents, document_chunks, ingestion_jobs, tickets (Phase 1–2).

Revision ID: 000_initial
Revises: None
Create Date: 2026-04-11

If tables already exist (legacy installs that used metadata.create_all), this revision
no-ops so Alembic can still record the baseline and later revisions can apply.
"""

from __future__ import annotations

from alembic import op
import sqlalchemy as sa
from sqlalchemy import inspect
from sqlalchemy.dialects.postgresql import ENUM, JSONB, UUID


revision = "000_initial"
down_revision = None
branch_labels = None
depends_on = None


def upgrade() -> None:
    conn = op.get_bind()
    insp = inspect(conn)
    if insp.has_table("documents"):
        return

    doctype = ENUM(
        "product_doc",
        "billing_policy",
        "troubleshooting",
        "api_doc",
        "support_playbook",
        name="doctype",
        create_type=False,
    )
    docstatus = ENUM(
        "uploaded",
        "processing",
        "indexed",
        "failed",
        name="docstatus",
        create_type=False,
    )
    jobstatus = ENUM(
        "pending",
        "processing",
        "completed",
        "failed",
        name="jobstatus",
        create_type=False,
    )
    ticketstatus = ENUM(
        "pending",
        "processing",
        "completed",
        "failed",
        name="ticketstatus",
        create_type=False,
    )

    doctype.create(conn, checkfirst=True)
    docstatus.create(conn, checkfirst=True)
    jobstatus.create(conn, checkfirst=True)
    ticketstatus.create(conn, checkfirst=True)

    op.create_table(
        "documents",
        sa.Column("id", UUID(as_uuid=True), primary_key=True),
        sa.Column("filename", sa.String(512), nullable=False),
        sa.Column("doc_type", doctype, nullable=False),
        sa.Column("s3_key", sa.String(1024), nullable=False),
        sa.Column("file_size", sa.Integer(), nullable=True),
        sa.Column("status", docstatus, nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.text("now()"), nullable=True),
        sa.Column("updated_at", sa.DateTime(timezone=True), server_default=sa.text("now()"), nullable=True),
    )

    op.create_table(
        "document_chunks",
        sa.Column("id", UUID(as_uuid=True), primary_key=True),
        sa.Column("document_id", UUID(as_uuid=True), sa.ForeignKey("documents.id", ondelete="CASCADE"), nullable=False),
        sa.Column("chunk_index", sa.Integer(), nullable=False),
        sa.Column("text", sa.Text(), nullable=False),
        sa.Column("section_title", sa.String(512), nullable=True),
        sa.Column("parent_heading", sa.String(512), nullable=True),
        sa.Column("token_count", sa.Integer(), nullable=True),
        sa.Column("qdrant_point_id", UUID(as_uuid=True), nullable=True),
        sa.Column("metadata", JSONB(), nullable=True),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.text("now()"), nullable=True),
    )

    op.create_table(
        "ingestion_jobs",
        sa.Column("id", UUID(as_uuid=True), primary_key=True),
        sa.Column("document_id", UUID(as_uuid=True), sa.ForeignKey("documents.id", ondelete="CASCADE"), nullable=False),
        sa.Column("status", jobstatus, nullable=False),
        sa.Column("error_message", sa.Text(), nullable=True),
        sa.Column("started_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column("completed_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.text("now()"), nullable=True),
    )

    op.create_table(
        "tickets",
        sa.Column("id", UUID(as_uuid=True), primary_key=True),
        sa.Column("subject", sa.String(512), nullable=True),
        sa.Column("body", sa.Text(), nullable=False),
        sa.Column("customer_id", sa.String(256), nullable=True),
        sa.Column("category", sa.String(128), nullable=True),
        sa.Column("category_confidence", sa.Float(), nullable=True),
        sa.Column("summary", sa.Text(), nullable=True),
        sa.Column("extracted_fields", JSONB(), nullable=True),
        sa.Column("routed_team", sa.String(128), nullable=True),
        sa.Column("priority", sa.String(16), nullable=True),
        sa.Column("escalation_needed", sa.Boolean(), nullable=True),
        sa.Column("run_id", UUID(as_uuid=True), nullable=True),
        sa.Column("status", ticketstatus, nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.text("now()"), nullable=True),
        sa.Column("processed_at", sa.DateTime(timezone=True), nullable=True),
    )


def downgrade() -> None:
    op.drop_table("ingestion_jobs")
    op.drop_table("document_chunks")
    op.drop_table("documents")
    op.drop_table("tickets")
    op.execute("DROP TYPE IF EXISTS ticketstatus")
    op.execute("DROP TYPE IF EXISTS jobstatus")
    op.execute("DROP TYPE IF EXISTS docstatus")
    op.execute("DROP TYPE IF EXISTS doctype")
