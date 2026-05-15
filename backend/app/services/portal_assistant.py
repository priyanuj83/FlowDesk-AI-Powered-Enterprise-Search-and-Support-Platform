"""Portal assistant intent detection for answer vs ticket handoff."""

from __future__ import annotations

import logging
import re
from dataclasses import dataclass

import anthropic

from app.config import settings
from app.services.llm_json import parse_llm_json_dict

logger = logging.getLogger(__name__)

TICKET_OFFER_MESSAGE = (
    "This looks like an issue that needs support to investigate. "
    "Do you want me to create a ticket for you?"
)
TICKET_CONFIDENCE_THRESHOLD = 0.65

VALID_PORTAL_CATEGORIES = {
    "billing_issue",
    "account_access",
    "permissions_roles",
    "technical_issue",
    "integration_api",
    "feature_usage",
    "workflow_automation",
    "incident_outage",
}

ISSUE_PATTERNS = [
    r"\bnot working\b",
    r"\bnot syncing\b",
    r"\bnot triggering\b",
    r"\bcan'?t\b",
    r"\bcan’t\b",
    r"\bcannot\b",
    r"\bfailed\b",
    r"\bfails?\b",
    r"\berror\b",
    r"\bbroken\b",
    r"\bstuck\b",
    r"\bunable to\b",
    r"\bissue with\b",
    r"\bproblem with\b",
    r"\bpermission denied\b",
    r"\baccess denied\b",
    r"\blocked out\b",
    r"\bcrash(?:es|ing|ed)?\b",
    r"\bdown\b",
    r"\boutage\b",
    r"\bdegraded\b",
]

INFORMATIONAL_PATTERNS = [
    r"^\s*how do i\b",
    r"^\s*how can i\b",
    r"^\s*where (?:can|do) i\b",
    r"^\s*what (?:is|are)\b",
    r"^\s*explain\b",
    r"^\s*show me how\b",
]


@dataclass(frozen=True)
class PortalIntent:
    mode: str
    category: str
    confidence: float
    reason: str
    suggested_subject: str
    source: str


def _infer_category(text: str) -> str:
    t = text.lower()
    if any(x in t for x in ("slack", "jira", "google drive", "webhook", "api", "integration", "sync")):
        return "integration_api"
    if any(x in t for x in ("automation", "workflow rule", "trigger")):
        return "workflow_automation"
    if any(x in t for x in ("workspace", "project", "task")):
        return "technical_issue"
    if any(x in t for x in ("permission", "role", "access denied", "viewer", "admin")):
        return "permissions_roles"
    if any(x in t for x in ("login", "locked", "password", "account")):
        return "account_access"
    if any(x in t for x in ("billing", "invoice", "refund", "charge", "payment")):
        return "billing_issue"
    if any(x in t for x in ("outage", "down", "degraded", "latency", "slow")):
        return "incident_outage"
    return "technical_issue"


def _subject_for(question: str, category: str) -> str:
    cleaned = re.sub(r"\s+", " ", question).strip()
    if cleaned:
        return cleaned[:96]
    return f"Support request: {category}"


def detect_rule_ticket_intent(question: str) -> PortalIntent | None:
    """Return a ticket intent for obvious customer issue language."""
    q = question.strip()
    low = q.lower()
    has_issue_phrase = any(re.search(pattern, low) for pattern in ISSUE_PATTERNS)
    clearly_informational = any(re.search(pattern, low) for pattern in INFORMATIONAL_PATTERNS)

    if not has_issue_phrase:
        return None

    if clearly_informational and not any(
        phrase in low
        for phrase in (
            "can't",
            "cant",
            "cannot",
            "not working",
            "not syncing",
            "failed",
            "error",
            "unable to",
        )
    ):
        return None

    category = _infer_category(low)
    return PortalIntent(
        mode="ticket_offer",
        category=category,
        confidence=0.9,
        reason="The customer described an active product issue rather than a how-to question.",
        suggested_subject=_subject_for(q, category),
        source="rules",
    )


