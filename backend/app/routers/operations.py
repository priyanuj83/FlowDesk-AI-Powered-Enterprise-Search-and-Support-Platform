import logging
import uuid
from datetime import datetime, timezone
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.database import get_db
from app.models.operational import FindingStatus, OperationalFinding, OperationalSignal
from app.models.ticket import Ticket
from app.schemas.operational import (
    CreateTicketFromFindingResponse,
    DetectRequest,
    DetectResponse,
    DismissResponse,
    FindingDetailResponse,
    FindingListItem,
    FindingListResponse,
    SignalIngestRequest,
    SignalIngestResponse,
)
from app.services.automation import trigger_finding_automation
from app.services.operational_detection import run_proactive_detection
from app.services.operational_fingerprint import compute_signal_fingerprint

logger = logging.getLogger(__name__)
router = APIRouter(tags=["operations"])


@router.post("/signals", response_model=SignalIngestResponse)
async def post_signals(
    body: SignalIngestRequest,
    db: AsyncSession = Depends(get_db),
):
    """Ingest a batch of normalized signals; optional immediate detection run on this batch."""
    batch_id = uuid.uuid4()
    signal_ids: list[uuid.UUID] = []
    for s in body.signals:
        occurred = s.occurred_at_parsed()
        payload = s.payload
        sig = OperationalSignal(
            id=uuid.uuid4(),
            event_type=s.event_type,
            occurred_at=occurred,
            tenant_id=s.tenant_id,
            customer_id=s.customer_id,
            payload=payload,
            source=(s.source or "api")[:32],
            fingerprint=compute_signal_fingerprint(s.event_type, payload),
            ingestion_batch_id=batch_id,
        )
        db.add(sig)
        signal_ids.append(sig.id)
    await db.flush()

    detection = None
    if body.run_detection:
        detection = await run_proactive_detection(
            db, only_signal_ids=signal_ids
        )
    await db.commit()
    return SignalIngestResponse(
        ingested=len(signal_ids),
        signal_ids=signal_ids,
        batch_id=batch_id,
        detection=detection,
    )


@router.post("/detect", response_model=DetectResponse)
async def post_detect(
    body: DetectRequest,
    db: AsyncSession = Depends(get_db),
):
    """Run detection on recent signals (not limited to a single batch)."""
    out = await run_proactive_detection(
        db, since_hours=body.since_hours, only_signal_ids=None
    )
    await db.commit()
    return DetectResponse(
        run_id=out["run_id"],
        finding_ids=out["finding_ids"],
        candidates=out["candidates"],
        workflow=out["workflow"],
    )


@router.get("/findings", response_model=FindingListResponse)
async def list_findings(
    db: AsyncSession = Depends(get_db),
    limit: int = Query(50, ge=1, le=200),
    offset: int = Query(0, ge=0),
    tenant_id: str = Query("demo"),
    status: str | None = Query(
        None,
        description="Filter by finding status (e.g. open, dismissed).",
    ),
):
    count_q = (
        select(func.count())
        .select_from(OperationalFinding)
        .where(OperationalFinding.tenant_id == tenant_id)
    )
    if status:
        count_q = count_q.where(OperationalFinding.status == status)
    total_r = await db.execute(count_q)
    total = int(total_r.scalar() or 0)

    q = (
        select(OperationalFinding)
        .where(OperationalFinding.tenant_id == tenant_id)
        .order_by(OperationalFinding.created_at.desc())
    )
    if status:
        q = q.where(OperationalFinding.status == status)
    q = q.limit(limit).offset(offset)
    r = await db.execute(q)
    rows = list(r.scalars().all())
    return FindingListResponse(
        findings=[FindingListItem.model_validate(f) for f in rows],
        total=total,
    )


@router.get("/findings/{finding_id}", response_model=FindingDetailResponse)
async def get_finding(
    finding_id: UUID,
    db: AsyncSession = Depends(get_db),
):
    res = await db.execute(
        select(OperationalFinding).where(OperationalFinding.id == finding_id)
    )
    row = res.scalar_one_or_none()
    if not row:
        raise HTTPException(status_code=404, detail="Finding not found")
    return FindingDetailResponse.model_validate(row)


@router.post("/findings/{finding_id}/dismiss", response_model=DismissResponse)
async def dismiss_finding(
    finding_id: UUID,
    db: AsyncSession = Depends(get_db),
):
    res = await db.execute(
        select(OperationalFinding).where(OperationalFinding.id == finding_id)
    )
    row = res.scalar_one_or_none()
    if not row:
        raise HTTPException(status_code=404, detail="Finding not found")
    row.status = FindingStatus.dismissed.value
    row.updated_at = datetime.now(timezone.utc)
    await db.commit()
    return DismissResponse(id=row.id, status=row.status)


@router.post(
    "/findings/{finding_id}/create-ticket",
    response_model=CreateTicketFromFindingResponse,
)
async def create_ticket(
    finding_id: UUID,
    db: AsyncSession = Depends(get_db),
):
    res = await db.execute(
        select(OperationalFinding).where(OperationalFinding.id == finding_id)
    )
    row = res.scalar_one_or_none()
    if not row:
        raise HTTPException(status_code=404, detail="Finding not found")
    if row.status == FindingStatus.dismissed.value:
        raise HTTPException(status_code=400, detail="Finding is dismissed")
    run = await trigger_finding_automation(db, row, manual=True)
    if not row.linked_ticket_id:
        raise HTTPException(status_code=500, detail="Automation did not create a ticket")
    ticket = (
        await db.execute(select(Ticket).where(Ticket.id == row.linked_ticket_id))
    ).scalar_one_or_none()
    if ticket is None:
        raise HTTPException(status_code=500, detail="Linked ticket not found")
    run_id = str(ticket.run_id) if ticket.run_id else (str(run.id) if run else None)
    await db.commit()
    return CreateTicketFromFindingResponse(
        finding_id=row.id,
        ticket_id=ticket.id,
        run_id=run_id,
    )
