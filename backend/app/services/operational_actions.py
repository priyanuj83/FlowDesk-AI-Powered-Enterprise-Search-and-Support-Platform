"""Create support tickets from proactive findings; optional full ticket graph."""

from __future__ import annotations

import logging
import time
import uuid
from datetime import datetime, timezone

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.config import settings
from app.models.operational import FindingStatus, OperationalFinding
from app.models.ticket import Ticket, TicketOrigin, TicketStatus
from app.models.workflow_run import WorkflowRun
from app.workflows.ticket_graph import ticket_workflow

logger = logging.getLogger(__name__)


def _format_ticket_body(finding: OperationalFinding) -> str:
    ev = finding.evidence if isinstance(finding.evidence, dict) else {}
    parts = [
        f"[Proactive finding {finding.id}]",
        "",
        f"Event: {finding.event_type}",
        f"Risk: {finding.risk_score:.2f}  Confidence: {finding.confidence:.2f}",
        "",
        (finding.summary or "").strip(),
    ]
    st = ev.get("similar_tickets")
    if isinstance(st, list) and st:
        parts.append("")
        parts.append("Similar past cases:")
        for t in st[:3]:
            tid = t.get("ticket_id") or t.get("payload", {}).get("ticket_id", "")
            parts.append(f"- {tid}: {(t.get('summary') or '')[:120]}")
    return "\n".join(parts).strip()


async def create_ticket_for_finding(
    db: AsyncSession,
    finding: OperationalFinding,
    *,
    is_auto: bool = False,
) -> Ticket:
    """Create a ticket linked to the finding, optionally run full LangGraph pipeline."""
    if finding.linked_ticket_id:
        res = await db.execute(
            select(Ticket).where(Ticket.id == finding.linked_ticket_id)
        )
        existing = res.scalar_one_or_none()
        if existing is not None:
            return existing

    run_id = str(uuid.uuid4())
    subj = f"[Proactive] {finding.event_type}"
    if finding.summary:
        subj = f"{subj} — {finding.summary[:80]}"

    ticket = Ticket(
        subject=subj,
        body=_format_ticket_body(finding),
        customer_id=None,
        run_id=uuid.UUID(run_id),
        status=TicketStatus.processing,
        origin=TicketOrigin.proactive.value,
        proactive_finding_id=finding.id,
    )
    db.add(ticket)
    await db.flush()
    await db.refresh(ticket)

    if settings.proactive_run_ticket_graph_on_auto_create:
        try:
            t0 = time.time()
            initial = {
                "run_id": run_id,
                "request_type": "ticket",
                "ticket_text": ticket.body,
                "subject": ticket.subject,
                "customer_id": ticket.customer_id,
            }
            final = ticket_workflow.invoke(initial)
            classification = final.get("classification") or {}
            summ = final.get("summarization") or {}
            ext = final.get("extraction") or {}
            routing = final.get("routing") or {}
            ticket.category = classification.get("category")
            ticket.category_confidence = classification.get("confidence")
            ticket.summary = summ.get("summary")
            ticket.extracted_fields = {k: v for k, v in ext.items() if k not in ("model", "tokens_used")}
            ticket.routed_team = routing.get("team")
            ticket.priority = routing.get("priority")
            ticket.escalation_needed = routing.get("escalation_needed", False)
            ticket.status = TicketStatus.open
            ticket.processed_at = datetime.now(timezone.utc)
            total_ms = (time.time() - t0) * 1000
            wfr = WorkflowRun(
                run_type="proactive",
                graph_name="ticket",
                state_snapshot=final,
                status="completed",
                handoff_required=final.get("handoff_required", False),
                handoff_reason=final.get("handoff_reason"),
                total_duration_ms=round(total_ms, 1),
                ticket_id=ticket.id,
            )
            db.add(wfr)
        except Exception as exc:  # noqa: BLE001
            logger.error("Ticket graph failed for proactive ticket %s: %s", ticket.id, exc)
            ticket.status = TicketStatus.failed
    else:
        ticket.category = "operational"
        ticket.summary = finding.summary
        ticket.routed_team = finding.recommended_team
        ticket.priority = finding.recommended_priority or "medium"
        ticket.escalation_needed = finding.risk_score >= 0.85
        ticket.status = TicketStatus.open
        ticket.processed_at = datetime.now(timezone.utc)
        db.add(
            WorkflowRun(
                run_type="proactive",
                graph_name="ticket_skipped",
                state_snapshot={"reason": "proactive_run_ticket_graph_on_auto_create=False"},
                status="completed",
                ticket_id=ticket.id,
            )
        )

    finding.linked_ticket_id = ticket.id
    if is_auto:
        finding.status = FindingStatus.auto_executed.value
    else:
        finding.status = FindingStatus.converted_to_ticket.value
    await db.flush()
    return ticket
