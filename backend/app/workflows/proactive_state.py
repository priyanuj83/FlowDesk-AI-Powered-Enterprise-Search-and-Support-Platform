"""State for proactive LangGraph; mirrors workflow snapshot JSON."""

from __future__ import annotations

from typing import TypedDict


class ProactiveState(TypedDict, total=False):
    run_id: str
    request_type: str
    stages: list[str]
    finding_ids: list[str]
    handoff_required: bool
    handoff_reason: str | None
