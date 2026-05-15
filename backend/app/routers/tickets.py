import logging
import time
import uuid
from datetime import datetime, timezone
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.config import settings
from app.database import get_db
from app.models.ticket import Ticket, TicketStatus
from app.schemas.ticket import (
    ClassificationResponse,
    ClassificationResult,
    ExtractionResponse,
    ExtractionResult,
    RoutingResponse,
    RoutingResult,
    SummarizationResponse,
    SummarizationResult,
    TicketDetailResponse,
    TicketListItem,
    TicketListResponse,
    TicketProcessResponse,
    TicketRequest,
    TicketUpdateRequest,
)
from app.services.pipeline_logger import PipelineLogger
from app.services.ticket_classification import classify_ticket
from app.services.ticket_extraction import extract_ticket_fields
from app.services.ticket_routing import route_ticket
from app.services.ticket_summarization import summarize_ticket
from app.workflows.ticket_graph import ticket_workflow

logger = logging.getLogger(__name__)

router = APIRouter(tags=["tickets"])

_SUMMARY_PREVIEW_MAX = 200


def _summary_preview(text: str | None) -> str | None:
    if not text or not str(text).strip():
        return None
    s = str(text).strip()
    if len(s) <= _SUMMARY_PREVIEW_MAX:
        return s
    return s[: _SUMMARY_PREVIEW_MAX - 1].rstrip() + "…"


def _urgency_from_extracted(extracted: dict | None) -> str | None:
    if not extracted:
        return None
    u = extracted.get("urgency")
    if isinstance(u, str) and u.strip():
        return u.strip()
    return None


def _ticket_to_list_item(t: Ticket) -> TicketListItem:
    extracted = t.extracted_fields if isinstance(t.extracted_fields, dict) else None
    return TicketListItem(
        id=t.id,
        customer_id=t.customer_id,
        subject=t.subject,
        status=t.status.value,
        priority=t.priority,
        run_id=t.run_id,
        created_at=t.created_at,
        processed_at=t.processed_at,
        category=t.category,
        summary_preview=_summary_preview(t.summary),
        urgency=_urgency_from_extracted(extracted),
        routed_team=t.routed_team,
        escalation_needed=t.escalation_needed,
    )


def _ticket_to_detail(t: Ticket) -> TicketDetailResponse:
    return TicketDetailResponse(
        id=t.id,
        customer_id=t.customer_id,
        subject=t.subject,
        body=t.body,
        category=t.category,
        category_confidence=t.category_confidence,
        summary=t.summary,
        extracted_fields=t.extracted_fields,
        routed_team=t.routed_team,
        priority=t.priority,
        escalation_needed=t.escalation_needed,
        resolution_notes=t.resolution_notes,
        feedback_score=t.feedback_score,
        run_id=t.run_id,
        status=t.status.value,
        created_at=t.created_at,
        processed_at=t.processed_at,
        closed_at=t.closed_at,
    )


@router.get("", response_model=TicketListResponse)
async def list_tickets(
    db: AsyncSession = Depends(get_db),
    limit: int = Query(50, ge=1, le=200),
    offset: int = Query(0, ge=0),
    customer_id: str | None = Query(
        None,
        description="When set, return only tickets for this customer (UX scoping; not auth).",
    ),
):
    """List persisted support tickets (newest first).

    Optional ``customer_id`` filters rows for portal UX; it is not a security
    boundary without authenticated identity (callers can omit or spoof the param).
    """
    base = select(Ticket)
    count_base = select(func.count()).select_from(Ticket)
    if customer_id is not None and customer_id != "":
        base = base.where(Ticket.customer_id == customer_id)
        count_base = count_base.where(Ticket.customer_id == customer_id)

    result = await db.execute(
        base.order_by(Ticket.created_at.desc()).limit(limit).offset(offset)
    )
    rows = list(result.scalars().all())

    count_result = await db.execute(count_base)
    total = int(count_result.scalar() or 0)

    return TicketListResponse(
        tickets=[_ticket_to_list_item(t) for t in rows],
        total=total,
    )


@router.get("/{ticket_id}", response_model=TicketDetailResponse)
async def get_ticket(ticket_id: UUID, db: AsyncSession = Depends(get_db)):
    """Return a single ticket with full pipeline fields."""
    result = await db.execute(select(Ticket).where(Ticket.id == ticket_id))
    ticket = result.scalar_one_or_none()
    if not ticket:
        raise HTTPException(status_code=404, detail="Ticket not found")
    return _ticket_to_detail(ticket)


@router.patch("/{ticket_id}", response_model=TicketDetailResponse)
async def update_ticket(
    ticket_id: UUID,
    body: TicketUpdateRequest,
    db: AsyncSession = Depends(get_db),
):
    """Mark a triaged ticket as closed (support workspace). Only ``open`` → ``closed``."""
    if body.status is None or body.status != TicketStatus.closed.value:
        raise HTTPException(
            status_code=400,
            detail="Set status to 'closed' to close an open ticket.",
        )

    result = await db.execute(select(Ticket).where(Ticket.id == ticket_id))
    ticket = result.scalar_one_or_none()
    if not ticket:
        raise HTTPException(status_code=404, detail="Ticket not found")
    if ticket.status != TicketStatus.open:
        raise HTTPException(
            status_code=400,
            detail="Only open tickets can be closed.",
        )
    ticket.status = TicketStatus.closed
    ticket.closed_at = datetime.now(timezone.utc)
    if body.resolution_notes is not None:
        ticket.resolution_notes = body.resolution_notes

    await db.commit()
    await db.refresh(ticket)
    return _ticket_to_detail(ticket)


