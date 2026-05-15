import json
import logging
import time

import anthropic

from app.config import settings
from app.services.llm_json import parse_llm_json_dict
from app.services.pipeline_logger import PipelineLogger

logger = logging.getLogger(__name__)

EXTRACTION_PROMPT = """You are a structured data extractor for FlowDesk support tickets. FlowDesk is a B2B SaaS platform for team collaboration and workflow management.

Given a support ticket, its classified category, and its summary, extract structured fields that help the support team triage and act on the ticket.

Respond with ONLY valid JSON in this exact format (no markdown, no extra text):
{
  "issue_type": "<specific issue type, e.g. 'duplicate_charge', 'login_failure', 'slack_sync_error'>",
  "urgency": "<one of: critical, high, medium, low>",
  "affected_feature": "<FlowDesk feature affected, e.g. 'billing', 'workspace', 'slack_integration', or null if unclear>",
  "customer_impact": "<brief description of how the customer is affected>",
  "requested_action": "<what the customer is asking for, or null if not explicit>",
  "deadlines": "<any time-sensitive deadlines mentioned, or null>",
  "risk_indicators": ["<list of risk factors, e.g. 'data_loss', 'revenue_impact', 'multiple_users_affected'>"]
}

Urgency guidelines:
- critical: service down, data loss, security breach, affecting many users
- high: feature broken, billing error, customer blocked from core work
- medium: degraded functionality, intermittent issues, single-user impact
- low: cosmetic issues, feature requests, general questions"""


def extract_ticket_fields(
    ticket_text: str,
    subject: str | None,
    category: str | None,
    summary: str | None,
    pipeline_logger: PipelineLogger,
    step_number: int = 3,
) -> dict:
    """Extract structured fields from a support ticket using Claude."""
    logger.info(f"[run={pipeline_logger.run_id}] Starting extraction")
    start = time.time()

    user_message = (
        f"Subject: {subject or '(none)'}\n"
        f"Category: {category or 'unknown'}\n"
        f"Summary: {summary or '(not available)'}\n\n"
        f"Ticket:\n{ticket_text}"
    )

    client = anthropic.Anthropic(api_key=settings.anthropic_api_key)
    response = client.messages.create(
        model=settings.llm_model,
        max_tokens=512,
        system=EXTRACTION_PROMPT,
        messages=[{"role": "user", "content": user_message}],
    )

    raw_text = response.content[0].text.strip()
    duration_ms = (time.time() - start) * 1000
    tokens = {"input": response.usage.input_tokens, "output": response.usage.output_tokens}

    result = parse_llm_json_dict(raw_text)
    if result is None:
        logger.error(
            f"[run={pipeline_logger.run_id}] Extraction returned invalid JSON: {raw_text[:200]!r}"
        )
        result = {
            "issue_type": "unknown",
            "urgency": "medium",
            "affected_feature": None,
            "customer_impact": "Unable to parse ticket details",
            "requested_action": None,
            "deadlines": None,
            "risk_indicators": [],
        }

    valid_urgencies = {"critical", "high", "medium", "low"}
    if result.get("urgency") not in valid_urgencies:
        logger.warning(
            f"[run={pipeline_logger.run_id}] Invalid urgency '{result.get('urgency')}', defaulting to medium"
        )
        result["urgency"] = "medium"

    pipeline_logger.log_step(
        step_name="extraction",
        step_number=step_number,
        input_data={
            "subject": subject,
            "category": category,
            "summary": (summary or "")[:200],
            "ticket_text": ticket_text[:500],
        },
        output_data=result,
        model=settings.llm_model,
        tokens_used=tokens,
        duration_ms=duration_ms,
    )

    logger.info(
        f"[run={pipeline_logger.run_id}] Extraction complete: "
        f"issue_type={result.get('issue_type')} urgency={result.get('urgency')} "
        f"in {duration_ms:.0f}ms"
    )
    return {**result, "model": settings.llm_model, "tokens_used": tokens}
