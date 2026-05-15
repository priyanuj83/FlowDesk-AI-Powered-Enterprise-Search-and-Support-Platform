"""Policy evaluation for proactive findings (v1: settings-driven rules)."""

from __future__ import annotations

from dataclasses import dataclass

from app.config import Settings


@dataclass(frozen=True)
class PolicyResult:
    decision: str  # recommend_only, auto_create, require_approval
    reason: str


def _allowed_event_types(settings: Settings) -> set[str]:
    raw = (settings.proactive_auto_create_event_types or "").strip()
    if not raw:
        return set()  # empty means all types allowed in auto path (see evaluate_policy)
    return {x.strip() for x in raw.split(",") if x.strip()}


def evaluate_policy(
    *,
    event_type: str,
    risk_score: float,
    confidence: float,
    settings: Settings,
) -> PolicyResult:
    """Return policy decision for a finding candidate (pure function)."""
    if settings.proactive_policy_mode in (
        "recommend_only",
        "off",
        "disabled",
    ) or not settings.proactive_policy_mode:
        return PolicyResult(
            decision="recommend_only",
            reason="proactive_policy_mode is recommend_only or off",
        )

    if settings.proactive_policy_mode not in ("auto_create", "mixed"):
        return PolicyResult(
            decision="recommend_only",
            reason=f"unknown proactive_policy_mode: {settings.proactive_policy_mode}",
        )

    if risk_score < settings.proactive_auto_create_min_risk:
        return PolicyResult(
            decision="recommend_only",
            reason=f"risk {risk_score:.2f} < min {settings.proactive_auto_create_min_risk}",
        )
    if confidence < settings.proactive_auto_create_min_confidence:
        return PolicyResult(
            decision="require_approval",
            reason=f"confidence {confidence:.2f} < min {settings.proactive_auto_create_min_confidence}",
        )

    allow = _allowed_event_types(settings)
    if allow and event_type not in allow:
        return PolicyResult(
            decision="recommend_only",
            reason=f"event_type {event_type} not in allowlist",
        )

    return PolicyResult(
        decision="auto_create",
        reason="meets auto-create thresholds and policy mode",
    )
