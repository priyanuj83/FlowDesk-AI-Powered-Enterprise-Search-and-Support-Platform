"""Minimal LangGraph for proactive detection audit (extend with more nodes later)."""

from __future__ import annotations

from langgraph.graph import END, StateGraph

from app.workflows.proactive_state import ProactiveState


def _audit_node(state: ProactiveState) -> ProactiveState:
    out = dict(state)
    s = out.get("stages") or []
    if "audit" not in s:
        s = [*s, "audit"]
    out["stages"] = s
    return out  # type: ignore[return-value]


def build_proactive_graph() -> StateGraph:
    graph = StateGraph(ProactiveState)
    graph.add_node("audit", _audit_node)
    graph.set_entry_point("audit")
    graph.add_edge("audit", END)
    return graph


proactive_workflow = build_proactive_graph().compile()
