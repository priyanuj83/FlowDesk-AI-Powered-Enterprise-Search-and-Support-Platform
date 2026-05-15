from celery import Celery
from celery.schedules import crontab

from app.config import settings

celery_app = Celery(
    "copilot_worker",
    broker=settings.redis_url,
    backend=settings.redis_url,
    include=["app.workers.tasks", "app.workers.reclassify"],
)

celery_app.conf.update(
    task_serializer="json",
    accept_content=["json"],
    result_serializer="json",
    timezone="UTC",
    enable_utc=True,
    task_track_started=True,
    task_acks_late=True,
    worker_prefetch_multiplier=1,
    beat_schedule={
        "proactive-hourly-rollup": {
            "task": "proactive_scheduled_rollup",
            "schedule": crontab(minute=0),
        },
    },
)

celery_app.autodiscover_tasks(["app.workers"])
