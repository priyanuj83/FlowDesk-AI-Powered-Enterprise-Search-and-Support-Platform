"""Rule-based risk scoring, evidence, dedupe, and finding upsert."""

from __future__ import annotations

import logging
import uuid
from collections import defaultdict
from datetime import datetime, timedelta, timezone
from typing import Any
from uuid import UUID

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.config import settings
from app.models.operational import FindingStatus, OperationalFinding, OperationalSignal
from app.models.workflow_run import WorkflowRun
from app.services.automation import DEFAULT_TENANT_ID, trigger_finding_automation
from app.services.operational_policy import evaluate_policy
from app.services.operational_risk import rule_based_risk
from app.services.retrieval import retrieve_chunks
from app.services.ticket_memory import search_similar_tickets
from app.workflows.proactive_graph import proactive_workflow

logger = logging.getLogger(__name__)

TEAM_DEFAULT = "support"
TEAM_BY_EVENT: dict[str, str] = {
    "api_rate_limit_spike": "platform",
    "integration_failure_cluster": "integration_support",
    "ticket_volume_anomaly": "support",
    "device_health_degrading": "support",
    "sync_failure_cluster": "integration_support",
}


def _merge_payloads(signals: list[OperationalSignal]) -> dict[str, Any]:
    merged: dict[str, Any] = {}
    for s in signals:
        pl = s.payload if isinstance(s.payload, dict) else {}
        for k, v in pl.items():
            if k in ("total_tickets", "failure_count", "error_count", "spike_factor"):
                if isinstance(v, (int, float)) and isinstance(merged.get(k), (int, float)):
                    merged[k] = max(float(merged[k]), float(v))
                else:
                    merged[k] = merged.get(k) or v
            else:
                merged[k] = merged.get(k) or v
    return merged


def _summary_for(event_type: str, payload: dict[str, Any]) -> str:
    if event_type == "ticket_volume_anomaly":
        cat = payload.get("category") or "all"
        n = payload.get("total_tickets", "?")
        w = payload.get("window_hours", 1)
        spike = payload.get("spike_factor", "?")
        return f"Support ticket volume for category '{cat}' is elevated: {n} in {w}h (spike x{spike})."
    if event_type == "api_rate_limit_spike":
        return "API rate limit / 429 pattern detected; may indicate misconfiguration or new integration load."
    if event_type in ("integration_failure_cluster", "sync_failure_cluster"):
        return "Repeated integration or sync failures detected across signals."
    return f"Pattern detected: {event_type}."


def _confidence(
    base: float,
    evidence: dict[str, Any],
) -> float:
    c = base
    ev = evidence.get("doc_chunks")
    st = evidence.get("similar_tickets")
    if isinstance(ev, list) and len(ev) > 0:
        c = min(0.95, c + 0.06)
    if isinstance(st, list) and len(st) > 0:
        c = min(0.95, c + 0.05)
    return c


def _default_priority(risk: float) -> str:
    if risk >= 0.85:
        return "high"
    if risk >= 0.6:
        return "medium"
    return "low"


async def _build_evidence(
    event_type: str,
    summary: str,
) -> dict[str, Any]:
    query = f"{event_type} {summary}"[:2000]
    try:
        chunks = retrieve_chunks(
            query,
            doc_type_filter=None,
            top_k=4,
            customer_safe=False,
        )
    except Exception as exc:  # noqa: BLE001
        logger.warning("KB retrieval for proactive: %s", exc)
        chunks = []
    try:
        st = search_similar_tickets(query, limit=5)
    except Exception as exc:  # noqa: BLE001
        logger.warning("Similar tickets for proactive: %s", exc)
        st = []
    return {
        "query_used": query,
        "doc_chunks": chunks,
        "similar_tickets": st,
    }


def _base_confidence(n_signals: int) -> float:
    return min(0.92, 0.52 + 0.04 * min(5, n_signals))


