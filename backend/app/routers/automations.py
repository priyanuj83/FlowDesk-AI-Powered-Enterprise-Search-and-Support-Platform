from __future__ import annotations

from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.database import get_db
from app.models.automation import (
    AutomationApproval,
    AutomationRule,
    AutomationRun,
    AutomationRunStep,
)
from app.models.operational import OperationalFinding
from app.schemas.automation import (
    ApprovalDecisionRequest,
    AutomationRuleCreate,
    AutomationRuleListResponse,
    AutomationRuleResponse,
    AutomationRuleUpdate,
    AutomationRunDetailResponse,
    AutomationRunListItem,
    AutomationRunListResponse,
    AutomationTestRequest,
    AutomationTestResponse,
)
from app.services.automation import (
    DEFAULT_TENANT_ID,
    approve_automation,
    ensure_default_rule,
    evaluate_rule_for_finding,
    planned_actions_for_finding,
    reject_automation,
)

router = APIRouter(tags=["automations"])


def _run_item(run: AutomationRun, rule_name: str | None) -> AutomationRunListItem:
    return AutomationRunListItem(
        id=run.id,
        rule_id=run.rule_id,
        rule_name=rule_name,
        tenant_id=run.tenant_id,
        trigger_type=run.trigger_type,
        trigger_ref_type=run.trigger_ref_type,
        trigger_ref_id=run.trigger_ref_id,
        status=run.status,
        summary=run.summary,
        error=run.error,
        created_at=run.created_at,
        updated_at=run.updated_at,
        completed_at=run.completed_at,
    )


@router.get("/rules", response_model=AutomationRuleListResponse)
async def list_rules(
    db: AsyncSession = Depends(get_db),
    tenant_id: str = Query(DEFAULT_TENANT_ID),
):
    await ensure_default_rule(db, tenant_id=tenant_id)
    result = await db.execute(
        select(AutomationRule)
        .where(AutomationRule.tenant_id == tenant_id)
        .order_by(AutomationRule.created_at.asc())
    )
    rows = list(result.scalars().all())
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
    return AutomationRuleListResponse(
        rules=[AutomationRuleResponse.model_validate(r) for r in rows],
        total=total,
    )


@router.post("/rules", response_model=AutomationRuleResponse)
async def create_rule(
    body: AutomationRuleCreate,
    db: AsyncSession = Depends(get_db),
):
    row = AutomationRule(
        tenant_id=body.tenant_id or DEFAULT_TENANT_ID,
        name=body.name,
        description=body.description,
        enabled=body.enabled,
        trigger_type=body.trigger_type,
        conditions=body.conditions,
        actions=body.actions,
    )
    db.add(row)
    await db.commit()
    await db.refresh(row)
    return AutomationRuleResponse.model_validate(row)


@router.patch("/rules/{rule_id}", response_model=AutomationRuleResponse)
async def update_rule(
    rule_id: UUID,
    body: AutomationRuleUpdate,
    db: AsyncSession = Depends(get_db),
):
    row = (
        await db.execute(select(AutomationRule).where(AutomationRule.id == rule_id))
    ).scalar_one_or_none()
    if row is None:
        raise HTTPException(status_code=404, detail="Automation rule not found")
    if body.name is not None:
        row.name = body.name
    if body.description is not None:
        row.description = body.description
    if body.enabled is not None:
        row.enabled = body.enabled
    if body.conditions is not None:
        row.conditions = body.conditions
    if body.actions is not None:
        row.actions = body.actions
    await db.commit()
    await db.refresh(row)
    return AutomationRuleResponse.model_validate(row)


