"""Parse JSON objects from LLM assistant text (handles markdown fences and leading prose)."""

from __future__ import annotations

import json
import logging
import re

logger = logging.getLogger(__name__)


def _strip_markdown_fences(text: str) -> str:
    s = text.strip()
    # Full fenced block: ```json ... ``` or ``` ... ```
    m = re.match(r"^```(?:json)?\s*\r?\n?(.*)\r?\n?```\s*$", s, re.DOTALL | re.IGNORECASE)
    if m:
        return m.group(1).strip()
    # Opening fence only (unclosed or trailing noise) — strip prefix/suffix
    if s.startswith("```"):
        s = re.sub(r"^```(?:json)?\s*", "", s, flags=re.IGNORECASE)
        s = re.sub(r"\s*```\s*$", "", s)
    return s.strip()


def _extract_balanced_object(text: str) -> str | None:
    """Return substring from first `{` through matching `}`, respecting strings."""
    start = text.find("{")
    if start < 0:
        return None
    depth = 0
    in_string = False
    escape = False
    for i in range(start, len(text)):
        ch = text[i]
        if escape:
            escape = False
            continue
        if in_string:
            if ch == "\\":
                escape = True
            elif ch == '"':
                in_string = False
            continue
        if ch == '"':
            in_string = True
            continue
        if ch == "{":
            depth += 1
        elif ch == "}":
            depth -= 1
            if depth == 0:
                return text[start : i + 1]
    return None


def parse_llm_json_dict(text: str) -> dict | None:
    """Parse a single JSON object from model output. Returns None if parsing fails."""
    if not text or not text.strip():
        return None

    cleaned = _strip_markdown_fences(text.strip())
    candidates: list[str] = []
    for part in (cleaned,):
        if part:
            candidates.append(part)
    balanced = _extract_balanced_object(cleaned)
    if balanced and balanced not in candidates:
        candidates.append(balanced)

    for candidate in candidates:
        try:
            val = json.loads(candidate)
            if isinstance(val, dict):
                return val
        except json.JSONDecodeError:
            continue

    logger.debug("parse_llm_json_dict failed; first 300 chars: %r", text[:300])
    return None
