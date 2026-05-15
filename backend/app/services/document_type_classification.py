"""Classify knowledge-base document type via a short Claude Haiku call."""

import logging
import time

import anthropic

from app.config import settings
from app.models.document import DocType
from app.services.llm_json import parse_llm_json_dict

logger = logging.getLogger(__name__)

DOC_TYPE_VALUES = {d.value for d in DocType}

CLASSIFY_SYSTEM = """You label uploaded knowledge-base files for a support copilot (FlowDesk).

Pick exactly ONE doc_type for the document from this list (use the snake_case value only):

- product_doc — product features, workspaces, onboarding, how-to guides, UI workflows
- billing_policy — pricing, refunds, invoices, subscriptions, payment terms
- troubleshooting — errors, outages, debugging steps, known issues, integration failures
- api_doc — REST/GraphQL endpoints, authentication, webhooks, developer API reference
- support_playbook — internal runbooks, escalation rules, SLAs, agent procedures

Respond with ONLY valid JSON (no markdown fences):
{"doc_type":"<one of: product_doc,billing_policy,troubleshooting,api_doc,support_playbook>","confidence":0.0-1.0}"""


def classify_document_type_with_meta(filename: str, text: str) -> tuple[DocType, bool]:
    """Return (doc_type, used_fallback). used_fallback is True when API/key/parse failed."""
    if not (settings.anthropic_api_key or "").strip():
        logger.warning("ANTHROPIC_API_KEY unset; defaulting document type to product_doc")
        return DocType.product_doc, True

    preview = text[:8000]
    user_message = f"Filename: {filename}\n\nContent preview:\n{preview}"

    client = anthropic.Anthropic(api_key=settings.anthropic_api_key)
    model = settings.doc_classification_model
    start = time.time()
    try:
        response = client.messages.create(
            model=model,
            max_tokens=128,
            temperature=0,
            system=CLASSIFY_SYSTEM,
            messages=[{"role": "user", "content": user_message}],
        )
    except Exception:
        logger.exception("Document type classification request failed")
        return DocType.product_doc, True

    raw = (response.content[0].text or "").strip()
    elapsed_ms = (time.time() - start) * 1000
    data = parse_llm_json_dict(raw)
    if not data:
        logger.warning("Unparseable doc type response in %.0fms: %r", elapsed_ms, raw[:200])
        return DocType.product_doc, True

    value = data.get("doc_type")
    if isinstance(value, str) and value in DOC_TYPE_VALUES:
        logger.info(
            "Classified %s as %s in %.0fms",
            filename,
            value,
            elapsed_ms,
        )
        return DocType(value), False

    logger.warning("Invalid doc_type %r from model; defaulting to product_doc", value)
    return DocType.product_doc, True


def classify_document_type(filename: str, text: str) -> DocType:
    """Infer DocType for upload path (allows fallback to product_doc)."""
    doc_type, _ = classify_document_type_with_meta(filename, text)
    return doc_type
