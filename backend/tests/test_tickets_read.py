"""Tests for GET /tickets and GET /tickets/{id}."""

from datetime import datetime, timezone
from unittest.mock import AsyncMock, MagicMock
from uuid import uuid4

import pytest
from fastapi import FastAPI
from httpx import ASGITransport, AsyncClient

from app.database import get_db
from app.models.ticket import Ticket, TicketStatus
from app.routers import tickets as tickets_router


@pytest.fixture
def app_with_overrides():
    app = FastAPI()
    app.include_router(tickets_router.router, prefix="/tickets")

    async def override_get_db():
        session = AsyncMock()
        result = MagicMock()
        result.scalars.return_value.all.return_value = []
        session.execute = AsyncMock(side_effect=[result, _count_result(0)])
        yield session

    app.dependency_overrides[get_db] = override_get_db
    return app


def _count_result(n: int):
    r = MagicMock()
    r.scalar.return_value = n
    return r


@pytest.mark.asyncio
async def test_list_tickets_with_customer_id_filter_ok(app_with_overrides):
    """GET /tickets?customer_id=x uses same code path (mock returns empty)."""
    async def override_get_db():
        session = AsyncMock()
        list_result = MagicMock()
        list_result.scalars.return_value.all.return_value = []
        session.execute = AsyncMock(side_effect=[list_result, _count_result(0)])
        yield session

    app_with_overrides.dependency_overrides[get_db] = override_get_db

    transport = ASGITransport(app=app_with_overrides)
    async with AsyncClient(transport=transport, base_url="http://test") as client:
        res = await client.get("/tickets", params={"customer_id": "demo-customer"})
    assert res.status_code == 200
    data = res.json()
    assert data["tickets"] == []
    assert data["total"] == 0


@pytest.mark.asyncio
async def test_list_tickets_includes_triage_fields(app_with_overrides):
    tid = uuid4()
    now = datetime.now(timezone.utc)
    ticket = Ticket(
        id=tid,
        subject="Billing question",
        body="I need help with billing " * 2,
        customer_id="CUST-1",
        category="billing_issue",
        summary="Customer asks about a duplicate charge on last invoice.",
        extracted_fields={"urgency": "high"},
        routed_team="billing",
        priority="high",
        escalation_needed=False,
        run_id=uuid4(),
        status=TicketStatus.open,
        created_at=now,
        processed_at=now,
    )

    async def override_get_db():
        session = AsyncMock()
        list_result = MagicMock()
        list_result.scalars.return_value.all.return_value = [ticket]
        session.execute = AsyncMock(side_effect=[list_result, _count_result(1)])
        yield session

    app_with_overrides.dependency_overrides[get_db] = override_get_db

    transport = ASGITransport(app=app_with_overrides)
    async with AsyncClient(transport=transport, base_url="http://test") as client:
        res = await client.get("/tickets")
    assert res.status_code == 200
    data = res.json()
    assert data["total"] == 1
    row = data["tickets"][0]
    assert row["category"] == "billing_issue"
    assert row["urgency"] == "high"
    assert row["routed_team"] == "billing"
    assert row["escalation_needed"] is False
    assert "duplicate charge" in (row["summary_preview"] or "")


@pytest.mark.asyncio
async def test_list_tickets_empty(app_with_overrides):
    async def override_get_db():
        session = AsyncMock()
        list_result = MagicMock()
        list_result.scalars.return_value.all.return_value = []
        session.execute = AsyncMock(side_effect=[list_result, _count_result(0)])
        yield session

    app_with_overrides.dependency_overrides[get_db] = override_get_db

    transport = ASGITransport(app=app_with_overrides)
    async with AsyncClient(transport=transport, base_url="http://test") as client:
        res = await client.get("/tickets")
    assert res.status_code == 200
    data = res.json()
    assert data["tickets"] == []
    assert data["total"] == 0


@pytest.mark.asyncio
async def test_get_ticket_404(app_with_overrides):
    async def override_get_db():
        session = AsyncMock()
        result = MagicMock()
        result.scalar_one_or_none.return_value = None
        session.execute = AsyncMock(return_value=result)
        yield session

    app_with_overrides.dependency_overrides[get_db] = override_get_db
    tid = uuid4()

    transport = ASGITransport(app=app_with_overrides)
    async with AsyncClient(transport=transport, base_url="http://test") as client:
        res = await client.get(f"/tickets/{tid}")
    assert res.status_code == 404


@pytest.mark.asyncio
async def test_get_ticket_returns_detail(app_with_overrides):
    tid = uuid4()
    now = datetime.now(timezone.utc)
    ticket = Ticket(
        id=tid,
        subject="Help",
        body="I need help with billing " * 2,
        customer_id="CUST-1",
        category="billing_issue",
        category_confidence=0.9,
        summary="Short summary",
        extracted_fields={"urgency": "high"},
        routed_team="billing",
        priority="high",
        escalation_needed=False,
        run_id=uuid4(),
        status=TicketStatus.open,
        created_at=now,
        processed_at=now,
    )

    async def override_get_db():
        session = AsyncMock()
        result = MagicMock()
        result.scalar_one_or_none.return_value = ticket
        session.execute = AsyncMock(return_value=result)
        yield session

    app_with_overrides.dependency_overrides[get_db] = override_get_db

    transport = ASGITransport(app=app_with_overrides)
    async with AsyncClient(transport=transport, base_url="http://test") as client:
        res = await client.get(f"/tickets/{tid}")
    assert res.status_code == 200
    body = res.json()
    assert body["customer_id"] == "CUST-1"
    assert body["priority"] == "high"
    assert body["body"].startswith("I need help")


@pytest.mark.asyncio
async def test_patch_close_ticket(app_with_overrides):
    """PATCH /tickets/{id} with status=closed only when ticket is open."""
    tid = uuid4()
    now = datetime.now(timezone.utc)
    ticket = Ticket(
        id=tid,
        subject="Help",
        body="I need help with billing " * 2,
        customer_id="CUST-1",
        status=TicketStatus.open,
        created_at=now,
        processed_at=now,
    )

    async def override_get_db():
        session = AsyncMock()
        result = MagicMock()
        result.scalar_one_or_none.return_value = ticket
        session.execute = AsyncMock(return_value=result)
        session.commit = AsyncMock()
        session.refresh = AsyncMock()
        yield session

    app_with_overrides.dependency_overrides[get_db] = override_get_db

    transport = ASGITransport(app=app_with_overrides)
    async with AsyncClient(transport=transport, base_url="http://test") as client:
        res = await client.patch(
            f"/tickets/{tid}",
            json={"status": "closed", "resolution_notes": "Shipped a fix."},
        )
    assert res.status_code == 200
    data = res.json()
    assert data["status"] == "closed"
    assert data["resolution_notes"] == "Shipped a fix."
    assert ticket.status == TicketStatus.closed
    assert ticket.closed_at is not None
