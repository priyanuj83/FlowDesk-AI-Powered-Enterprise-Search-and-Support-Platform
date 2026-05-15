"""LangGraph state-machine workflow for QA (question-answering).

Replaces the direct retrieve -> generate chain in routers/qa.py.
"""

from __future__ import annotations

from langgraph.graph import END, StateGraph

from app.workflows.state import WorkflowState
from app.workflows.nodes import (
    task_analysis_node,
    retriever_node,
    response_generator_node,
    validation_node,
    state_update_node,
)


def build_qa_graph() -> StateGraph:
    graph = StateGraph(WorkflowState)

    graph.add_node("task_analysis", task_analysis_node)
    graph.add_node("retriever", retriever_node)
    graph.add_node("response_generator", response_generator_node)
    graph.add_node("validation", validation_node)
    graph.add_node("state_update", state_update_node)

    graph.set_entry_point("task_analysis")

    graph.add_edge("task_analysis", "retriever")
    graph.add_edge("retriever", "response_generator")
    graph.add_edge("response_generator", "validation")
    graph.add_edge("validation", "state_update")
    graph.add_edge("state_update", END)

    return graph


qa_workflow = build_qa_graph().compile()