@router.get("/runs", response_model=AutomationRunListResponse)
async def list_runs(
    db: AsyncSession = Depends(get_db),
    tenant_id: str = Query(DEFAULT_TENANT_ID),
    limit: int = Query(50, ge=1, le=200),
    offset: int = Query(0, ge=0),
    trigger_ref_type: str | None = Query(None),
    trigger_ref_id: UUID | None = Query(None),
):
    q = (
        select(AutomationRun, AutomationRule.name)
        .outerjoin(AutomationRule, AutomationRule.id == AutomationRun.rule_id)
        .where(AutomationRun.tenant_id == tenant_id)
    )
    count_q = (
        select(func.count())
        .select_from(AutomationRun)
        .where(AutomationRun.tenant_id == tenant_id)
    )
    if trigger_ref_type:
        q = q.where(AutomationRun.trigger_ref_type == trigger_ref_type)
        count_q = count_q.where(AutomationRun.trigger_ref_type == trigger_ref_type)
    if trigger_ref_id:
        q = q.where(AutomationRun.trigger_ref_id == trigger_ref_id)
        count_q = count_q.where(AutomationRun.trigger_ref_id == trigger_ref_id)

    rows = list(
        (
            await db.execute(
                q.order_by(AutomationRun.created_at.desc()).limit(limit).offset(offset)
            )
        ).all()
    )
    total = int((await db.execute(count_q)).scalar() or 0)
    return AutomationRunListResponse(
        runs=[_run_item(run, rule_name) for run, rule_name in rows],
        total=total,
    )


@router.get("/runs/{run_id}", response_model=AutomationRunDetailResponse)
async def get_run(
    run_id: UUID,
    db: AsyncSession = Depends(get_db),
):
    res = await db.execute(
        select(AutomationRun, AutomationRule.name)
        .outerjoin(AutomationRule, AutomationRule.id == AutomationRun.rule_id)
        .where(AutomationRun.id == run_id)
    )
    row = res.first()
    if row is None:
        raise HTTPException(status_code=404, detail="Automation run not found")
    run, rule_name = row
    steps = list(
        (
            await db.execute(
                select(AutomationRunStep)
                .where(AutomationRunStep.run_id == run_id)
                .order_by(AutomationRunStep.order_index.asc())
            )
        ).scalars().all()
    )
    approvals = list(
        (
            await db.execute(
                select(AutomationApproval)
                .where(AutomationApproval.run_id == run_id)
                .order_by(AutomationApproval.created_at.asc())
            )
        ).scalars().all()
    )
    return AutomationRunDetailResponse(
        **_run_item(run, rule_name).model_dump(),
        steps=steps,
        approvals=approvals,
    )


@router.post("/approvals/{approval_id}/approve", response_model=AutomationRunDetailResponse)
async def approve(
    approval_id: UUID,
    body: ApprovalDecisionRequest | None = None,
    db: AsyncSession = Depends(get_db),
):
    try:
        run = await approve_automation(
            db,
            approval_id=approval_id,
            decided_by=(body.decided_by if body else "demo-agent"),
        )
    except LookupError as exc:
        raise HTTPException(status_code=404, detail=str(exc)) from exc
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc
    await db.commit()
    return await get_run(run.id, db)


@router.post("/approvals/{approval_id}/reject", response_model=AutomationRunDetailResponse)
async def reject(
    approval_id: UUID,
    body: ApprovalDecisionRequest | None = None,
    db: AsyncSession = Depends(get_db),
):
    try:
        run = await reject_automation(
            db,
            approval_id=approval_id,
            decided_by=(body.decided_by if body else "demo-agent"),
        )
    except LookupError as exc:
        raise HTTPException(status_code=404, detail=str(exc)) from exc
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc
    await db.commit()
    return await get_run(run.id, db)


@router.post("/test", response_model=AutomationTestResponse)
async def test_rule(
    body: AutomationTestRequest,
    db: AsyncSession = Depends(get_db),
):
    finding = (
        await db.execute(
            select(OperationalFinding).where(OperationalFinding.id == body.finding_id)
        )
    ).scalar_one_or_none()
    if finding is None:
        raise HTTPException(status_code=404, detail="Finding not found")
    if body.rule_id:
        rule = (
            await db.execute(
                select(AutomationRule).where(AutomationRule.id == body.rule_id)
            )
        ).scalar_one_or_none()
        if rule is None:
            raise HTTPException(status_code=404, detail="Automation rule not found")
    else:
        rule = await ensure_default_rule(db, tenant_id=body.tenant_id)
    matched, reason = evaluate_rule_for_finding(rule, finding)
    return AutomationTestResponse(
        matched=matched,
        reason=reason,
        planned_actions=planned_actions_for_finding(rule, finding),
    )
