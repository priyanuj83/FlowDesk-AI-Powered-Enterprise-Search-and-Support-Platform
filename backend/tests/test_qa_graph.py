"""Tests for the QA workflow LangGraph."""

from unittest.mock import patch, MagicMock

from app.workflows.qa_graph import qa_workflow


def _mock_retrieve(query, doc_type_filter=None, top_k=6, customer_safe=False):
    return [
        {
            "text": "FlowDesk supports Slack integration via OAuth.",
            "document": "slack_integration_issues.md",
            "section": "Setup",
            "parent_heading": "Integrations",
            "doc_type": "troubleshooting",
            "score": 0.88,
        }
    ]


def _mock_generate(question, retrieved_chunks):
    return {
        "answer": "FlowDesk supports Slack integration via OAuth. [Source: slack_integration_issues.md > Setup]",
        "citations": [
            {
                "document": "slack_integration_issues.md",
                "section": "Setup",
                "chunk_text": "FlowDesk supports Slack integration via OAuth.",
            }
        ],
        "model": "test",
        "tokens_used": {"input": 80, "output": 40},
    }


@patch("app.workflows.nodes.PipelineLogger")
@patch("app.workflows.nodes.generate_grounded_answer", side_effect=_mock_generate)
@patch("app.workflows.nodes.retrieve_chunks", side_effect=_mock_retrieve)
def test_qa_graph_produces_cited_answer(mock_ret, mock_gen, mock_pl_class):
    mock_pl = MagicMock()
    mock_pl.run_id = "qa-test-run"
    mock_pl.log_step = MagicMock()
    mock_pl.log_graph_start = MagicMock()
    mock_pl.log_graph_end = MagicMock(return_value="ok")
    mock_pl_class.return_value = mock_pl

    initial = {
        "run_id": "qa-test-run",
        "request_type": "qa",
        "question": "How do I set up Slack integration?",
    }

    result = qa_workflow.invoke(initial)

    assert result["response"]["answer"]
    assert len(result["response"]["citations"]) > 0
    assert result["retrieved_evidence"]
    assert result.get("handoff_required") is False


@patch("app.workflows.nodes.PipelineLogger")
@patch("app.workflows.nodes.generate_grounded_answer")
@patch("app.workflows.nodes.retrieve_chunks", return_value=[])
def test_qa_graph_flags_handoff_when_no_citations(mock_ret, mock_gen, mock_pl_class):
    mock_gen.return_value = {
        "answer": "FlowDesk has many features.",
        "citations": [],
        "model": "test",
        "tokens_used": {"input": 20, "output": 10},
    }

    mock_pl = MagicMock()
    mock_pl.run_id = "qa-no-cite"
    mock_pl.log_step = MagicMock()
    mock_pl.log_graph_start = MagicMock()
    mock_pl.log_graph_end = MagicMock(return_value="ok")
    mock_pl_class.return_value = mock_pl

    initial = {
        "run_id": "qa-no-cite",
        "request_type": "qa",
        "question": "What is the meaning of life?",
    }

    result = qa_workflow.invoke(initial)
    assert result.get("handoff_required") is True
    assert "citation" in (result.get("handoff_reason") or "").lower()
