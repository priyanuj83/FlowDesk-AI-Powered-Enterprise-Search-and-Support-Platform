"""Stable fingerprints for signal grouping and finding deduplication."""

from __future__ import annotations

import hashlib
import json
from typing import Any


def _canonical_scope(event_type: str, payload: dict[str, Any] | None) -> dict[str, Any]:
    p = payload or {}
    if event_type == "ticket_volume_anomaly":
        return {
            "t": event_type,
            "category": p.get("category") or "__all__",
            "window_key": f"{p.get('window_hours', 1)}h",
        }
    if event_type == "api_rate_limit_spike":
        return {
            "t": event_type,
            "customer_id": p.get("customer_id") or p.get("account_id") or "",
            "integration_id": p.get("integration_id") or "",
        }
    if event_type == "integration_failure_cluster":
        return {
            "t": event_type,
            "integration_id": p.get("integration_id") or "",
        }
    return {"t": event_type, "customer_id": p.get("customer_id") or ""}


def compute_signal_fingerprint(event_type: str, payload: dict[str, Any] | None) -> str:
    scope = _canonical_scope(event_type, payload)
    raw = json.dumps(scope, sort_keys=True, default=str)
    return hashlib.sha256(raw.encode()).hexdigest()[:32]
