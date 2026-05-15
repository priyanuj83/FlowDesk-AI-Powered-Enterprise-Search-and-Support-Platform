"""Build synthetic ticket-volume signals from PostgreSQL (scheduler)."""

from __future__ import annotations

import logging
import uuid
from dataclasses import dataclass
from datetime import datetime, timedelta, timezone

from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.config import settings
from app.models.operational import SignalSource, OperationalSignal
from app.models.ticket import Ticket
from app.services.operational_fingerprint import compute_signal_fingerprint

logger = logging.getLogger(__name__)


@dataclass
class _CatStats:
    category: str | None
    count_short: int
    rate_long_per_hour: float


async def build_ticket_volume_signals(
    db: AsyncSession,
    *,
    at: datetime | None = None,
) -> list[uuid.UUID]:
    """Emit `ticket_volume_anomaly` rows when short-window count exceeds baseline * factor.

    Returns inserted signal ids.
    """
    at = at or datetime.now(timezone.utc)
    wh = max(1, int(settings.proactive_ticket_anomaly_window_hours))
    lb = max(1, int(settings.proactive_ticket_anomaly_lookback_hours))
    factor = max(1.0, float(settings.proactive_ticket_spike_factor))
    min_count = max(1, int(settings.proactive_ticket_anomaly_min_count))

    short_start = at - timedelta(hours=wh)
    long_start = at - timedelta(hours=lb)

    # Tickets in short window with category
    q_short = (
        select(Ticket.category, func.count().label("c"))
        .where(Ticket.created_at >= short_start)
        .group_by(Ticket.category)
    )
    r_short = await db.execute(q_short)
    short_rows = list(r_short.all())

    # Long window counts for baseline rate per hour
    q_long = (
        select(Ticket.category, func.count().label("c"))
        .where(Ticket.created_at >= long_start)
        .group_by(Ticket.category)
    )
    r_long = await db.execute(q_long)
    long_map: dict[str | None, int] = {}
    for cat, c in r_long.all():
        long_map[cat] = int(c) if c is not None else 0

    hours = float(lb)
    inserted: list[uuid.UUID] = []
    for cat, c_short in short_rows:
        count_short = int(c_short) if c_short is not None else 0
        c_long = long_map.get(cat, 0)
        rate_per_hour = (c_long / hours) if hours else 0.0
        expected_in_short = max(1.0, rate_per_hour * float(wh))
        spike = count_short / expected_in_short if expected_in_short else float(count_short)
        if count_short < min_count or spike < factor:
            continue
        payload = {
            "category": cat,
            "total_tickets": count_short,
            "window_hours": wh,
            "lookback_hours": lb,
            "spike_factor": round(spike, 3),
            "baseline_tickets_in_long": c_long,
        }
        event_type = "ticket_volume_anomaly"
        sig = OperationalSignal(
            id=uuid.uuid4(),
            event_type=event_type,
            occurred_at=at,
            customer_id=None,
            tenant_id=None,
            payload=payload,
            source=SignalSource.scheduler.value,
            fingerprint=compute_signal_fingerprint(event_type, payload),
            ingestion_batch_id=uuid.uuid4(),
        )
        db.add(sig)
        inserted.append(sig.id)
        logger.info(
            "ticket_volume_signal category=%s count=%s spike=%.2f",
            cat,
            count_short,
            spike,
        )

    if inserted:
        await db.flush()
    return inserted
