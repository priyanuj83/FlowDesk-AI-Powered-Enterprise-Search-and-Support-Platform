"""Tests for bounded tools and confidence gating."""

from unittest.mock import patch, MagicMock

from app.workflows.tools import execute_tool, get_tool


def test_get_ticket_tool_registered():
    tool = get_tool("get_ticket")
    assert tool is not None
    assert tool.is_mutable is False


def test_search_similar_tickets_tool_registered():
    tool = get_tool("search_similar_tickets")
    assert tool is not None
    assert tool.is_mutable is False


def test_get_policy_snippet_tool_registered():
    tool = get_tool("get_policy_snippet")
    assert tool is not None
    assert tool.is_mutable is False


def test_update_ticket_status_tool_is_mutable():
    tool = get_tool("update_ticket_status")
    assert tool is not None
    assert tool.is_mutable is True
    assert tool.confidence_threshold > 0


def test_escalate_ticket_tool_is_mutable():
    tool = get_tool("escalate_ticket")
    assert tool is not None
    assert tool.is_mutable is True
    assert tool.requires_approval is True


def test_unknown_tool_returns_error():
    result = execute_tool("nonexistent_tool", {}, confidence=1.0)
    assert result["was_gated"] is True
    assert "Unknown tool" in result["error"]


@patch("app.workflows.tools.settings")
def test_mutable_tool_blocked_when_feature_disabled(mock_settings):
    mock_settings.enable_mutable_tools = False
    mock_settings.tool_confidence_threshold = 0.8

    result = execute_tool(
        "update_ticket_status",
        {"ticket_id": "abc", "status": "open"},
        confidence=0.95,
    )
    assert result["was_gated"] is True
    assert "disabled" in result.get("gate_reason", "")


@patch("app.workflows.tools.settings")
def test_mutable_tool_gated_below_confidence(mock_settings):
    mock_settings.enable_mutable_tools = True
    mock_settings.tool_confidence_threshold = 0.8

    result = execute_tool(
        "update_ticket_status",
        {"ticket_id": "abc", "status": "open"},
        confidence=0.5,
    )
    assert result["was_gated"] is True
    assert "confidence" in result.get("gate_reason", "")


@patch("app.workflows.tools.settings")
def test_mutable_tool_handoff_for_high_risk(mock_settings):
    mock_settings.enable_mutable_tools = True
    mock_settings.tool_confidence_threshold = 0.8

    state = {
        "classification": {"category": "incident_outage"},
        "extraction": {"urgency": "critical"},
    }
    result = execute_tool(
        "escalate_ticket",
        {"ticket_id": "abc", "reason": "outage"},
        confidence=0.95,
        state=state,
    )
    assert result["was_gated"] is True
    assert result.get("handoff_required") is True
    assert "high_risk" in result.get("gate_reason", "")


@patch("app.workflows.tools._search_similar_tickets_fn")
def test_readonly_tool_executes_without_gating(mock_search):
    mock_search.return_value = {"results": [], "count": 0}

    tool = get_tool("search_similar_tickets")
    original_fn = tool.fn
    tool.fn = mock_search

    result = execute_tool(
        "search_similar_tickets",
        {"query": "billing problem"},
        confidence=0.1,
    )
    assert result["was_gated"] is False

    tool.fn = original_fn
