"""Bounded tool registry and executor for LangGraph workflows.

Each tool is registered with metadata (mutability, confidence threshold) and
executed through a single dispatcher that enforces guardrails.
"""

from __future__ import annotations

import logging
from dataclasses import dataclass, field
from typing import Any, Callable
from uuid import UUID

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.config import settings

logger = logging.getLogger(__name__)

HIGH_RISK_SCENARIOS = {
    ("billing_issue", "critical"),
    ("incident_outage", "critical"),
    ("incident_outage", "high"),
}


@dataclass
class ToolDefinition:
    name: str
    description: str
    is_mutable: bool = False
    confidence_threshold: float = 0.0
    requires_approval: bool = False
    fn: Callable[..., dict] = field(default=lambda **kw: {})


# ── Tool registry ───────────────────────────────────────────────────

_TOOL_REGISTRY: dict[str, ToolDefinition] = {}


def register_tool(tool: ToolDefinition) -> None:
    _TOOL_REGISTRY[tool.name] = tool


def get_tool(name: str) -> ToolDefinition | None:
    return _TOOL_REGISTRY.get(name)


# ── Read-only tools ─────────────────────────────────────────────────

def _get_ticket_fn(ticket_id: str, **kwargs: Any) -> dict:
    """Fetch a ticket row from Postgres (sync, for use inside graph nodes)."""
    from sqlalchemy import create_engine
    from app.models.ticket import Ticket

    engine = create_engine(settings.database_url_sync, pool_pre_ping=True)
    with Session(engine) as db:
        row = db.execute(
            select(Ticket).where(Ticket.id == UUID(ticket_id))
        ).scalar_one_or_none()
        engine.dispose()

    if row is None:
        return {"error": f"Ticket {ticket_id} not found"}

    return {
        "ticket_id": str(row.id),
        "subject": row.subject,
        "body": row.body[:500],
        "customer_id": row.customer_id,
        "category": row.category,
        "summary": row.summary,
        "routed_team": row.routed_team,
        "priority": row.priority,
        "status": row.status.value if row.status else None,
    }


def _search_similar_tickets_fn(query: str, limit: int = 5, **kwargs: Any) -> dict:
    """Search the ticket memory Qdrant collection."""
    from app.services.ticket_memory import search_similar_tickets
    results = search_similar_tickets(query=query, limit=limit)
    return {"results": results, "count": len(results)}


def _get_policy_snippet_fn(policy_name: str, **kwargs: Any) -> dict:
    """Search the doc collection filtered to support playbooks and billing policies."""
    from app.services.retrieval import retrieve_chunks

    chunks = retrieve_chunks(
        query=policy_name,
        doc_type_filter="support_playbook",
        top_k=3,
    )
    if not chunks:
        chunks = retrieve_chunks(
            query=policy_name,
            doc_type_filter="billing_policy",
            top_k=3,
        )
    return {
        "snippets": [
            {"text": c["text"][:400], "document": c["document"], "section": c.get("section")}
            for c in chunks
        ],
        "count": len(chunks),
    }


# ── Mutable tools ───────────────────────────────────────────────────

def _update_ticket_status_fn(ticket_id: str, status: str, **kwargs: Any) -> dict:
    """Update a ticket's status in Postgres."""
    from sqlalchemy import create_engine
    from app.models.ticket import Ticket, TicketStatus

    try:
        new_status = TicketStatus(status)
    except ValueError:
        return {"error": f"Invalid status: {status}"}

    engine = create_engine(settings.database_url_sync, pool_pre_ping=True)
    with Session(engine) as db:
        row = db.execute(
            select(Ticket).where(Ticket.id == UUID(ticket_id))
        ).scalar_one_or_none()
        if row is None:
            engine.dispose()
            return {"error": f"Ticket {ticket_id} not found"}
        old_status = row.status.value if row.status else None
        row.status = new_status
        db.commit()
    engine.dispose()

    return {"ticket_id": ticket_id, "old_status": old_status, "new_status": status}


