import logging
import time

import anthropic

from app.config import settings
from app.services.llm_json import parse_llm_json_dict
from app.services.pipeline_logger import PipelineLogger

logger = logging.getLogger(__name__)

SUMMARIZATION_PROMPT = """You are a support ticket summarizer for FlowDesk, a B2B SaaS platform for team collaboration and workflow management.

Given a support ticket and its classified category, produce a concise, actionable summary that a support agent can use to quickly understand the issue and decide on next steps.

Respond with ONLY valid JSON in this exact format (no markdown, no extra text):
{
  "summary": "<2-4 sentence summary of the core issue, impact, and what the customer needs>",
  "key_points": ["<point 1>", "<point 2>", "..."],
  "customer_sentiment": "<one of: frustrated, neutral, urgent, confused, satisfied>",
  "action_required": <true if the ticket requires an action from the support team, false if informational only>
}"""


def summarize_ticket(
    ticket_text: str,
    subject: str | None,
    category: str | None,
    pipeline_logger: PipelineLogger,
    step_number: int = 2,
) -> dict:
    """Produce an actionable summary of a support ticket using Claude."""
    logger.info(f"[run={pipeline_logger.run_id}] Starting summarization")
    start = time.time()

    user_message = (
        f"Subject: {subject or '(none)'}\n"
        f"Category: {category or 'unknown'}\n\n"
        f"Ticket:\n{ticket_text}"
    )

    client = anthropic.Anthropic(api_key=settings.anthropic_api_key)
    response = client.messages.create(
        model=settings.llm_model,
        max_tokens=512,
        system=SUMMARIZATION_PROMPT,
        messages=[{"role": "user", "content": user_message}],
    )

    raw_text = response.content[0].text.strip()
    duration_ms = (time.time() - start) * 1000
    tokens = {"input": response.usage.input_tokens, "output": response.usage.output_tokens}

    result = parse_llm_json_dict(raw_text)
    if result is None:
        logger.error(
            f"[run={pipeline_logger.run_id}] Summarization returned invalid JSON: {raw_text[:200]!r}"
        )
        result = {
            "summary": raw_text[:500],
            "key_points": [],
            "customer_sentiment": "neutral",
            "action_required": True,
        }

    pipeline_logger.log_step(
        step_name="summarization",
        step_number=step_number,
        input_data={"subject": subject, "category": category, "ticket_text": ticket_text[:500]},
        output_data=result,
        model=settings.llm_model,
        tokens_used=tokens,
        duration_ms=duration_ms,
    )

    logger.info(
        f"[run={pipeline_logger.run_id}] Summarization complete: "
        f"sentiment={result.get('customer_sentiment')} action_required={result.get('action_required')} "
        f"in {duration_ms:.0f}ms"
    )
    return {**result, "model": settings.llm_model, "tokens_used": tokens}
