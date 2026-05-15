"""GET /operations/findings (mocked DB)."""

from unittest.mock import AsyncMock, MagicMock
from uuid import uuid4

import pytest
from fastapi import FastAPI
from httpx import ASGITransport, AsyncClient

from app.database import get_db
from app.routers import operations as operations_router


@pytest.fixture
def app_ops():
    app = FastAPI()
    app.include_router(operations_router.router, prefix="/operations")

    async def override_get_db():
        session = AsyncMock()
        yield session

    app.dependency_overrides[get_db] = override_get_db
    return app


@pytest.mark.asyncio
async def test_list_findings_empty(app_ops):
    async def override_get_db():
        session = AsyncMock()
        c1 = MagicMock()
        c1.scalar.return_value = 0
        c2 = MagicMock()
        c2.scalars.return_value.all.return_value = []
        session.execute = AsyncMock(side_effect=[c1, c2])
        yield session

    app_ops.dependency_overrides[get_db] = override_get_db
    transport = ASGITransport(app=app_ops)
    async with AsyncClient(transport=transport, base_url="http://test") as client:
        res = await client.get("/operations/findings")
    assert res.status_code == 200
    data = res.json()
    assert data["findings"] == []
    assert data["total"] == 0


@pytest.mark.asyncio
async def test_get_finding_404(app_ops):
    async def override_get_db():
        session = AsyncMock()
        m = MagicMock()
        m.scalar_one_or_none = MagicMock(return_value=None)
        session.execute = AsyncMock(return_value=m)
        yield session

    app_ops.dependency_overrides[get_db] = override_get_db
    tid = str(uuid4())
    transport = ASGITransport(app=app_ops)
    async with AsyncClient(transport=transport, base_url="http://test") as client:
        res = await client.get(f"/operations/findings/{tid}")
    assert res.status_code == 404
