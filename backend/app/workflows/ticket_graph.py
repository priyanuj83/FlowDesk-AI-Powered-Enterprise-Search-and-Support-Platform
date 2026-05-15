"""LangGraph state-machine workflow for ticket processing.

Replaces the fixed sequential pipeline in services/ticket_pipeline.py.
"""

from __future__ import annotations

from langgraph.graph import END, StateGraph

from app.workflows.state import WorkflowState
from app.workflows.nodes import (
    task_analysis_node,
    classify_node,
    summarize_node,
    extract_node,
    retrieval_decision_node,
    retrieval_decision_router,
    retriever_node,
    similar_ticket_node,
    tool_decision_node,
    tool_decision_router,
    tool_executor_node,
    route_node,
    validation_node,
    state_update_node,
)


def build_ticket_graph() -> StateGraph:
    graph = StateGraph(WorkflowState)

    graph.add_node("task_analysis", task_analysis_node)
    graph.add_node("classify", classify_node)
    graph.add_node("summarize", summarize_node)
    graph.add_node("extract", extract_node)
    graph.add_node("retrieval_decision", retrieval_decision_node)
    graph.add_node("retriever", retriever_node)
    graph.add_node("similar_ticket", similar_ticket_node)
    graph.add_node("tool_decision", tool_decision_node)
    graph.add_node("tool_executor", tool_executor_node)
    graph.add_node("route", route_node)
    graph.add_node("validation", validation_node)
    graph.add_node("state_update", state_update_node)

    graph.set_entry_point("task_analysis")

    graph.add_edge("task_analysis", "classify")
    graph.add_edge("classify", "summarize")
    graph.add_edge("summarize", "extract")
    graph.add_edge("extract", "retrieval_decision")

    graph.add_conditional_edges(
        "retrieval_decision",
        retrieval_decision_router,
        {
            "need_docs": "retriever",
            "need_similar": "similar_ticket",
            "need_both": "retriever",
            "skip": "tool_decision",
        },
    )

    graph.add_edge("retriever", "similar_ticket")
    graph.add_edge("similar_ticket", "tool_decision")

    graph.add_conditional_edges(
        "tool_decision",
        tool_decision_router,
        {
            "has_tools": "tool_executor",
            "no_tools": "route",
        },
    )

    graph.add_edge("tool_executor", "route")
    graph.add_edge("route", "validation")
    graph.add_edge("validation", "state_update")
    graph.add_edge("state_update", END)

    return graph


ticket_workflow = build_ticket_graph().compile()