async def _upsert_finding(
    db: AsyncSession,
    *,
    fingerprint: str,
    event_type: str,
    risk: float,
    confidence: float,
    summary: str,
    team: str,
    priority: str,
    evidence: dict[str, Any],
    tenant_id: str = DEFAULT_TENANT_ID,
) -> OperationalFinding:
    res = await db.execute(
        select(OperationalFinding).where(OperationalFinding.fingerprint == fingerprint)
    )
    row = res.scalar_one_or_none()
    if row is not None and row.status == FindingStatus.dismissed.value:
        return row
    if row is not None and row.status in (
        FindingStatus.converted_to_ticket.value,
        FindingStatus.auto_executed.value,
    ) and row.linked_ticket_id is not None:
        # Minor refresh for audit trail; do not re-open
        row.evidence = {**(row.evidence or {}), **evidence, "refreshed_at": _iso_now()}
        row.updated_at = datetime.now(timezone.utc)
        return row
    if row is None:
        pr = evaluate_policy(
            event_type=event_type,
            risk_score=risk,
            confidence=confidence,
            settings=settings,
        )
        row = OperationalFinding(
            id=uuid.uuid4(),
            fingerprint=fingerprint,
            tenant_id=tenant_id,
            event_type=event_type,
            status=FindingStatus.open.value,
            risk_score=risk,
            confidence=confidence,
            summary=summary,
            recommended_team=team,
            recommended_priority=priority,
            evidence=evidence,
            policy_decision=pr.decision,
        )
        db.add(row)
    else:
        pr = evaluate_policy(
            event_type=event_type,
            risk_score=max(float(row.risk_score), risk),
            confidence=max(float(row.confidence), confidence),
            settings=settings,
        )
        row.risk_score = max(float(row.risk_score), risk)
        row.confidence = max(float(row.confidence), confidence)
        row.summary = summary
        row.recommended_team = team
        row.recommended_priority = priority
        row.evidence = evidence
        row.policy_decision = pr.decision
        row.tenant_id = tenant_id or getattr(row, "tenant_id", None) or DEFAULT_TENANT_ID
        row.status = row.status  # no-op
        row.updated_at = datetime.now(timezone.utc)
    await db.flush()
    await db.refresh(row)
    return row


def _iso_now() -> str:
    return datetime.now(timezone.utc).isoformat()


async def run_proactive_detection(
    db: AsyncSession,
    *,
    only_signal_ids: list[UUID] | None = None,
    since_hours: float = 24.0,
) -> dict[str, Any]:
    """
    Group signals, score risk, gather evidence, upsert findings, auto-create per policy.
    When ``only_signal_ids`` is set, only those rows are used (e.g. after POST signals).
    Otherwise recent signals in ``since_hours`` are processed.
    """
    run_id = str(uuid.uuid4())
    q = select(OperationalSignal)
    if only_signal_ids:
        q = q.where(OperationalSignal.id.in_(only_signal_ids))
    else:
        since = datetime.now(timezone.utc) - timedelta(hours=since_hours)
        q = q.where(OperationalSignal.occurred_at >= since)
    r = await db.execute(q)
    rows = list(r.scalars().all())
    if not rows:
        snap = proactive_workflow.invoke(
            {
                "run_id": run_id,
                "request_type": "proactive",
                "stages": ["no_signals"],
            }
        )
        wfr = WorkflowRun(
            run_type="proactive",
            graph_name="proactive_v1",
            state_snapshot=snap,
            status="completed",
        )
        db.add(wfr)
        await db.flush()
        return {
            "run_id": run_id,
            "finding_ids": [],
            "workflow": snap,
            "candidates": 0,
        }

    by_fp: dict[str, list[OperationalSignal]] = defaultdict(list)
    for s in rows:
        by_fp[s.fingerprint].append(s)

    finding_ids: list[str] = []
    for _fp, group in by_fp.items():
        group.sort(key=lambda x: x.occurred_at)
        s0 = group[0]
        event_type = s0.event_type
        tenant_id = s0.tenant_id or DEFAULT_TENANT_ID
        m_payload = _merge_payloads(group)
        risk = rule_based_risk(event_type, m_payload, len(group))
        summary = _summary_for(event_type, m_payload)
        team = TEAM_BY_EVENT.get(event_type, TEAM_DEFAULT)
        evidence = await _build_evidence(event_type, summary)
        conf = _confidence(_base_confidence(len(group)), evidence)
        fin = await _upsert_finding(
            db,
            fingerprint=s0.fingerprint,
            event_type=event_type,
            risk=risk,
            confidence=conf,
            summary=summary,
            team=team,
            priority=_default_priority(risk),
            evidence=evidence,
            tenant_id=tenant_id,
        )
        if fin.id and str(fin.id) not in finding_ids:
            finding_ids.append(str(fin.id))
        if fin.status in (
            FindingStatus.converted_to_ticket.value,
            FindingStatus.auto_executed.value,
        ) and fin.linked_ticket_id:
            continue
        if fin.status == FindingStatus.dismissed.value:
            continue
        await trigger_finding_automation(db, fin, tenant_id=tenant_id, manual=False)
        await db.flush()

    snap = proactive_workflow.invoke(
        {
            "run_id": run_id,
            "request_type": "proactive",
            "stages": ["scored", "evidence", "policy", "act"],
            "finding_ids": finding_ids,
        }
    )
    wfr = WorkflowRun(
        run_type="proactive",
        graph_name="proactive_v1",
        state_snapshot=snap,
        status="completed",
    )
    db.add(wfr)
    await db.flush()
    return {
        "run_id": run_id,
        "finding_ids": finding_ids,
        "workflow": snap,
        "candidates": len(by_fp),
    }
