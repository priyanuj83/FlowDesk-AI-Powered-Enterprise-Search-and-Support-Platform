"""LangGraph node functions that wrap existing Phase 2 services.

Each node accepts the shared WorkflowState and returns a partial dict update.
"""

from __future__ import annotations

import logging
import time

from app.services.pipeline_logger import PipelineLogger
from app.services.ticket_classification import classify_ticket
from app.services.ticket_summarization import summarize_ticket
from app.services.ticket_extraction import extract_ticket_fields
from app.services.ticket_routing import route_ticket
from app.services.retrieval import retrieve_chunks
from app.services.generation import generate_grounded_answer

logger = logging.getLogger(__name__)

RETRIEVAL_CATEGORIES = {
    "technical_issue",
    "integration_api",
    "workflow_automation",
    "incident_outage",
}

HIGH_RISK_CATEGORIES = {
    ("billing_issue", "critical"),
    ("incident_outage", "critical"),
    ("incident_outage", "high"),
}


def _get_pipeline_logger(state: dict) -> PipelineLogger:
    """Return or create a PipelineLogger stored in state under '_pipeline_logger'."""
    pl = state.get("_pipeline_logger")
    if pl is None:
        pl = PipelineLogger(run_id=state.get("run_id"), total_steps=10)
    return pl


def _accumulate_tokens(state: dict, step_tokens: dict[str, int]) -> dict[str, int]:
    prev = state.get("tokens_used") or {"input": 0, "output": 0}
    return {
        "input": prev["input"] + step_tokens.get("input", 0),
        "output": prev["output"] + step_tokens.get("output", 0),
    }


# ── Task analysis ────────────────────────────────────────────────────

def task_analysis_node(state: dict) -> dict:
    """Determine request type and initialise shared tracking fields."""
    request_type = state.get("request_type", "ticket")
    pl = _get_pipeline_logger(state)
    pl.log_graph_start(f"{request_type}_workflow")
    return {
        "request_type": request_type,
        "retrieved_evidence": state.get("retrieved_evidence") or [],
        "similar_tickets": state.get("similar_tickets") or [],
        "tool_requests": [],
        "tool_results": [],
        "tokens_used": state.get("tokens_used") or {"input": 0, "output": 0},
        "confidence": 0.0,
        "handoff_required": False,
        "handoff_reason": None,
        "error": None,
        "_pipeline_logger": pl,
        "_step_counter": 1,
    }


# ── Classification ───────────────────────────────────────────────────

def classify_node(state: dict) -> dict:
    pl = _get_pipeline_logger(state)
    step = state.get("_step_counter", 1)
    result = classify_ticket(
        ticket_text=state["ticket_text"],
        subject=state.get("subject"),
        pipeline_logger=pl,
        step_number=step,
    )
    tokens = _accumulate_tokens(state, result.get("tokens_used", {}))
    return {
        "classification": {
            k: v for k, v in result.items() if k not in ("model", "tokens_used")
        },
        "confidence": result.get("confidence", 0.0),
        "tokens_used": tokens,
        "_pipeline_logger": pl,
        "_step_counter": step + 1,
    }


# ── Summarization ───────────────────────────────────────────────────

def summarize_node(state: dict) -> dict:
    pl = _get_pipeline_logger(state)
    step = state.get("_step_counter", 2)
    category = (state.get("classification") or {}).get("category")
    result = summarize_ticket(
        ticket_text=state["ticket_text"],
        subject=state.get("subject"),
        category=category,
        pipeline_logger=pl,
        step_number=step,
    )
    tokens = _accumulate_tokens(state, result.get("tokens_used", {}))
    return {
        "summarization": {
            k: v for k, v in result.items() if k not in ("model", "tokens_used")
        },
        "tokens_used": tokens,
        "_pipeline_logger": pl,
        "_step_counter": step + 1,
    }


# ── Extraction ──────────────────────────────────────────────────────

def extract_node(state: dict) -> dict:
    pl = _get_pipeline_logger(state)
    step = state.get("_step_counter", 3)
    category = (state.get("classification") or {}).get("category")
    summary = (state.get("summarization") or {}).get("summary")
    result = extract_ticket_fields(
        ticket_text=state["ticket_text"],
        subject=state.get("subject"),
        category=category,
        summary=summary,
        pipeline_logger=pl,
        step_number=step,
    )
    tokens = _accumulate_tokens(state, result.get("tokens_used", {}))
    return {
        "extraction": {
            k: v for k, v in result.items() if k not in ("model", "tokens_used")
        },
        "tokens_used": tokens,
        "_pipeline_logger": pl,
        "_step_counter": step + 1,
    }


