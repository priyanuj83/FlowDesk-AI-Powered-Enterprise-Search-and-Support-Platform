"""Business workflow automation for proactive support operations."""

from __future__ import annotations

import uuid
from datetime import datetime, timezone
from typing import Any
from uuid import UUID

from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.automation import (
    AutomationApproval,
    AutomationApprovalStatus,
    AutomationRule,
    AutomationRun,
    AutomationRunStatus,
    AutomationRunStep,
    AutomationStepStatus,
)
from app.models.operational import FindingStatus, OperationalFinding
from app.models.ticket import Ticket
from app.services.operational_actions import create_ticket_for_finding

DEFAULT_TENANT_ID = "demo"
FINDING_TRIGGER = "operational_finding.opened"
FINDING_REF_TYPE = "operational_finding"
DEFAULT_RULE_NAME = "Create support ticket from high-risk finding"
APPROVAL_RISK_THRESHOLD = 0.9

DEFAULT_CONDITIONS: dict[str, Any] = {
    "min_risk_score": 0.75,
    "min_confidence": 0.65,
    "event_types": [
        "ticket_volume_anomaly",
        "api_rate_limit_spike",
        "integration_failure_cluster",
        "sync_failure_cluster",
    ],
}

DEFAULT_ACTIONS: list[dict[str, Any]] = [
    {"type": "request_approval", "when": {"min_risk_score": APPROVAL_RISK_THRESHOLD}},
    {"type": "create_ticket"},
    {"type": "mark_finding_converted"},
]


def _now() -> datetime:
    return datetime.now(timezone.utc)


def _tenant_for_finding(finding: OperationalFinding, tenant_id: str | None = None) -> str:
    value = tenant_id or getattr(finding, "tenant_id", None) or DEFAULT_TENANT_ID
    return str(value or DEFAULT_TENANT_ID)


async def ensure_default_rule(
    db: AsyncSession,
    *,
    tenant_id: str = DEFAULT_TENANT_ID,
) -> AutomationRule:
    """Create the demo default rule when it is missing."""
    res = await db.execute(
        select(AutomationRule).where(
            AutomationRule.tenant_id == tenant_id,
            AutomationRule.name == DEFAULT_RULE_NAME,
            AutomationRule.trigger_type == FINDING_TRIGGER,
        )
    )
    row = res.scalar_one_or_none()
    if row is not None:
        return row

    row = AutomationRule(
        id=uuid.uuid4(),
        tenant_id=tenant_id,
        name=DEFAULT_RULE_NAME,
        description=(
            "Creates an audited support workflow from high-risk proactive findings."
        ),
        enabled=True,
        trigger_type=FINDING_TRIGGER,
        conditions=dict(DEFAULT_CONDITIONS),
        actions=list(DEFAULT_ACTIONS),
    )
    db.add(row)
    await db.flush()
    await db.refresh(row)
    return row


async def list_rules(
    db: AsyncSession,
    *,
    tenant_id: str = DEFAULT_TENANT_ID,
    ensure_default: bool = True,
) -> tuple[list[AutomationRule], int]:
    if ensure_default:
        await ensure_default_rule(db, tenant_id=tenant_id)
    q = select(AutomationRule).where(AutomationRule.tenant_id == tenant_id)
    rows = list((await db.execute(q.order_by(AutomationRule.created_at.asc()))).scalars().all())
    total = int(
        (
            await db.execute(
                select(func.count())
                .select_from(AutomationRule)
                .where(AutomationRule.tenant_id == tenant_id)
            )
        ).scalar()
        or 0
    )
    return rows, total


def evaluate_rule_for_finding(
    rule: AutomationRule,
    finding: OperationalFinding,
) -> tuple[bool, str | None]:
    conditions = rule.conditions if isinstance(rule.conditions, dict) else {}
    min_risk = float(conditions.get("min_risk_score", 0.0) or 0.0)
    min_conf = float(conditions.get("min_confidence", 0.0) or 0.0)
    event_types = conditions.get("event_types") or []

    if float(finding.risk_score or 0.0) < min_risk:
        return False, f"Risk score below {min_risk:.2f}"
    if float(finding.confidence or 0.0) < min_conf:
        return False, f"Confidence below {min_conf:.2f}"
    if event_types and finding.event_type not in event_types:
        return False, "Event type not allowed by rule"
    return True, None


def planned_actions_for_finding(
    rule: AutomationRule,
    finding: OperationalFinding,
    *,
    manual: bool = False,
) -> list[dict[str, Any]]:
    actions = rule.actions if isinstance(rule.actions, list) else DEFAULT_ACTIONS
    planned: list[dict[str, Any]] = []
    for action in actions:
        if not isinstance(action, dict):
            continue
        action_type = action.get("type")
        if action_type == "request_approval":
            if manual:
                continue
            when = action.get("when") if isinstance(action.get("when"), dict) else {}
            min_risk = float(when.get("min_risk_score", APPROVAL_RISK_THRESHOLD))
            if float(finding.risk_score or 0.0) < min_risk:
                continue
        planned.append(action)
    return planned


