import pytest

from app.config import Settings
from app.services.operational_policy import evaluate_policy
from app.services.operational_fingerprint import compute_signal_fingerprint


def test_fingerprint_stable():
    fp1 = compute_signal_fingerprint("ticket_volume_anomaly", {"category": "x", "window_hours": 1})
    fp2 = compute_signal_fingerprint("ticket_volume_anomaly", {"window_hours": 1, "category": "x"})
    assert fp1 == fp2


def test_recommend_only_mode(monkeypatch: pytest.MonkeyPatch):
    monkeypatch.setenv("PROACTIVE_POLICY_MODE", "recommend_only")
    s = Settings()
    r = evaluate_policy(
        event_type="ticket_volume_anomaly",
        risk_score=0.99,
        confidence=0.99,
        settings=s,
    )
    assert r.decision == "recommend_only"


def test_auto_create_allowed(monkeypatch: pytest.MonkeyPatch):
    monkeypatch.setenv("PROACTIVE_POLICY_MODE", "auto_create")
    monkeypatch.setenv("PROACTIVE_AUTO_CREATE_MIN_RISK", "0.5")
    monkeypatch.setenv("PROACTIVE_AUTO_CREATE_MIN_CONFIDENCE", "0.5")
    s = Settings()
    r = evaluate_policy(
        event_type="ticket_volume_anomaly",
        risk_score=0.9,
        confidence=0.8,
        settings=s,
    )
    assert r.decision == "auto_create"


def test_event_type_allowlist_blocks(monkeypatch: pytest.MonkeyPatch):
    monkeypatch.setenv("PROACTIVE_POLICY_MODE", "auto_create")
    monkeypatch.setenv("PROACTIVE_AUTO_CREATE_MIN_RISK", "0.1")
    monkeypatch.setenv("PROACTIVE_AUTO_CREATE_MIN_CONFIDENCE", "0.1")
    monkeypatch.setenv("PROACTIVE_AUTO_CREATE_EVENT_TYPES", "other_event")
    s = Settings()
    r = evaluate_policy(
        event_type="ticket_volume_anomaly",
        risk_score=0.99,
        confidence=0.99,
        settings=s,
    )
    assert r.decision == "recommend_only"


def test_rule_based_risk_ticket_volume():
    from app.services.operational_risk import rule_based_risk

    r = rule_based_risk(
        "ticket_volume_anomaly",
        {"spike_factor": 2.0, "total_tickets": 5},
        signal_count=1,
    )
    assert 0.0 < r <= 1.0
