import pytest

from app.services import portal_assistant
from app.services.portal_assistant import (
    PortalIntent,
    build_ticket_offer_body,
    classify_portal_intent,
    detect_rule_ticket_intent,
)


def test_how_to_workspace_is_not_rule_ticket_intent():
    assert detect_rule_ticket_intent("How do I create a workspace?") is None


def test_workspace_creation_failure_is_ticket_offer():
    intent = detect_rule_ticket_intent("I can't create a workspace, it errors")
    assert intent is not None
    assert intent.mode == "ticket_offer"
    assert intent.category == "technical_issue"


def test_slack_not_syncing_is_ticket_offer():
    intent = detect_rule_ticket_intent("Why is Slack not syncing?")
    assert intent is not None
    assert intent.mode == "ticket_offer"
    assert intent.category == "integration_api"


def test_how_to_connect_slack_is_not_rule_ticket_intent():
    assert detect_rule_ticket_intent("How do I connect Slack?") is None


def test_rule_detection_returns_before_llm(monkeypatch: pytest.MonkeyPatch):
    def fail_llm(*_args, **_kwargs):
        raise AssertionError("LLM should not be called for obvious issue intent")

    monkeypatch.setattr(portal_assistant.anthropic, "Anthropic", fail_llm)
    intent = classify_portal_intent("Slack is not syncing")

    assert intent.mode == "ticket_offer"
    assert intent.source == "rules"


def test_low_confidence_llm_ticket_offer_falls_back_to_answer(monkeypatch: pytest.MonkeyPatch):
    monkeypatch.setattr(portal_assistant.settings, "anthropic_api_key", "test-key")

    class _Content:
        text = (
            '{"mode":"ticket_offer","category":"integration_api",'
            '"confidence":0.4,"reason":"ambiguous","suggested_subject":"Slack"}'
        )

    class _Messages:
        def create(self, **_kwargs):
            return type("Resp", (), {"content": [_Content()]})()

    class _Client:
        messages = _Messages()

    monkeypatch.setattr(portal_assistant.anthropic, "Anthropic", lambda api_key: _Client())

    intent = classify_portal_intent("Can you tell me about Slack?")

    assert intent.mode == "answer"


def test_ticket_offer_body_includes_question_category_and_reason():
    intent = PortalIntent(
        mode="ticket_offer",
        category="integration_api",
        confidence=0.91,
        reason="Slack is failing for this customer.",
        suggested_subject="Slack is not syncing",
        source="rules",
    )

    body = build_ticket_offer_body(
        question="Slack is not syncing",
        intent=intent,
        customer_id="acme",
        conversation_context=["Customer asked from portal."],
    )

    assert "Slack is not syncing" in body
    assert "integration_api" in body
    assert "Slack is failing for this customer." in body
