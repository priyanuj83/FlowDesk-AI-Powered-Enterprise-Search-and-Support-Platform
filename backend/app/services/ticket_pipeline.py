import logging
import time
import uuid
from datetime import datetime, timezone

from sqlalchemy.ext.asyncio import AsyncSession

from app.config import settings
from app.models.ticket import Ticket, TicketStatus
from app.services.pipeline_logger import PipelineLogger
from app.services.ticket_classification import classify_ticket
from app.services.ticket_summarization import summarize_ticket
from app.services.ticket_extraction import extract_ticket_fields
from app.services.ticket_routing import route_ticket

logger = logging.getLogger(__name__)


async def run_ticket_pipeline(
    ticket_text: str,
    subject: str | None,
    customer_id: str | None,
    db: AsyncSession,
) -> dict:
    """Orchestrate the full ticket processing pipeline: classify -> summarize -> extract -> route.

    Each step feeds its output into subsequent steps for richer context.
    All steps are logged to pipeline_runs/{run_id}/.
    The final result is persisted as a Ticket record in Postgres.
    """
    run_id = str(uuid.uuid4())
    pipeline_logger = PipelineLogger(run_id=run_id, total_steps=4)
    overall_start = time.time()

    logger.info(f"[run={run_id}] Starting full ticket pipeline")

    # Create the ticket record in pending state
    ticket = Ticket(
        subject=subject,
        body=ticket_text,
        customer_id=customer_id,
        run_id=uuid.UUID(run_id),
        status=TicketStatus.processing,
    )
    db.add(ticket)
    await db.flush()
    await db.refresh(ticket)
    ticket_id = ticket.id
    logger.info(f"[run={run_id}] Created ticket {ticket_id}")

    overall_status = "COMPLETED"
    total_tokens = {"input": 0, "output": 0}

    try:
        # Step 1: Classification
        logger.info(f"[run={run_id}] === Step 1/4: Classification ===")
        classification = classify_ticket(
            ticket_text=ticket_text,
            subject=subject,
            pipeline_logger=pipeline_logger,
            step_number=1,
        )
        category = classification["category"]
        total_tokens["input"] += classification["tokens_used"]["input"]
        total_tokens["output"] += classification["tokens_used"]["output"]

        # Step 2: Summarization (uses category from step 1)
        logger.info(f"[run={run_id}] === Step 2/4: Summarization ===")
        summarization = summarize_ticket(
            ticket_text=ticket_text,
            subject=subject,
            category=category,
            pipeline_logger=pipeline_logger,
            step_number=2,
        )
        total_tokens["input"] += summarization["tokens_used"]["input"]
        total_tokens["output"] += summarization["tokens_used"]["output"]

        # Step 3: Extraction (uses category + summary from steps 1-2)
        logger.info(f"[run={run_id}] === Step 3/4: Extraction ===")
        extraction = extract_ticket_fields(
            ticket_text=ticket_text,
            subject=subject,
            category=category,
            summary=summarization.get("summary"),
            pipeline_logger=pipeline_logger,
            step_number=3,
        )
        urgency = extraction.get("urgency")
        total_tokens["input"] += extraction["tokens_used"]["input"]
        total_tokens["output"] += extraction["tokens_used"]["output"]

        # Step 4: Routing (uses category + urgency + extracted fields from steps 1-3)
        logger.info(f"[run={run_id}] === Step 4/4: Routing ===")
        extracted_for_routing = {
            k: v for k, v in extraction.items()
            if k not in ("model", "tokens_used")
        }
        routing = route_ticket(
            ticket_text=ticket_text,
            category=category,
            urgency=urgency,
            extracted_fields=extracted_for_routing,
            pipeline_logger=pipeline_logger,
            step_number=4,
        )
        total_tokens["input"] += routing["tokens_used"]["input"]
        total_tokens["output"] += routing["tokens_used"]["output"]

        # Persist results to the ticket record
        ticket.category = classification["category"]
        ticket.category_confidence = classification.get("confidence")
        ticket.summary = summarization.get("summary")
        ticket.extracted_fields = extracted_for_routing
        ticket.routed_team = routing["team"]
        ticket.priority = routing["priority"]
        ticket.escalation_needed = routing.get("escalation_needed", False)
        ticket.status = TicketStatus.open
        ticket.processed_at = datetime.now(timezone.utc)
        await db.commit()
        await db.refresh(ticket)

        logger.info(f"[run={run_id}] Ticket {ticket_id} persisted with status=open")

    except Exception as exc:
        overall_status = "FAILED"
        logger.error(f"[run={run_id}] Pipeline failed at some step: {exc}")

        await db.rollback()
        ticket.status = TicketStatus.failed
        db.add(ticket)
        await db.commit()

        pipeline_logger.write_summary(overall_status="FAILED")
        raise

    total_duration_ms = (time.time() - overall_start) * 1000
    pipeline_logger.write_summary(overall_status=overall_status)

    logger.info(
        f"[run={run_id}] Pipeline complete: {total_duration_ms:.0f}ms total, "
        f"{total_tokens['input']}+{total_tokens['output']} tokens"
    )

    # Strip internal keys from sub-results before returning
    def _clean(d: dict) -> dict:
        return {k: v for k, v in d.items() if k not in ("model", "tokens_used")}

    return {
        "run_id": run_id,
        "ticket_id": ticket_id,
        "classification": _clean(classification),
        "summarization": _clean(summarization),
        "extraction": _clean(extraction),
        "routing": _clean(routing),
        "total_duration_ms": round(total_duration_ms, 1),
        "tokens_used": total_tokens,
        "model": settings.llm_model,
        "status": overall_status.lower(),
    }