@router.post("/classify", response_model=ClassificationResponse)
async def classify(request: TicketRequest):
    """Classify a support ticket into one of 9 categories."""
    pl = PipelineLogger(total_steps=1)
    result = classify_ticket(
        ticket_text=request.body,
        subject=request.subject,
        pipeline_logger=pl,
        step_number=1,
    )
    pl.write_summary()
    return ClassificationResponse(
        run_id=pl.run_id,
        classification=ClassificationResult(
            category=result["category"],
            confidence=result["confidence"],
            reasoning=result["reasoning"],
        ),
        model=result["model"],
        tokens_used=result["tokens_used"],
    )


@router.post("/summarize", response_model=SummarizationResponse)
async def summarize(request: TicketRequest):
    """Generate an actionable summary of a support ticket."""
    pl = PipelineLogger(total_steps=1)
    result = summarize_ticket(
        ticket_text=request.body,
        subject=request.subject,
        category=None,
        pipeline_logger=pl,
        step_number=1,
    )
    pl.write_summary()
    return SummarizationResponse(
        run_id=pl.run_id,
        summarization=SummarizationResult(
            summary=result["summary"],
            key_points=result["key_points"],
            customer_sentiment=result["customer_sentiment"],
            action_required=result["action_required"],
        ),
        model=result["model"],
        tokens_used=result["tokens_used"],
    )


@router.post("/extract", response_model=ExtractionResponse)
async def extract(request: TicketRequest):
    """Extract structured fields from a support ticket."""
    pl = PipelineLogger(total_steps=1)
    result = extract_ticket_fields(
        ticket_text=request.body,
        subject=request.subject,
        category=None,
        summary=None,
        pipeline_logger=pl,
        step_number=1,
    )
    pl.write_summary()
    return ExtractionResponse(
        run_id=pl.run_id,
        extraction=ExtractionResult(
            issue_type=result["issue_type"],
            urgency=result["urgency"],
            affected_feature=result.get("affected_feature"),
            customer_impact=result["customer_impact"],
            requested_action=result.get("requested_action"),
            deadlines=result.get("deadlines"),
            risk_indicators=result.get("risk_indicators", []),
        ),
        model=result["model"],
        tokens_used=result["tokens_used"],
    )


@router.post("/route", response_model=RoutingResponse)
async def route(request: TicketRequest):
    """Determine routing team and priority for a support ticket."""
    pl = PipelineLogger(total_steps=1)
    result = route_ticket(
        ticket_text=request.body,
        category=None,
        urgency=None,
        extracted_fields=None,
        pipeline_logger=pl,
        step_number=1,
    )
    pl.write_summary()
    return RoutingResponse(
        run_id=pl.run_id,
        routing=RoutingResult(
            team=result["team"],
            priority=result["priority"],
            escalation_needed=result["escalation_needed"],
            routing_reasoning=result["routing_reasoning"],
        ),
        model=result["model"],
        tokens_used=result["tokens_used"],
    )


@router.post("/process", response_model=TicketProcessResponse)
async def process_ticket(
    request: TicketRequest,
    db: AsyncSession = Depends(get_db),
):
    """Run the full ticket processing pipeline via LangGraph workflow.

    Results are persisted to Postgres and logged to pipeline_runs/{run_id}/.
    """
    run_id = str(uuid.uuid4())
    overall_start = time.time()

    ticket = Ticket(
        subject=request.subject,
        body=request.body,
        customer_id=request.customer_id,
        run_id=uuid.UUID(run_id),
        status=TicketStatus.processing,
    )
    db.add(ticket)
    await db.flush()
    await db.refresh(ticket)

    try:
        initial_state = {
            "run_id": run_id,
            "request_type": "ticket",
            "ticket_text": request.body,
            "subject": request.subject,
            "customer_id": request.customer_id,
        }

        final_state = ticket_workflow.invoke(initial_state)

        classification = final_state.get("classification") or {}
        summarization = final_state.get("summarization") or {}
        extraction = final_state.get("extraction") or {}
        routing = final_state.get("routing") or {}

        ticket.category = classification.get("category")
        ticket.category_confidence = classification.get("confidence")
        ticket.summary = summarization.get("summary")
        ticket.extracted_fields = {
            k: v for k, v in extraction.items()
            if k not in ("model", "tokens_used")
        }
        ticket.routed_team = routing.get("team")
        ticket.priority = routing.get("priority")
        ticket.escalation_needed = routing.get("escalation_needed", False)
        ticket.status = TicketStatus.open
        ticket.processed_at = datetime.now(timezone.utc)
        await db.commit()
        await db.refresh(ticket)

        total_duration_ms = (time.time() - overall_start) * 1000
        status = "handoff" if final_state.get("handoff_required") else "completed"

        return TicketProcessResponse(
            run_id=run_id,
            ticket_id=ticket.id,
            classification=ClassificationResult(**classification),
            summarization=SummarizationResult(**summarization),
            extraction=ExtractionResult(**extraction),
            routing=RoutingResult(**routing),
            total_duration_ms=round(total_duration_ms, 1),
            tokens_used=final_state.get("tokens_used", {"input": 0, "output": 0}),
            model=settings.llm_model,
            status=status,
            handoff_required=final_state.get("handoff_required", False),
            handoff_reason=final_state.get("handoff_reason"),
        )

    except Exception as exc:
        logger.error(f"[run={run_id}] Graph pipeline failed: {exc}")
        await db.rollback()
        ticket.status = TicketStatus.failed
        db.add(ticket)
        await db.commit()
        raise
