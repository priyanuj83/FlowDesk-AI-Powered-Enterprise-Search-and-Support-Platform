"""Automation rules, runs, steps, approvals.

Revision ID: 006_automation_workflow_tables
Revises: 005_ticket_status_open_closed
Create Date: 2026-04-26
"""

from __future__ import annotations

from alembic import op
import sqlalchemy as sa
from sqlalchemy import inspect
from sqlalchemy.dialects.postgresql import JSONB, UUID


revision = "006_automation_workflow_tables"
down_revision = "005_ticket_status_open_closed"
branch_labels = None
depends_on = None


def upgrade() -> None:
    conn = op.get_bind()
    insp = inspect(conn)

    if insp.has_table("operational_findings"):
        cols = {c["name"] for c in insp.get_columns("operational_findings")}
        if "tenant_id" not in cols:
            op.add_column(
                "operational_findings",
                sa.Column(
                    "tenant_id",
                    sa.String(256),
                    nullable=False,
                    server_default="demo",
                ),
            )

    if not insp.has_table("automation_rules"):
        op.create_table(
            "automation_rules",
            sa.Column("id", UUID(as_uuid=True), primary_key=True),
            sa.Column("tenant_id", sa.String(256), nullable=False, server_default="demo"),
            sa.Column("name", sa.String(256), nullable=False),
            sa.Column("description", sa.Text(), nullable=True),
            sa.Column("enabled", sa.Boolean(), nullable=False, server_default=sa.text("true")),
            sa.Column("trigger_type", sa.String(128), nullable=False),
            sa.Column("conditions", JSONB, nullable=False, server_default=sa.text("'{}'::jsonb")),
            sa.Column("actions", JSONB, nullable=False, server_default=sa.text("'[]'::jsonb")),
            sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.text("now()"), nullable=True),
            sa.Column("updated_at", sa.DateTime(timezone=True), server_default=sa.text("now()"), nullable=True),
        )
        op.create_index("ix_automation_rules_tenant_trigger", "automation_rules", ["tenant_id", "trigger_type"])

    if not insp.has_table("automation_runs"):
        op.create_table(
            "automation_runs",
            sa.Column("id", UUID(as_uuid=True), primary_key=True),
            sa.Column("rule_id", UUID(as_uuid=True), nullable=True),
            sa.Column("tenant_id", sa.String(256), nullable=False, server_default="demo"),
            sa.Column("trigger_type", sa.String(128), nullable=False),
            sa.Column("trigger_ref_type", sa.String(128), nullable=False),
            sa.Column("trigger_ref_id", UUID(as_uuid=True), nullable=False),
            sa.Column("status", sa.String(32), nullable=False, server_default="running"),
            sa.Column("summary", sa.Text(), nullable=True),
            sa.Column("error", sa.Text(), nullable=True),
            sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.text("now()"), nullable=True),
            sa.Column("updated_at", sa.DateTime(timezone=True), server_default=sa.text("now()"), nullable=True),
            sa.Column("completed_at", sa.DateTime(timezone=True), nullable=True),
        )
        op.create_index("ix_automation_runs_tenant_created", "automation_runs", ["tenant_id", "created_at"])
        op.create_index("ix_automation_runs_trigger_ref", "automation_runs", ["trigger_ref_type", "trigger_ref_id"])

    insp = inspect(conn)
    if insp.has_table("automation_runs"):
        fks = {fk["name"] for fk in insp.get_foreign_keys("automation_runs")}
        if "fk_automation_runs_rule_id" not in fks:
            op.create_foreign_key(
                "fk_automation_runs_rule_id",
                "automation_runs",
                "automation_rules",
                ["rule_id"],
                ["id"],
                ondelete="SET NULL",
            )

    if not insp.has_table("automation_run_steps"):
        op.create_table(
            "automation_run_steps",
            sa.Column("id", UUID(as_uuid=True), primary_key=True),
            sa.Column("run_id", UUID(as_uuid=True), nullable=False),
            sa.Column("step_key", sa.String(128), nullable=False),
            sa.Column("action_type", sa.String(128), nullable=False),
            sa.Column("status", sa.String(32), nullable=False, server_default="pending"),
            sa.Column("input", JSONB, nullable=True),
            sa.Column("output", JSONB, nullable=True),
            sa.Column("error", sa.Text(), nullable=True),
            sa.Column("order_index", sa.Integer(), nullable=False, server_default="0"),
            sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.text("now()"), nullable=True),
            sa.Column("updated_at", sa.DateTime(timezone=True), server_default=sa.text("now()"), nullable=True),
            sa.Column("completed_at", sa.DateTime(timezone=True), nullable=True),
        )
        op.create_index("ix_automation_run_steps_run_order", "automation_run_steps", ["run_id", "order_index"])

    insp = inspect(conn)
    if insp.has_table("automation_run_steps"):
        fks = {fk["name"] for fk in insp.get_foreign_keys("automation_run_steps")}
        if "fk_automation_run_steps_run_id" not in fks:
            op.create_foreign_key(
                "fk_automation_run_steps_run_id",
                "automation_run_steps",
                "automation_runs",
                ["run_id"],
                ["id"],
                ondelete="CASCADE",
            )

    if not insp.has_table("automation_approvals"):
        op.create_table(
            "automation_approvals",
            sa.Column("id", UUID(as_uuid=True), primary_key=True),
            sa.Column("run_id", UUID(as_uuid=True), nullable=False),
            sa.Column("step_id", UUID(as_uuid=True), nullable=False),
            sa.Column("status", sa.String(32), nullable=False, server_default="pending"),
            sa.Column("reason", sa.Text(), nullable=True),
            sa.Column("decided_by", sa.String(256), nullable=True),
            sa.Column("decided_at", sa.DateTime(timezone=True), nullable=True),
            sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.text("now()"), nullable=True),
            sa.Column("updated_at", sa.DateTime(timezone=True), server_default=sa.text("now()"), nullable=True),
        )
        op.create_index("ix_automation_approvals_run_status", "automation_approvals", ["run_id", "status"])

    insp = inspect(conn)
    if insp.has_table("automation_approvals"):
        fks = {fk["name"] for fk in insp.get_foreign_keys("automation_approvals")}
        if "fk_automation_approvals_run_id" not in fks:
            op.create_foreign_key(
                "fk_automation_approvals_run_id",
                "automation_approvals",
                "automation_runs",
                ["run_id"],
                ["id"],
                ondelete="CASCADE",
            )
        if "fk_automation_approvals_step_id" not in fks:
            op.create_foreign_key(
                "fk_automation_approvals_step_id",
                "automation_approvals",
                "automation_run_steps",
                ["step_id"],
                ["id"],
                ondelete="CASCADE",
            )


def downgrade() -> None:
    conn = op.get_bind()
    insp = inspect(conn)

    if insp.has_table("automation_approvals"):
        op.drop_index("ix_automation_approvals_run_status", "automation_approvals")
        op.drop_table("automation_approvals")
    if insp.has_table("automation_run_steps"):
        op.drop_index("ix_automation_run_steps_run_order", "automation_run_steps")
        op.drop_table("automation_run_steps")
    if insp.has_table("automation_runs"):
        op.drop_index("ix_automation_runs_trigger_ref", "automation_runs")
        op.drop_index("ix_automation_runs_tenant_created", "automation_runs")
        op.drop_table("automation_runs")
    if insp.has_table("automation_rules"):
        op.drop_index("ix_automation_rules_tenant_trigger", "automation_rules")
        op.drop_table("automation_rules")
    if insp.has_table("operational_findings"):
        cols = {c["name"] for c in insp.get_columns("operational_findings")}
        if "tenant_id" in cols:
            op.drop_column("operational_findings", "tenant_id")
