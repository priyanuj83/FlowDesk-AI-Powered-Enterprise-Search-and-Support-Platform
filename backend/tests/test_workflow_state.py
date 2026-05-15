"""Tests for the WorkflowState TypedDict."""

from app.workflows.state import WorkflowState


def test_workflow_state_accepts_ticket_fields():
    state: WorkflowState = {
        "run_id": "abc-123",
        "request_type": "ticket",
        "ticket_text": "Help me",
        "subject": "Issue",
        "customer_id": "cust-1",
    }
    assert state["request_type"] == "ticket"
    assert state["run_id"] == "abc-123"


def test_workflow_state_accepts_qa_fields():
    state: WorkflowState = {
        "run_id": "abc-456",
        "request_type": "qa",
        "question": "How do I reset?",
        "doc_type_filter": "troubleshooting",
    }
    assert state["request_type"] == "qa"
    assert state["question"] == "How do I reset?"


def test_workflow_state_total_false_allows_partial():
    state: WorkflowState = {"run_id": "minimal"}
    assert "classification" not in state
    assert "handoff_required" not in state
