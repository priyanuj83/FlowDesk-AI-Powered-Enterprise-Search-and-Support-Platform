import logging

import anthropic

from app.config import settings

logger = logging.getLogger(__name__)

SYSTEM_PROMPT = """You are an enterprise support assistant for FlowDesk, a B2B SaaS platform for team collaboration and workflow management.

Your job is to answer questions accurately using ONLY the evidence provided below. Follow these rules strictly:

1. Answer ONLY based on the provided evidence chunks. Do not use any prior knowledge.
2. For every factual claim, include a citation in the format: [Source: <filename> > <section>]
3. If the evidence does not contain enough information to answer the question, respond with:
   "I don't have enough information in the available documents to answer this question."
4. If evidence from multiple documents is relevant, synthesize them and cite each source.
5. Be concise, clear, and actionable.
6. Do not speculate or hallucinate information not present in the evidence."""


def _format_evidence(chunks: list[dict]) -> str:
    parts = []
    for i, chunk in enumerate(chunks, 1):
        source = chunk.get("document", "unknown")
        section = chunk.get("section", "unknown")
        text = chunk.get("text", "")
        parts.append(
            f"--- Evidence {i} ---\n"
            f"Source: {source} > {section}\n"
            f"Content:\n{text}\n"
        )
    return "\n".join(parts)


def generate_grounded_answer(
    question: str,
    retrieved_chunks: list[dict],
) -> dict:
    """Generate a grounded answer using Claude with retrieved evidence.

    Returns: {answer, citations, model, tokens_used}
    """
    if not retrieved_chunks:
        return {
            "answer": "I don't have enough information in the available documents to answer this question.",
            "citations": [],
            "model": settings.llm_model,
            "tokens_used": {"input": 0, "output": 0},
        }

    evidence_text = _format_evidence(retrieved_chunks)
    user_message = f"""Evidence:
{evidence_text}

Question: {question}

Answer the question using only the evidence above. Cite sources for every claim."""

    api_key = settings.anthropic_api_key
    masked = f"{api_key[:8]}...{api_key[-4:]}" if len(api_key) > 12 else "TOO_SHORT"
    logger.info(f"Anthropic API key (masked): {masked}, length: {len(api_key)}, model: {settings.llm_model}")

    client = anthropic.Anthropic(api_key=api_key)

    try:
        response = client.messages.create(
            model=settings.llm_model,
            max_tokens=1024,
            system=SYSTEM_PROMPT,
            messages=[{"role": "user", "content": user_message}],
        )
    except anthropic.AuthenticationError as e:
        logger.error(f"Anthropic auth failed. Key starts with: '{api_key[:10]}', ends with: '{api_key[-4:]}', length: {len(api_key)}")
        raise

    answer_text = response.content[0].text
    usage = response.usage

    citations = _extract_citations(answer_text, retrieved_chunks)

    return {
        "answer": answer_text,
        "citations": citations,
        "model": settings.llm_model,
        "tokens_used": {
            "input": usage.input_tokens,
            "output": usage.output_tokens,
        },
    }


def _extract_citations(answer: str, chunks: list[dict]) -> list[dict]:
    """Extract citation references from the answer and match to chunks."""
    citations = []
    seen = set()
    for chunk in chunks:
        source = chunk.get("document", "")
        section = chunk.get("section", "")
        key = f"{source}>{section}"
        if key in seen:
            continue
        # Check if this source is cited in the answer
        if source in answer or (section and section in answer):
            seen.add(key)
            citations.append({
                "document": source,
                "section": section or "",
                "chunk_text": chunk.get("text", "")[:300],
            })
    return citations