PORTAL_INTENT_PROMPT = """You classify customer help-center questions for FlowDesk.

Decide whether the question can be answered from public help docs, or whether it describes an active customer-specific issue that should become a support ticket.

Return ONLY valid JSON:
{
  "mode": "answer" or "ticket_offer",
  "category": "billing_issue" | "account_access" | "permissions_roles" | "technical_issue" | "integration_api" | "feature_usage" | "workflow_automation" | "incident_outage",
  "confidence": 0.0-1.0,
  "reason": "short explanation",
  "suggested_subject": "short ticket subject if ticket_offer, otherwise empty string"
}

Use "answer" for informational/how-to questions, for example "How do I create a workspace?" or "How do I connect Slack?"
Use "ticket_offer" for active failures, for example Slack not syncing, workspace creation errors, permission denied, billing charge issues, automation not triggering, API/webhook errors, outages, or app crashes.
"""


def classify_portal_intent(
    question: str,
    conversation_context: list[str] | None = None,
) -> PortalIntent:
    rule_intent = detect_rule_ticket_intent(question)
    if rule_intent is not None:
        return rule_intent

    if not settings.anthropic_api_key:
        return PortalIntent(
            mode="answer",
            category="feature_usage",
            confidence=0.0,
            reason="No LLM key configured; defaulting to help-center answer.",
            suggested_subject="",
            source="fallback",
        )

    context = "\n".join((conversation_context or [])[-4:])
    user_message = f"Question: {question}"
    if context:
        user_message = f"Recent context:\n{context}\n\n{user_message}"

    try:
        client = anthropic.Anthropic(api_key=settings.anthropic_api_key)
        response = client.messages.create(
            model=settings.llm_model,
            max_tokens=300,
            system=PORTAL_INTENT_PROMPT,
            messages=[{"role": "user", "content": user_message}],
        )
        raw_text = response.content[0].text.strip()
    except Exception as exc:  # noqa: BLE001
        logger.warning("Portal intent classifier failed: %s", exc)
        return PortalIntent(
            mode="answer",
            category="feature_usage",
            confidence=0.0,
            reason="Classifier failed; defaulting to help-center answer.",
            suggested_subject="",
            source="fallback",
        )

    parsed = parse_llm_json_dict(raw_text) or {}
    mode = parsed.get("mode") if parsed.get("mode") in ("answer", "ticket_offer") else "answer"
    category = parsed.get("category")
    if category not in VALID_PORTAL_CATEGORIES:
        category = "feature_usage" if mode == "answer" else _infer_category(question)
    try:
        confidence = float(parsed.get("confidence", 0.0))
    except (TypeError, ValueError):
        confidence = 0.0

    if mode == "ticket_offer" and confidence < TICKET_CONFIDENCE_THRESHOLD:
        mode = "answer"

    subject = str(parsed.get("suggested_subject") or "").strip()
    if mode == "ticket_offer" and not subject:
        subject = _subject_for(question, category)

    return PortalIntent(
        mode=mode,
        category=category,
        confidence=max(0.0, min(1.0, confidence)),
        reason=str(parsed.get("reason") or "Classified by portal assistant."),
        suggested_subject=subject,
        source="llm",
    )


def build_ticket_offer_body(
    *,
    question: str,
    intent: PortalIntent,
    customer_id: str | None,
    conversation_context: list[str] | None = None,
) -> str:
    parts = [
        "Ticket created from customer help center assistant.",
        "",
        f"Original question: {question.strip()}",
        f"Detected category: {intent.category}",
        f"Reason: {intent.reason}",
        f"Classifier confidence: {intent.confidence:.2f}",
    ]
    if customer_id:
        parts.append(f"Customer ID: {customer_id}")
    context = [c.strip() for c in (conversation_context or []) if c.strip()]
    if context:
        parts.extend(["", "Recent conversation context:"])
        parts.extend(f"- {c[:300]}" for c in context[-4:])
    return "\n".join(parts).strip()