async def _create_run(
    db: AsyncSession,
    *,
    rule: AutomationRule | None,
    finding: OperationalFinding,
    tenant_id: str,
    status: str,
    summary: str,
    error: str | None = None,
) -> AutomationRun:
    run = AutomationRun(
        id=uuid.uuid4(),
        rule_id=rule.id if rule else None,
        tenant_id=tenant_id,
        trigger_type=FINDING_TRIGGER,
        trigger_ref_type=FINDING_REF_TYPE,
        trigger_ref_id=finding.id,
        status=status,
        summary=summary,
        error=error,
        completed_at=_now() if status in (
            AutomationRunStatus.succeeded.value,
            AutomationRunStatus.failed.value,
            AutomationRunStatus.skipped.value,
        ) else None,
    )
    db.add(run)
    await db.flush()
    await db.refresh(run)
    return run


async def _add_step(
    db: AsyncSession,
    *,
    run: AutomationRun,
    order_index: int,
    step_key: str,
    action_type: str,
    status: str,
    input_data: dict[str, Any] | None = None,
    output_data: dict[str, Any] | None = None,
    error: str | None = None,
) -> AutomationRunStep:
    step = AutomationRunStep(
        id=uuid.uuid4(),
        run_id=run.id,
        step_key=step_key,
        action_type=action_type,
        status=status,
        input=input_data,
        output=output_data,
        error=error,
        order_index=order_index,
        completed_at=_now() if status not in (
            AutomationStepStatus.pending.value,
            AutomationStepStatus.running.value,
        ) else None,
    )
    db.add(step)
    await db.flush()
    await db.refresh(step)
    return step


async def trigger_finding_automation(
    db: AsyncSession,
    finding: OperationalFinding,
    *,
    tenant_id: str | None = None,
    manual: bool = False,
) -> AutomationRun | None:
    """Run the default finding-to-ticket automation for a finding."""
    tenant = _tenant_for_finding(finding, tenant_id)
    rule = await ensure_default_rule(db, tenant_id=tenant)

    if not manual and not rule.enabled:
        return None

    if finding.linked_ticket_id:
        run = await _create_run(
            db,
            rule=rule,
            finding=finding,
            tenant_id=tenant,
            status=AutomationRunStatus.skipped.value,
            summary="Finding already has a linked ticket.",
        )
        await _add_step(
            db,
            run=run,
            order_index=1,
            step_key="dedupe",
            action_type="dedupe",
            status=AutomationStepStatus.skipped.value,
            input_data={"finding_id": str(finding.id)},
            output_data={"linked_ticket_id": str(finding.linked_ticket_id)},
        )
        return run

    matched, reason = evaluate_rule_for_finding(rule, finding)
    if not matched and not manual:
        run = await _create_run(
            db,
            rule=rule,
            finding=finding,
            tenant_id=tenant,
            status=AutomationRunStatus.skipped.value,
            summary=reason or "Rule conditions did not match.",
        )
        await _add_step(
            db,
            run=run,
            order_index=1,
            step_key="conditions",
            action_type="condition_check",
            status=AutomationStepStatus.skipped.value,
            input_data={
                "finding_id": str(finding.id),
                "risk_score": finding.risk_score,
                "confidence": finding.confidence,
                "event_type": finding.event_type,
                "conditions": rule.conditions,
            },
            output_data={"matched": False, "reason": reason},
        )
        return run

    run = await _create_run(
        db,
        rule=rule,
        finding=finding,
        tenant_id=tenant,
        status=AutomationRunStatus.running.value,
        summary="Automation started.",
    )
    await _add_step(
        db,
        run=run,
        order_index=1,
        step_key="conditions",
        action_type="condition_check",
        status=AutomationStepStatus.succeeded.value,
        input_data={
            "finding_id": str(finding.id),
            "risk_score": finding.risk_score,
            "confidence": finding.confidence,
            "event_type": finding.event_type,
            "conditions": rule.conditions,
            "manual_override": manual,
        },
        output_data={"matched": True},
    )

    planned = planned_actions_for_finding(rule, finding, manual=manual)
    needs_approval = any(a.get("type") == "request_approval" for a in planned)
    if needs_approval:
        step = await _add_step(
            db,
            run=run,
            order_index=2,
            step_key="approval",
            action_type="request_approval",
            status=AutomationStepStatus.pending.value,
            input_data={
                "finding_id": str(finding.id),
                "risk_score": finding.risk_score,
                "reason": "High-risk finding requires review before ticket creation.",
            },
        )
        approval = AutomationApproval(
            id=uuid.uuid4(),
            run_id=run.id,
            step_id=step.id,
            status=AutomationApprovalStatus.pending.value,
            reason="High-risk finding requires review before ticket creation.",
        )
        db.add(approval)
        run.status = AutomationRunStatus.waiting_approval.value
        run.summary = "Waiting for approval before ticket creation."
        await db.flush()
        await db.refresh(run)
        return run

    await _create_ticket_and_finish(db, run=run, finding=finding, is_auto=not manual)
    return run


