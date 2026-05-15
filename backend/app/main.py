from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from qdrant_client import QdrantClient
from qdrant_client.models import Distance, VectorParams

from app.config import settings
from app.database import async_session, engine
from app.db_migrations import run_alembic_upgrade
from app.routers import (
    automations,
    health,
    documents,
    jobs,
    operations,
    portal_assistant,
    qa,
    tickets,
)
from app.services.automation import ensure_default_rule


@asynccontextmanager
async def lifespan(app: FastAPI):
    # Schema is owned by Alembic (avoids conflicting with create_all)
    run_alembic_upgrade()

    # Ensure Qdrant collections exist
    qdrant = QdrantClient(host=settings.qdrant_host, port=settings.qdrant_port)
    collections = [c.name for c in qdrant.get_collections().collections]
    vector_cfg = VectorParams(
        size=settings.embedding_dimension,
        distance=Distance.COSINE,
    )
    for col_name in (settings.qdrant_collection, settings.qdrant_ticket_collection):
        if col_name not in collections:
            qdrant.create_collection(
                collection_name=col_name,
                vectors_config=vector_cfg,
            )
    qdrant.close()

    async with async_session() as session:
        await ensure_default_rule(session)
        await session.commit()

    yield

    await engine.dispose()


app = FastAPI(
    title="Enterprise Knowledge & Support Copilot",
    description="RAG-powered support copilot for FlowDesk",
    version="0.1.0",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(health.router)
app.include_router(documents.router, prefix="/documents")
app.include_router(qa.router, prefix="/qa")
app.include_router(jobs.router, prefix="/jobs")
app.include_router(tickets.router, prefix="/tickets")
app.include_router(operations.router, prefix="/operations")
app.include_router(automations.router, prefix="/automations")
app.include_router(portal_assistant.router, prefix="/portal/assistant")
