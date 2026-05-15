from datetime import datetime, timezone
from uuid import uuid4

import pytest

from app.models.automation import (
    AutomationApproval,
    AutomationApprovalStatus,
    AutomationRule,
    AutomationRun,
    AutomationRunStatus,
    AutomationRunStep,
)
from app.models.operational import OperationalFinding
from app.models.ticket import Ticket
from app.services import automation as automation_service
from app.services.automation import (
    DEFAULT_ACTIONS,
    DEFAULT_CONDITIONS,
    evaluate_rule_for_finding,
    planned_actions_for_finding,
    trigger_finding_automation,
)


class _Result:
    def __init__(self, value=None):
        self.value = value

    def scalar_one_or_none(self):
        return self.value

    def scalar_one(self):
        return self.value


class _FakeSession:
    def __init__(self, execute_values=None):
        self.execute_values = list(execute_values or [])
        self.added = []

    def add(self, value):
        self.added.append(value)

    async def execute(self, *_args, **_kwargs):
        value = self.execute_values.pop(0) if self.execute_values else None
        return _Result(value)

    async def flush(self):
        return None

    async def refresh(self, _value):
        return None


def _rule(enabled=True):
    return AutomationRule(
        id=uuid4(),
        tenant_id="demo",
        name="Default",
        enabled=enabled,
        trigger_type="operational_finding.opened",
        conditions=dict(DEFAULT_CONDITIONS),
        actions=list(DEFAULT_ACTIONS),
        created_at=datetime.now(timezone.utc),
    )


def _finding(risk=0.8, confidence=0.8, event_type="ticket_volume_anomaly"):
    return OperationalFinding(
        id=uuid4(),
        fingerprint=str(uuid4()),
        tenant_id="demo",
        event_type=event_type,
        status="open",
        risk_score=risk,
        confidence=confidence,
        summary="Spike detected",
        recommended_team="support",
        recommended_priority="high",
        evidence={},
        policy_decision="recommend_only",
    )


def test_rule_matching_respects_thresholds_and_event_type():
    rule = _rule()
    assert evaluate_rule_for_finding(rule, _finding())[0] is True

    matched, reason = evaluate_rule_for_finding(rule, _finding(risk=0.2))
    assert matched is False
    assert "Risk score" in reason

    matched, reason = evaluate_rule_for_finding(rule, _finding(event_type="other"))
    assert matched is False
    assert "Event type" in reason


def test_high_risk_auto_plans_approval_but_manual_does_not():
    rule = _rule()
    finding = _finding(risk=0.95)

    auto_actions = planned_actions_for_finding(rule, finding, manual=False)
    manual_actions = planned_actions_for_finding(rule, finding, manual=True)

    assert any(a.get("type") == "request_approval" for a in auto_actions)
    assert not any(a.get("type") == "request_approval" for a in manual_actions)


@pytest.mark.asyncio
async def test_matching_finding_creates_ticket_and_run(monkeypatch):
    rule = _rule()
    finding = _finding(risk=0.8)
    session = _FakeSession(execute_values=[rule])

    async def fake_create_ticket(db, fin, is_auto):
        ticket = Ticket(
            id=uuid4(),
            subject="Auto",
            body="Body",
            run_id=uuid4(),
            status="open",
        )
        fin.linked_ticket_id = ticket.id
        fin.status = "auto_executed" if is_auto else "converted_to_ticket"
        return ticket

    monkeypatch.setattr(
        automation_service,
        "create_ticket_for_finding",
        fake_create_ticket,
    )

    run = await trigger_finding_automation(session, finding)

    assert run.status == AutomationRunStatus.succeeded.value
    assert finding.linked_ticket_id is not None
    assert any(isinstance(x, AutomationRunStep) for x in session.added)


@pytest.mark.asyncio
async def test_low_risk_finding_creates_skipped_run(monkeypatch):
    rule = _rule()
    finding = _finding(risk=0.2)
    session = _FakeSession(execute_values=[rule])

    async def fail_create_ticket(*_args, **_kwargs):
        raise AssertionError("should not create ticket")

    monkeypatch.setattr(
        automation_service,
        "create_ticket_for_finding",
        fail_create_ticket,
    )

    run = await trigger_finding_automation(session, finding)

    assert run.status == AutomationRunStatus.skipped.value
    assert finding.linked_ticket_id is None


@pytest.mark.asyncio
async def test_high_risk_finding_waits_for_approval():
    rule = _rule()
    finding = _finding(risk=0.95)
    session = _FakeSession(execute_values=[rule])

    run = await trigger_finding_automation(session, finding)

    assert run.status == AutomationRunStatus.waiting_approval.value
    assert finding.linked_ticket_id is None
    assert any(isinstance(x, AutomationApproval) for x in session.added)
    approval = next(x for x in session.added if isinstance(x, AutomationApproval))
    assert approval.status == AutomationApprovalStatus.pending.value