async def _create_ticket_and_finish(
    db: AsyncSession,
    *,
    run: AutomationRun,
    finding: OperationalFinding,
    is_auto: bool,
    start_order_index: int = 2,
) -> Ticket:
    create_step = await _add_step(
        db,
        run=run,
        order_index=start_order_index,
        step_key="create_ticket",
        action_type="create_ticket",
        status=AutomationStepStatus.running.value,
        input_data={"finding_id": str(finding.id), "is_auto": is_auto},
    )
    try:
        ticket = await create_ticket_for_finding(db, finding, is_auto=is_auto)
    except Exception as exc:
        create_step.status = AutomationStepStatus.failed.value
        create_step.error = str(exc)[:2000]
        create_step.completed_at = _now()
        run.status = AutomationRunStatus.failed.value
        run.error = str(exc)[:2000]
        run.summary = "Ticket creation failed."
        run.completed_at = _now()
        await db.flush()
        raise

    create_step.status = AutomationStepStatus.succeeded.value
    create_step.output = {"ticket_id": str(ticket.id), "run_id": str(ticket.run_id)}
    create_step.completed_at = _now()

    mark_step = await _add_step(
        db,
        run=run,
        order_index=start_order_index + 1,
        step_key="mark_finding_converted",
        action_type="mark_finding_converted",
        status=AutomationStepStatus.succeeded.value,
        input_data={"finding_id": str(finding.id)},
        output_data={
            "status": finding.status,
            "linked_ticket_id": str(finding.linked_ticket_id)
            if finding.linked_ticket_id
            else None,
        },
    )
    mark_step.completed_at = _now()
    run.status = AutomationRunStatus.succeeded.value
    run.summary = "Ticket created and finding updated."
    run.completed_at = _now()
    await db.flush()
    await db.refresh(run)
    return ticket


async def approve_automation(
    db: AsyncSession,
    *,
    approval_id: UUID,
    decided_by: str,
) -> AutomationRun:
    res = await db.execute(
        select(AutomationApproval).where(AutomationApproval.id == approval_id)
    )
    approval = res.scalar_one_or_none()
    if approval is None:
        raise LookupError("Approval not found")
    if approval.status != AutomationApprovalStatus.pending.value:
        raise ValueError("Approval has already been decided")

    run = (
        await db.execute(select(AutomationRun).where(AutomationRun.id == approval.run_id))
    ).scalar_one()
    finding = (
        await db.execute(
            select(OperationalFinding).where(
                OperationalFinding.id == run.trigger_ref_id
            )
        )
    ).scalar_one()
    step = (
        await db.execute(
            select(AutomationRunStep).where(AutomationRunStep.id == approval.step_id)
        )
    ).scalar_one()

    approval.status = AutomationApprovalStatus.approved.value
    approval.decided_by = decided_by
    approval.decided_at = _now()
    step.status = AutomationStepStatus.succeeded.value
    step.output = {"approved_by": decided_by}
    step.completed_at = _now()
    run.status = AutomationRunStatus.running.value
    run.summary = "Approval granted; creating ticket."

    await _create_ticket_and_finish(
        db,
        run=run,
        finding=finding,
        is_auto=True,
        start_order_index=3,
    )
    return run


async def reject_automation(
    db: AsyncSession,
    *,
    approval_id: UUID,
    decided_by: str,
) -> AutomationRun:
    res = await db.execute(
        select(AutomationApproval).where(AutomationApproval.id == approval_id)
    )
    approval = res.scalar_one_or_none()
    if approval is None:
        raise LookupError("Approval not found")
    if approval.status != AutomationApprovalStatus.pending.value:
        raise ValueError("Approval has already been decided")

    run = (
        await db.execute(select(AutomationRun).where(AutomationRun.id == approval.run_id))
    ).scalar_one()
    step = (
        await db.execute(
            select(AutomationRunStep).where(AutomationRunStep.id == approval.step_id)
        )
    ).scalar_one()
    approval.status = AutomationApprovalStatus.rejected.value
    approval.decided_by = decided_by
    approval.decided_at = _now()
    step.status = AutomationStepStatus.failed.value
    step.error = "Approval rejected"
    step.completed_at = _now()
    run.status = AutomationRunStatus.failed.value
    run.summary = "Ticket creation rejected."
    run.error = "Approval rejected"
    run.completed_at = _now()
    await db.flush()
    await db.refresh(run)
    return run
