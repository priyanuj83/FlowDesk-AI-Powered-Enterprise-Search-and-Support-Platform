"""Shared workflow state used by both ticket and QA LangGraph graphs."""

from __future__ import annotations

from typing import TypedDict


class WorkflowState(TypedDict, total=False):
    # Pipeline identity
    run_id: str
    request_type: str  # "ticket" or "qa"

    # Ticket-specific inputs
    ticket_text: str | None
    subject: str | None
    customer_id: str | None

    # QA-specific inputs
    question: str | None
    doc_type_filter: str | None
    customer_safe: bool

    # Step outputs
    classification: dict | None
    summarization: dict | None
    extraction: dict | None
    routing: dict | None

    # Retrieval
    retrieval_query: str | None
    retrieved_evidence: list[dict]
    similar_tickets: list[dict]

    # Tool layer
    tool_requests: list[dict]
    tool_results: list[dict]

    # Final output
    response: dict | None

    # Confidence & handoff
    confidence: float
    handoff_required: bool
    handoff_reason: str | None

    # Accumulated token usage
    tokens_used: dict[str, int]

    # Error tracking
    error: str | None
