"""Pure rule-based risk score for operational signals (testable without DB)."""

from __future__ import annotations

from typing import Any


def rule_based_risk(
    event_type: str,
    payload: dict[str, Any] | None,
    signal_count: int,
) -> float:
    p = payload or {}
    if event_type == "ticket_volume_anomaly":
        spike = float(p.get("spike_factor") or 1.0)
        total = int(p.get("total_tickets") or 0)
        r = 0.2 + 0.15 * max(0.0, spike - 1.0) + min(0.45, 0.035 * total)
        return min(1.0, r)
    if event_type == "api_rate_limit_spike":
        n = int(
            p.get("affected_customers")
            or p.get("error_count")
            or p.get("request_count")
            or 1
        )
        r = 0.35 + 0.04 * n
        return min(1.0, r)
    if event_type in ("integration_failure_cluster", "sync_failure_cluster"):
        n = int(p.get("failure_count") or signal_count)
        r = 0.4 + 0.05 * n
        return min(1.0, r)
    r = 0.4 + 0.03 * signal_count
    return min(1.0, r)