def _escalate_ticket_fn(ticket_id: str, reason: str, **kwargs: Any) -> dict:
    """Mark a ticket as needing escalation."""
    from sqlalchemy import create_engine
    from app.models.ticket import Ticket

    engine = create_engine(settings.database_url_sync, pool_pre_ping=True)
    with Session(engine) as db:
        row = db.execute(
            select(Ticket).where(Ticket.id == UUID(ticket_id))
        ).scalar_one_or_none()
        if row is None:
            engine.dispose()
            return {"error": f"Ticket {ticket_id} not found"}
        row.escalation_needed = True
        db.commit()
    engine.dispose()

    return {
        "ticket_id": ticket_id,
        "escalation_needed": True,
        "reason": reason,
        "handoff_required": True,
        "handoff_reason": f"Escalation: {reason}",
    }


# ── Register all tools ──────────────────────────────────────────────

register_tool(ToolDefinition(
    name="get_ticket",
    description="Fetch a ticket record from Postgres by ID",
    is_mutable=False,
    fn=_get_ticket_fn,
))

register_tool(ToolDefinition(
    name="search_similar_tickets",
    description="Search resolved tickets for similar past cases",
    is_mutable=False,
    fn=_search_similar_tickets_fn,
))

register_tool(ToolDefinition(
    name="get_policy_snippet",
    description="Retrieve support playbook or billing policy snippets",
    is_mutable=False,
    fn=_get_policy_snippet_fn,
))

register_tool(ToolDefinition(
    name="update_ticket_status",
    description="Update a ticket's status (mutable, gated)",
    is_mutable=True,
    confidence_threshold=settings.tool_confidence_threshold,
    requires_approval=False,
    fn=_update_ticket_status_fn,
))

register_tool(ToolDefinition(
    name="escalate_ticket",
    description="Escalate a ticket and flag for human handoff",
    is_mutable=True,
    confidence_threshold=settings.tool_confidence_threshold,
    requires_approval=True,
    fn=_escalate_ticket_fn,
))


# ── Dispatcher with guardrails ──────────────────────────────────────

def execute_tool(
    tool_name: str,
    tool_input: dict,
    confidence: float,
    state: dict | None = None,
) -> dict:
    """Execute a registered tool with confidence gating and high-risk checks."""
    tool = get_tool(tool_name)
    if tool is None:
        return {"tool": tool_name, "error": f"Unknown tool: {tool_name}", "was_gated": True}

    state = state or {}
    category = (state.get("classification") or {}).get("category", "")
    urgency = (state.get("extraction") or {}).get("urgency", "")

    if tool.is_mutable:
        if not settings.enable_mutable_tools:
            logger.warning(f"Mutable tool '{tool_name}' blocked: feature flag disabled")
            return {
                "tool": tool_name,
                "was_gated": True,
                "gate_reason": "mutable_tools_disabled",
            }

        if confidence < tool.confidence_threshold:
            logger.warning(
                f"Tool '{tool_name}' gated: confidence {confidence:.2f} "
                f"< threshold {tool.confidence_threshold}"
            )
            return {
                "tool": tool_name,
                "was_gated": True,
                "gate_reason": f"confidence {confidence:.2f} below {tool.confidence_threshold}",
            }

        if (category, urgency) in HIGH_RISK_SCENARIOS:
            logger.info(f"Tool '{tool_name}' -> handoff for high-risk {category}/{urgency}")
            return {
                "tool": tool_name,
                "was_gated": True,
                "gate_reason": f"high_risk: {category}/{urgency}",
                "handoff_required": True,
                "handoff_reason": f"High-risk scenario: {category}/{urgency}",
            }

    try:
        result = tool.fn(**tool_input)
        return {"tool": tool_name, "was_gated": False, "output": result}
    except Exception as exc:
        logger.error(f"Tool '{tool_name}' execution failed: {exc}")
        return {"tool": tool_name, "was_gated": False, "error": str(exc)}
