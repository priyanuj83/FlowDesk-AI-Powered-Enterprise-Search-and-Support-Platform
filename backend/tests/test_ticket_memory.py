"""Tests for ticket vector memory (embed, upsert, search)."""

from unittest.mock import patch, MagicMock


@patch("app.services.ticket_memory._get_qdrant")
@patch("app.services.ticket_memory.embed_texts")
def test_index_resolved_ticket(mock_embed, mock_qdrant_factory):
    mock_embed.return_value = [[0.1] * 384]
    mock_client = MagicMock()
    mock_qdrant_factory.return_value = mock_client

    from app.services.ticket_memory import index_resolved_ticket

    index_resolved_ticket(
        ticket_id="t-001",
        subject="Duplicate charge",
        category="billing_issue",
        summary="Customer charged twice",
        resolution_notes="Refund processed",
        routed_team="billing",
        priority="high",
    )

    mock_embed.assert_called_once()
    mock_client.upsert.assert_called_once()
    args = mock_client.upsert.call_args
    points = args.kwargs.get("points") or args[1].get("points") or []
    assert len(points) == 1
    assert points[0].payload["ticket_id"] == "t-001"


@patch("app.services.ticket_memory._get_qdrant")
@patch("app.services.ticket_memory.embed_texts")
def test_search_similar_tickets_returns_matches(mock_embed, mock_qdrant_factory):
    mock_embed.return_value = [[0.1] * 384]

    hit = MagicMock()
    hit.score = 0.85
    hit.payload = {
        "ticket_id": "t-002",
        "category": "billing_issue",
        "summary": "Overcharged",
        "resolution_notes": "Refund done",
        "routed_team": "billing",
        "priority": "high",
    }

    mock_client = MagicMock()
    mock_client.search.return_value = [hit]
    mock_qdrant_factory.return_value = mock_client

    from app.services.ticket_memory import search_similar_tickets

    results = search_similar_tickets("billing duplicate charge", limit=3)

    assert len(results) == 1
    assert results[0]["ticket_id"] == "t-002"
    assert results[0]["score"] == 0.85


@patch("app.services.ticket_memory._get_qdrant")
@patch("app.services.ticket_memory.embed_texts")
def test_search_similar_tickets_filters_low_score(mock_embed, mock_qdrant_factory):
    mock_embed.return_value = [[0.1] * 384]

    hit = MagicMock()
    hit.score = 0.15
    hit.payload = {"ticket_id": "t-003", "category": "billing_issue"}

    mock_client = MagicMock()
    mock_client.search.return_value = [hit]
    mock_qdrant_factory.return_value = mock_client

    from app.services.ticket_memory import search_similar_tickets

    results = search_similar_tickets("random query")
    assert len(results) == 0


def test_search_empty_query_returns_empty():
    from app.services.ticket_memory import search_similar_tickets
    results = search_similar_tickets("   ")
    assert results == []


@patch("app.services.ticket_memory._get_qdrant")
@patch("app.services.ticket_memory.embed_texts")
def test_index_skips_when_no_text(mock_embed, mock_qdrant_factory):
    mock_client = MagicMock()
    mock_qdrant_factory.return_value = mock_client

    from app.services.ticket_memory import index_resolved_ticket

    index_resolved_ticket(
        ticket_id="t-empty",
        subject=None,
        category=None,
        summary=None,
        resolution_notes=None,
        routed_team=None,
        priority=None,
    )

    mock_embed.assert_not_called()
    mock_client.upsert.assert_not_called()