# ── Retrieval decision ──────────────────────────────────────────────

def retrieval_decision_node(state: dict) -> dict:
    """Decide whether to retrieve doc evidence, similar tickets, both, or skip."""
    category = (state.get("classification") or {}).get("category", "")
    urgency = (state.get("extraction") or {}).get("urgency", "")
    escalation = (state.get("extraction") or {}).get("risk_indicators", [])

    need_docs = category in RETRIEVAL_CATEGORIES
    need_similar = urgency in ("critical", "high") or bool(escalation)

    if need_docs and need_similar:
        decision = "need_both"
    elif need_docs:
        decision = "need_docs"
    elif need_similar:
        decision = "need_similar"
    else:
        decision = "skip"

    logger.info(f"[run={state.get('run_id')}] Retrieval decision: {decision}")
    return {"_retrieval_decision": decision}


def retrieval_decision_router(state: dict) -> str:
    """Return the edge name based on the retrieval decision."""
    return state.get("_retrieval_decision", "skip")


# ── Retriever (document evidence) ───────────────────────────────────

def retriever_node(state: dict) -> dict:
    query = state.get("retrieval_query") or state.get("ticket_text") or state.get("question", "")
    doc_type_filter = state.get("doc_type_filter")
    customer_safe = bool(state.get("customer_safe"))
    start = time.time()
    chunks = retrieve_chunks(
        query=query,
        doc_type_filter=doc_type_filter,
        customer_safe=customer_safe,
    )
    duration = (time.time() - start) * 1000

    pl = _get_pipeline_logger(state)
    step = state.get("_step_counter", 5)
    pl.log_step(
        step_name="retrieval",
        step_number=step,
        input_data={
            "query": query[:200],
            "doc_type_filter": doc_type_filter,
            "customer_safe": customer_safe,
        },
        output_data={"num_chunks": len(chunks)},
        model="bge-small-en-v1.5",
        tokens_used={"input": 0, "output": 0},
        duration_ms=duration,
    )
    return {
        "retrieved_evidence": chunks,
        "_pipeline_logger": pl,
        "_step_counter": step + 1,
    }


# ── Similar ticket lookup ───────────────────────────────────────────

def similar_ticket_node(state: dict) -> dict:
    """Search the ticket memory collection for resolved cases similar to the current one."""
    from app.services.ticket_memory import search_similar_tickets

    query_parts = []
    if state.get("subject"):
        query_parts.append(state["subject"])
    cat = (state.get("classification") or {}).get("category")
    if cat:
        query_parts.append(cat)
    summary = (state.get("summarization") or {}).get("summary")
    if summary:
        query_parts.append(summary)
    query = " | ".join(query_parts) or state.get("ticket_text", "")

    start = time.time()
    similar = search_similar_tickets(query=query, limit=5)
    duration = (time.time() - start) * 1000

    pl = _get_pipeline_logger(state)
    step = state.get("_step_counter", 6)
    pl.log_step(
        step_name="similar_ticket_lookup",
        step_number=step,
        input_data={"query": query[:200]},
        output_data={"num_results": len(similar)},
        model="bge-small-en-v1.5",
        tokens_used={"input": 0, "output": 0},
        duration_ms=duration,
    )
    return {
        "similar_tickets": similar,
        "_pipeline_logger": pl,
        "_step_counter": step + 1,
    }


# ── Tool decision ───────────────────────────────────────────────────

def tool_decision_node(state: dict) -> dict:
    """Decide if any bounded tools should be invoked based on extraction/routing."""
    from app.config import settings

    requests: list[dict] = []

    if not settings.enable_mutable_tools:
        return {"tool_requests": requests, "_tool_decision": "no_tools"}

    category = (state.get("classification") or {}).get("category", "")
    urgency = (state.get("extraction") or {}).get("urgency", "")
    escalation_needed = (state.get("routing") or {}).get("escalation_needed", False)

    if escalation_needed and (category, urgency) not in HIGH_RISK_CATEGORIES:
        requests.append({
            "tool": "escalate_ticket",
            "input": {"reason": f"Auto-escalation: {category}/{urgency}"},
        })

    decision = "has_tools" if requests else "no_tools"
    return {"tool_requests": requests, "_tool_decision": decision}


def tool_decision_router(state: dict) -> str:
    return state.get("_tool_decision", "no_tools")


# ── Tool executor ───────────────────────────────────────────────────

