"""Map ticket.priority from P1-P4 to semantic labels (critical/high/medium/low).

Revision ID: 003_priority_semantic_labels
Revises: 002_unique_document_filename
Create Date: 2026-04-11
"""

from __future__ import annotations

from alembic import op


revision = "003_priority_semantic_labels"
down_revision = "002_unique_document_filename"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.execute(
        """
        UPDATE tickets SET priority = CASE priority
            WHEN 'P1' THEN 'critical'
            WHEN 'P2' THEN 'high'
            WHEN 'P3' THEN 'medium'
            WHEN 'P4' THEN 'low'
            ELSE priority
        END
        WHERE priority IN ('P1', 'P2', 'P3', 'P4');
        """
    )


def downgrade() -> None:
    op.execute(
        """
        UPDATE tickets SET priority = CASE priority
            WHEN 'critical' THEN 'P1'
            WHEN 'high' THEN 'P2'
            WHEN 'medium' THEN 'P3'
            WHEN 'low' THEN 'P4'
            ELSE priority
        END
        WHERE priority IN ('critical', 'high', 'medium', 'low');
        """
    )
