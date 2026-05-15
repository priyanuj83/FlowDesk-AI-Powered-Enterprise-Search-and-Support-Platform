import logging
import time

import anthropic

from app.config import settings
from app.services.llm_json import parse_llm_json_dict
from app.services.pipeline_logger import PipelineLogger

logger = logging.getLogger(__name__)

VALID_CATEGORIES = [
    "billing_issue",
    "account_access",
    "permissions_roles",
    "technical_issue",
    "integration_api",
    "feature_usage",
    "workflow_automation",
    "incident_outage",
    "feature_request",
]

CLASSIFICATION_PROMPT = """You are a support ticket classifier for FlowDesk, a B2B SaaS platform for team collaboration and workflow management.

Classify the following support ticket into exactly ONE of these categories:

1. billing_issue – Incorrect charges, refund requests, subscription confusion, invoice problems
2. account_access – Login problems, password reset, account locked, workspace access issues
3. permissions_roles – Cannot view project, access denied, role misconfiguration
4. technical_issue – App crash, slow performance, bugs, UI issues
5. integration_api – Slack not syncing, API errors, webhook failures, third-party integration problems
6. feature_usage – "How do I…" questions, onboarding, feature confusion
7. workflow_automation – Automation not triggering, incorrect rule behavior
8. incident_outage – Service down, degraded performance, system-wide issues
9. feature_request – New feature suggestions, enhancement requests

Respond with ONLY valid JSON in this exact format (no markdown, no extra text):
{
  "category": "<one of the 9 categories above>",
  "confidence": <float between 0.0 and 1.0>,
  "reasoning": "<one sentence explaining why>"
}"""


def classify_ticket(
    ticket_text: str,
    subject: str | None,
    pipeline_logger: PipelineLogger,
    step_number: int = 1,
) -> dict:
    """Classify a ticket into one of 9 categories using Claude."""
    logger.info(f"[run={pipeline_logger.run_id}] Starting classification")
    start = time.time()

    user_message = f"Subject: {subject or '(none)'}\n\nTicket:\n{ticket_text}"

    client = anthropic.Anthropic(api_key=settings.anthropic_api_key)
    response = client.messages.create(
        model=settings.llm_model,
        max_tokens=256,
        system=CLASSIFICATION_PROMPT,
        messages=[{"role": "user", "content": user_message}],
    )

    raw_text = response.content[0].text.strip()
    duration_ms = (time.time() - start) * 1000
    tokens = {"input": response.usage.input_tokens, "output": response.usage.output_tokens}

    result = parse_llm_json_dict(raw_text)
    if result is None:
        logger.error(
            f"[run={pipeline_logger.run_id}] Classification returned invalid JSON: {raw_text[:200]!r}"
        )
        result = {"category": "technical_issue", "confidence": 0.0, "reasoning": "Failed to parse LLM response"}

    if result.get("category") not in VALID_CATEGORIES:
        logger.warning(
            f"[run={pipeline_logger.run_id}] Unknown category '{result.get('category')}', defaulting to technical_issue"
        )
        result["category"] = "technical_issue"
        result["confidence"] = 0.0

    pipeline_logger.log_step(
        step_name="classification",
        step_number=step_number,
        input_data={"subject": subject, "ticket_text": ticket_text[:500]},
        output_data=result,
        model=settings.llm_model,
        tokens_used=tokens,
        duration_ms=duration_ms,
    )

    logger.info(
        f"[run={pipeline_logger.run_id}] Classification complete: "
        f"{result['category']} ({result['confidence']}) in {duration_ms:.0f}ms"
    )
    return {**result, "model": settings.llm_model, "tokens_used": tokens}