def tool_executor_node(state: dict) -> dict:
    """Execute approved tool requests with confidence gating."""
    from app.workflows.tools import execute_tool

    results: list[dict] = []
    for req in state.get("tool_requests", []):
        result = execute_tool(
            tool_name=req["tool"],
            tool_input=req.get("input", {}),
            confidence=state.get("confidence", 0.0),
            state=state,
        )
        results.append(result)

    any_handoff = any(r.get("handoff_required") for r in results)
    reason = next(
        (r.get("handoff_reason") for r in results if r.get("handoff_required")),
        None,
    )
    return {
        "tool_results": results,
        "handoff_required": state.get("handoff_required", False) or any_handoff,
        "handoff_reason": state.get("handoff_reason") or reason,
    }


# ── Routing ─────────────────────────────────────────────────────────

def route_node(state: dict) -> dict:
    pl = _get_pipeline_logger(state)
    step = state.get("_step_counter", 7)
    category = (state.get("classification") or {}).get("category")
    urgency = (state.get("extraction") or {}).get("urgency")
    extraction = state.get("extraction") or {}
    extracted_for_routing = {
        k: v for k, v in extraction.items() if k not in ("model", "tokens_used")
    }

    result = route_ticket(
        ticket_text=state["ticket_text"],
        category=category,
        urgency=urgency,
        extracted_fields=extracted_for_routing,
        pipeline_logger=pl,
        step_number=step,
    )
    tokens = _accumulate_tokens(state, result.get("tokens_used", {}))
    return {
        "routing": {
            k: v for k, v in result.items() if k not in ("model", "tokens_used")
        },
        "tokens_used": tokens,
        "_pipeline_logger": pl,
        "_step_counter": step + 1,
    }


# ── Response generator (QA) ─────────────────────────────────────────

def response_generator_node(state: dict) -> dict:
    chunks = state.get("retrieved_evidence", [])
    question = state.get("question", "")

    start = time.time()
    result = generate_grounded_answer(question=question, retrieved_chunks=chunks)
    duration = (time.time() - start) * 1000

    pl = _get_pipeline_logger(state)
    step = state.get("_step_counter", 4)
    pl.log_step(
        step_name="response_generation",
        step_number=step,
        input_data={"question": question[:200], "num_chunks": len(chunks)},
        output_data={
            "answer": result.get("answer", ""),
            "citations": result.get("citations", []),
            "answer_length": len(result.get("answer", "")),
        },
        model=result.get("model", ""),
        tokens_used=result.get("tokens_used", {"input": 0, "output": 0}),
        duration_ms=duration,
    )
    tokens = _accumulate_tokens(state, result.get("tokens_used", {}))
    return {
        "response": result,
        "confidence": 1.0 if result.get("citations") else 0.5,
        "tokens_used": tokens,
        "_pipeline_logger": pl,
        "_step_counter": step + 1,
    }


# ── Validation ──────────────────────────────────────────────────────

def validation_node(state: dict) -> dict:
    """Validate outputs and set handoff flags for high-risk scenarios."""
    handoff = state.get("handoff_required", False)
    reason = state.get("handoff_reason")

    request_type = state.get("request_type", "ticket")

    if request_type == "qa":
        response = state.get("response") or {}
        citations = response.get("citations", [])
        answer = response.get("answer", "")
        if not citations and "don't have enough information" not in answer.lower():
            handoff = True
            reason = reason or "QA answer has no citations and did not abstain"

    elif request_type == "ticket":
        category = (state.get("classification") or {}).get("category", "")
        urgency = (state.get("extraction") or {}).get("urgency", "")
        if (category, urgency) in HIGH_RISK_CATEGORIES:
            handoff = True
            reason = reason or f"High-risk: {category}/{urgency}"

        routing = state.get("routing") or {}
        if routing.get("escalation_needed") and not handoff:
            handoff = True
            reason = reason or "Escalation needed per routing"

    pl = _get_pipeline_logger(state)
    step = state.get("_step_counter", 8)
    pl.log_step(
        step_name="validation",
        step_number=step,
        input_data={
            "request_type": request_type,
            "confidence": state.get("confidence", 0.0),
        },
        output_data={
            "handoff_required": handoff,
            "handoff_reason": reason,
        },
        model="",
        tokens_used={"input": 0, "output": 0},
        duration_ms=0,
    )
    return {
        "handoff_required": handoff,
        "handoff_reason": reason,
        "_pipeline_logger": pl,
        "_step_counter": step + 1,
    }


# ── State update / persist ──────────────────────────────────────────

def state_update_node(state: dict) -> dict:
    """Persist results and write the pipeline summary. DB persistence is handled by the caller."""
    pl = _get_pipeline_logger(state)
    status = "HANDOFF" if state.get("handoff_required") else "COMPLETED"
    if state.get("error"):
        status = "FAILED"
    pl.log_graph_end(status)
    return {"_pipeline_logger": pl}
