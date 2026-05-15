import uuid

from fastapi import APIRouter

from app.config import settings
from app.schemas.qa import QARequest, QAResponse, Citation, RetrievedChunk
from app.workflows.qa_graph import qa_workflow

router = APIRouter(tags=["qa"])


@router.post("/ask", response_model=QAResponse)
async def ask_question(request: QARequest):
    """Answer a question using the LangGraph QA workflow with retrieval + validation."""
    initial_state = {
        "run_id": str(uuid.uuid4()),
        "request_type": "qa",
        "question": request.question,
        "doc_type_filter": request.doc_type_filter,
        "customer_safe": request.customer_safe,
    }

    final_state = qa_workflow.invoke(initial_state)

    response = final_state.get("response") or {}
    chunks = final_state.get("retrieved_evidence") or []

    return QAResponse(
        answer=response.get("answer", ""),
        citations=[Citation(**c) for c in response.get("citations", [])],
        retrieved_chunks=[
            RetrievedChunk(
                text=c["text"][:500],
                document=c["document"],
                section=c.get("section"),
                score=c["score"],
            )
            for c in chunks
        ],
        model=response.get("model", settings.llm_model),
        tokens_used=final_state.get("tokens_used", {"input": 0, "output": 0}),
        handoff_required=final_state.get("handoff_required", False),
        handoff_reason=final_state.get("handoff_reason"),
    )
