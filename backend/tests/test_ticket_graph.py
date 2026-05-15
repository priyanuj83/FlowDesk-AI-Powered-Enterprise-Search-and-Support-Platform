"""Tests for the ticket workflow LangGraph."""

from unittest.mock import patch, MagicMock

from app.workflows.ticket_graph import ticket_workflow


def _mock_classify(ticket_text, subject, pipeline_logger, step_number):
    return {
        "category": "billing_issue",
        "confidence": 0.95,
        "reasoning": "Billing related",
        "model": "test",
        "tokens_used": {"input": 10, "output": 5},
    }


def _mock_summarize(ticket_text, subject, category, pipeline_logger, step_number):
    return {
        "summary": "Duplicate charge reported.",
        "key_points": ["duplicate"],
        "customer_sentiment": "frustrated",
        "action_required": True,
        "model": "test",
        "tokens_used": {"input": 10, "output": 5},
    }


def _mock_extract(ticket_text, subject, category, summary, pipeline_logger, step_number):
    return {
        "issue_type": "duplicate_charge",
        "urgency": "high",
        "affected_feature": "billing",
        "customer_impact": "Overcharged",
        "requested_action": "Refund",
        "deadlines": None,
        "risk_indicators": ["revenue_impact"],
        "model": "test",
        "tokens_used": {"input": 10, "output": 5},
    }


def _mock_route(ticket_text, category, urgency, extracted_fields, pipeline_logger, step_number):
    return {
        "team": "billing",
        "priority": "high",
        "escalation_needed": False,
        "routing_reasoning": "Billing issue",
        "model": "test",
        "tokens_used": {"input": 10, "output": 5},
    }


@patch("app.workflows.nodes.PipelineLogger")
@patch("app.workflows.nodes.route_ticket", side_effect=_mock_route)
@patch("app.workflows.nodes.extract_ticket_fields", side_effect=_mock_extract)
@patch("app.workflows.nodes.summarize_ticket", side_effect=_mock_summarize)
@patch("app.workflows.nodes.classify_ticket", side_effect=_mock_classify)
def test_ticket_graph_runs_end_to_end(
    mock_cls, mock_sum, mock_ext, mock_route, mock_pl_class
):
    mock_pl = MagicMock()
    mock_pl.run_id = "test-run"
    mock_pl.log_step = MagicMock()
    mock_pl.log_graph_start = MagicMock()
    mock_pl.log_graph_end = MagicMock(return_value="ok")
    mock_pl_class.return_value = mock_pl

    initial = {
        "run_id": "test-run",
        "request_type": "ticket",
        "ticket_text": "I was charged twice for the Business plan.",
        "subject": "Duplicate charge",
    }

    result = ticket_workflow.invoke(initial)

    assert result["classification"]["category"] == "billing_issue"
    assert result["summarization"]["summary"] == "Duplicate charge reported."
    assert result["extraction"]["urgency"] == "high"
    assert result["routing"]["team"] == "billing"
    assert result["tokens_used"]["input"] > 0


@patch("app.workflows.nodes.PipelineLogger")
@patch("app.workflows.nodes.route_ticket", side_effect=_mock_route)
@patch("app.workflows.nodes.extract_ticket_fields", side_effect=_mock_extract)
@patch("app.workflows.nodes.summarize_ticket", side_effect=_mock_summarize)
@patch("app.workflows.nodes.classify_ticket", side_effect=_mock_classify)
def test_ticket_graph_sets_handoff_for_high_risk(
    mock_cls, mock_sum, mock_ext, mock_route, mock_pl_class
):
    """billing_issue + critical urgency should trigger handoff."""
    def extract_critical(ticket_text, subject, category, summary, pipeline_logger, step_number):
        return {
            "issue_type": "duplicate_charge",
            "urgency": "critical",
            "affected_feature": "billing",
            "customer_impact": "Major overcharge",
            "requested_action": "Immediate refund",
            "deadlines": "Today",
            "risk_indicators": ["revenue_impact", "data_loss"],
            "model": "test",
            "tokens_used": {"input": 10, "output": 5},
        }

    mock_ext.side_effect = extract_critical

    mock_pl = MagicMock()
    mock_pl.run_id = "test-run-handoff"
    mock_pl.log_step = MagicMock()
    mock_pl.log_graph_start = MagicMock()
    mock_pl.log_graph_end = MagicMock(return_value="ok")
    mock_pl_class.return_value = mock_pl

    initial = {
        "run_id": "test-run-handoff",
        "request_type": "ticket",
        "ticket_text": "Critical billing failure",
        "subject": "URGENT",
    }

    result = ticket_workflow.invoke(initial)
    assert result.get("handoff_required") is True
