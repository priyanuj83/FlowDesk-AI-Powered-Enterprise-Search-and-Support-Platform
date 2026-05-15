"""Deduplicate documents by filename; unique index on filename.

Revision ID: 002_unique_document_filename
Revises: 001_phase3
Create Date: 2026-04-11

Keeps the oldest row per filename (stable document id). Deletes newer duplicates;
CASCADE removes their chunks and ingestion_jobs. Orphan Qdrant vectors for
removed doc ids may remain until collection maintenance.
"""

from __future__ import annotations

from alembic import op
from sqlalchemy import inspect


revision = "002_unique_document_filename"
down_revision = "001_phase3"
branch_labels = None
depends_on = None


def upgrade() -> None:
    conn = op.get_bind()
    insp = inspect(conn)
    indexes = {ix["name"] for ix in insp.get_indexes("documents")}
    if "uq_documents_filename" in indexes:
        return

    op.execute(
        """
        DELETE FROM documents d
        WHERE d.id NOT IN (
            SELECT id FROM (
                SELECT DISTINCT ON (filename) id
                FROM documents
                ORDER BY filename, created_at ASC NULLS LAST, id ASC
            ) AS keepers
        )
        """
    )
    op.create_index(
        "uq_documents_filename",
        "documents",
        ["filename"],
        unique=True,
    )


def downgrade() -> None:
    op.drop_index("uq_documents_filename", table_name="documents")
