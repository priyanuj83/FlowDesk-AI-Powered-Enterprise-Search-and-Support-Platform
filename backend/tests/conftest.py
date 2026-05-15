"""Shared fixtures for Phase 3 tests."""

import json
from pathlib import Path
from unittest.mock import MagicMock

import pytest

SAMPLE_TICKETS_DIR = Path(__file__).resolve().parents[2] / "data" / "sample_tickets"


@pytest.fixture
def billing_ticket():
    path = SAMPLE_TICKETS_DIR / "billing_duplicate_charge.json"
    return json.loads(path.read_text())


@pytest.fixture
def outage_ticket():
    path = SAMPLE_TICKETS_DIR / "service_outage_report.json"
    return json.loads(path.read_text())


@pytest.fixture
def mock_classify_result():
    return {
        "category": "billing_issue",
        "confidence": 0.95,
        "reasoning": "Duplicate charge mentioned",
        "model": "claude-haiku-4-5-20251001",
        "tokens_used": {"input": 100, "output": 30},
    }


@pytest.fixture
def mock_summarize_result():
    return {
        "summary": "Customer reports duplicate $29 charge for Business plan.",
        "key_points": ["duplicate charge", "refund needed", "second occurrence"],
        "customer_sentiment": "frustrated",
        "action_required": True,
        "model": "claude-haiku-4-5-20251001",
        "tokens_used": {"input": 150, "output": 50},
    }


@pytest.fixture
def mock_extract_result():
    return {
        "issue_type": "duplicate_charge",
        "urgency": "high",
        "affected_feature": "billing",
        "customer_impact": "Incorrect charge on credit card",
        "requested_action": "Process refund",
        "deadlines": "End of week",
        "risk_indicators": ["revenue_impact"],
        "model": "claude-haiku-4-5-20251001",
        "tokens_used": {"input": 200, "output": 60},
    }


@pytest.fixture
def mock_route_result():
    return {
        "team": "billing",
        "priority": "high",
        "escalation_needed": False,
        "routing_reasoning": "Billing issue, high urgency duplicate charge",
        "model": "claude-haiku-4-5-20251001",
        "tokens_used": {"input": 250, "output": 40},
    }


@pytest.fixture
def mock_pipeline_logger():
    pl = MagicMock()
    pl.run_id = "test-run-id"
    pl.log_step = MagicMock()
    pl.log_graph_start = MagicMock()
    pl.log_graph_end = MagicMock(return_value="summary")
    pl.write_summary = MagicMock(return_value="summary")
    return pl
