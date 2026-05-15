"""Tests for customer-safe retrieval (portal Help Center excludes playbooks)."""

from unittest.mock import MagicMock, patch

from qdrant_client.models import Filter

from app.models.document import DocType


@patch("app.services.retrieval.QdrantClient")
@patch("app.services.retrieval.embed_texts")
def test_retrieve_chunks_customer_safe_adds_must_not_playbook(
    mock_embed,
    mock_qdrant_cls,
):
    mock_embed.return_value = [[0.01] * 128]
    instance = MagicMock()
    instance.search = MagicMock(return_value=[])
    mock_qdrant_cls.return_value = instance

    from app.services.retrieval import retrieve_chunks

    retrieve_chunks("billing question", customer_safe=True)

    instance.search.assert_called_once()
    kwargs = instance.search.call_args.kwargs
    qf = kwargs.get("query_filter")
    assert isinstance(qf, Filter)
    assert qf.must_not is not None and len(qf.must_not) >= 1
    # Excludes internal playbooks from customer portal search
    assert any(
        DocType.support_playbook.value in str(cond) for cond in (qf.must_not or [])
    )


@patch("app.services.retrieval.QdrantClient")
@patch("app.services.retrieval.embed_texts")
def test_retrieve_chunks_workspace_no_extra_filter_when_not_customer_safe(
    mock_embed,
    mock_qdrant_cls,
):
    mock_embed.return_value = [[0.01] * 128]
    instance = MagicMock()
    instance.search = MagicMock(return_value=[])
    mock_qdrant_cls.return_value = instance

    from app.services.retrieval import retrieve_chunks

    retrieve_chunks("internal runbook", customer_safe=False)

    qf = instance.search.call_args.kwargs.get("query_filter")
    assert qf is None


@patch("app.services.retrieval.QdrantClient")
@patch("app.services.retrieval.embed_texts")
def test_retrieve_chunks_combines_doc_type_and_customer_safe(
    mock_embed,
    mock_qdrant_cls,
):
    mock_embed.return_value = [[0.01] * 128]
    instance = MagicMock()
    instance.search = MagicMock(return_value=[])
    mock_qdrant_cls.return_value = instance

    from app.services.retrieval import retrieve_chunks

    retrieve_chunks(
        "q",
        doc_type_filter="troubleshooting",
        customer_safe=True,
    )

    qf = instance.search.call_args.kwargs.get("query_filter")
    assert qf is not None
    assert qf.must is not None
    assert qf.must_not is not None
