from fastapi import APIRouter, Depends
from sqlalchemy import text
from sqlalchemy.ext.asyncio import AsyncSession
from qdrant_client import QdrantClient
import redis.asyncio as aioredis
import boto3
from botocore.exceptions import ClientError

from app.config import settings
from app.database import get_db

router = APIRouter(tags=["health"])


@router.get("/health")
async def health_check(db: AsyncSession = Depends(get_db)):
    status = {"status": "ok", "services": {}}

    # PostgreSQL
    try:
        await db.execute(text("SELECT 1"))
        status["services"]["postgres"] = "healthy"
    except Exception as e:
        status["services"]["postgres"] = f"unhealthy: {e}"
        status["status"] = "degraded"

    # Qdrant
    try:
        client = QdrantClient(host=settings.qdrant_host, port=settings.qdrant_port, timeout=5)
        client.get_collections()
        client.close()
        status["services"]["qdrant"] = "healthy"
    except Exception as e:
        status["services"]["qdrant"] = f"unhealthy: {e}"
        status["status"] = "degraded"

    # MinIO
    try:
        s3 = boto3.client(
            "s3",
            endpoint_url=settings.minio_endpoint,
            aws_access_key_id=settings.minio_access_key,
            aws_secret_access_key=settings.minio_secret_key,
        )
        s3.head_bucket(Bucket=settings.minio_bucket)
        status["services"]["minio"] = "healthy"
    except ClientError:
        status["services"]["minio"] = "unhealthy: bucket not found"
        status["status"] = "degraded"
    except Exception as e:
        status["services"]["minio"] = f"unhealthy: {e}"
        status["status"] = "degraded"

    # Redis
    try:
        r = aioredis.from_url(settings.redis_url, socket_connect_timeout=5)
        await r.ping()
        await r.aclose()
        status["services"]["redis"] = "healthy"
    except Exception as e:
        status["services"]["redis"] = f"unhealthy: {e}"
        status["status"] = "degraded"

    return status
