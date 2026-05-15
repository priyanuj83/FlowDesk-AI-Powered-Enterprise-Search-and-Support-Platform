import json
import logging
import time

import anthropic

from app.config import settings
from app.services.llm_json import parse_llm_json_dict
from app.services.pipeline_logger import PipelineLogger

logger = logging.getLogger(__name__)

# Deterministic routing rules applied before LLM reasoning.
# Maps (category, urgency) combinations to hard-coded overrides.
ESCALATION_RULES: dict[tuple[str, str], dict] = {
    ("incident_outage", "critical"): {
        "team": "engineering",
        "priority": "critical",
        "escalation_needed": True,
    },
    ("incident_outage", "high"): {
        "team": "engineering",
        "priority": "critical",
        "escalation_needed": True,
    },
    ("billing_issue", "critical"): {
        "team": "billing",
        "priority": "high",
        "escalation_needed": True,
    },
}

# Legacy P1–P4 from older prompts or stored rows → semantic labels
_LEGACY_PRIORITY_MAP = {
    "P1": "critical",
    "P2": "high",
    "P3": "medium",
    "P4": "low",
}

VALID_PRIORITIES = frozenset({"critical", "high", "medium", "low"})

CATEGORY_TEAM_DEFAULTS: dict[str, str] = {
    "billing_issue": "billing",
    "account_access": "account_management",
    "permissions_roles": "account_management",
    "technical_issue": "engineering",
    "integration_api": "engineering",
    "feature_usage": "general_support",
    "workflow_automation": "engineering",
    "incident_outage": "engineering",
    "feature_request": "general_support",
}

ROUTING_PROMPT = """You are a ticket routing specialist for FlowDesk, a B2B SaaS platform.

Given a support ticket with its classification, urgency, and extracted fields, determine the best team to handle it, the queue priority level, and whether escalation is needed.

Available teams: billing, engineering, general_support, account_management, security
Queue priority levels: critical, high, medium, low

Escalation guidelines (from FlowDesk support playbook):
- critical: System-wide outage, data loss, security breach -> immediate escalation to engineering lead
- high: Feature broken for multiple users, billing errors above $100, API downtime -> escalate within 1 hour
- medium: Single-user issues, intermittent bugs -> standard queue
- low: Feature requests, cosmetic issues, general questions -> low priority queue

Respond with ONLY valid JSON in this exact format (no markdown, no extra text):
{
  "team": "<one of: billing, engineering, general_support, account_management, security>",
  "priority": "<one of: critical, high, medium, low>",
  "escalation_needed": <true or false>,
  "routing_reasoning": "<one sentence explaining the routing decision>"
}"""


def _normalize_priority(raw: str | None) -> str | None:
    """Map legacy P1–P4 or whitespace to canonical priority labels."""
    if raw is None:
        return None
    s = str(raw).strip()
    if s in _LEGACY_PRIORITY_MAP:
        return _LEGACY_PRIORITY_MAP[s]
    return s.lower() if s else None


def route_ticket(
    ticket_text: str,
    category: str | None,
    urgency: str | None,
    extracted_fields: dict | None,
    pipeline_logger: PipelineLogger,
    step_number: int = 4,
) -> dict:
    """Route a ticket to the appropriate team and priority using rules + Claude."""
    logger.info(f"[run={pipeline_logger.run_id}] Starting routing")
    start = time.time()

    # Check deterministic escalation rules first
    rule_key = (category or "", urgency or "")
    rule_override = ESCALATION_RULES.get(rule_key)
    if rule_override:
        logger.info(
            f"[run={pipeline_logger.run_id}] Deterministic rule matched: "
            f"{rule_key} -> {rule_override}"
        )

    user_message = (
        f"Category: {category or 'unknown'}\n"
        f"Urgency: {urgency or 'unknown'}\n"
        f"Extracted fields: {json.dumps(extracted_fields or {}, default=str)}\n\n"
        f"Ticket:\n{ticket_text}"
    )

    client = anthropic.Anthropic(api_key=settings.anthropic_api_key)
    response = client.messages.create(
        model=settings.llm_model,
        max_tokens=256,
        system=ROUTING_PROMPT,
        messages=[{"role": "user", "content": user_message}],
    )

    raw_text = response.content[0].text.strip()
    duration_ms = (time.time() - start) * 1000
    tokens = {"input": response.usage.input_tokens, "output": response.usage.output_tokens}

    result = parse_llm_json_dict(raw_text)
    if result is None:
        logger.error(
            f"[run={pipeline_logger.run_id}] Routing returned invalid JSON: {raw_text[:200]!r}"
        )
        result = {
            "team": CATEGORY_TEAM_DEFAULTS.get(category or "", "general_support"),
            "priority": "medium",
            "escalation_needed": False,
            "routing_reasoning": "Fallback: LLM response could not be parsed",
        }

    valid_teams = {"billing", "engineering", "general_support", "account_management", "security"}

    if result.get("team") not in valid_teams:
        result["team"] = CATEGORY_TEAM_DEFAULTS.get(category or "", "general_support")

    normalized = _normalize_priority(result.get("priority"))
    if normalized in VALID_PRIORITIES:
        result["priority"] = normalized
    else:
        result["priority"] = "medium"

    # Apply deterministic overrides for high-severity scenarios
    if rule_override:
        result["team"] = rule_override["team"]
        result["priority"] = rule_override["priority"]
        result["escalation_needed"] = rule_override["escalation_needed"]
        result["routing_reasoning"] = (
            f"Deterministic escalation rule: {category}/{urgency}. "
            + result.get("routing_reasoning", "")
        )

    pipeline_logger.log_step(
        step_name="routing",
        step_number=step_number,
        input_data={
            "category": category,
            "urgency": urgency,
            "extracted_fields": extracted_fields,
            "ticket_text": ticket_text[:500],
        },
        output_data=result,
        model=settings.llm_model,
        tokens_used=tokens,
        duration_ms=duration_ms,
    )

    logger.info(
        f"[run={pipeline_logger.run_id}] Routing complete: "
        f"team={result['team']} priority={result['priority']} "
        f"escalation={result['escalation_needed']} in {duration_ms:.0f}ms"
    )
    return {**result, "model": settings.llm_model, "tokens_used": tokens}
