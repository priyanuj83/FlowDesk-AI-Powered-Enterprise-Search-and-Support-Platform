import uuid

from fastapi import APIRouter

from app.config import settings
from app.schemas.portal_assistant import (
    PortalAssistantRequest,
    PortalAssistantResponse,
    TicketOffer,
)
from app.schemas.qa import Citation, RetrievedChunk
from app.services.portal_assistant import (
    TICKET_OFFER_MESSAGE,
    build_ticket_offer_body,
    classify_portal_intent,
)
from app.workflows.qa_graph import qa_workflow

router = APIRouter(tags=["portal-assistant"])


@router.post("/ask", response_model=PortalAssistantResponse)
async def ask_portal_assistant(request: PortalAssistantRequest):
    """Customer portal assistant: answer public docs or offer ticket creation."""
    intent = classify_portal_intent(
        request.question,
        conversation_context=request.conversation_context,
    )

    if intent.mode == "ticket_offer":
        body = build_ticket_offer_body(
            question=request.question,
            intent=intent,
            customer_id=request.customer_id,
            conversation_context=request.conversation_context,
        )
        return PortalAssistantResponse(
            mode="ticket_offer",
            model=settings.llm_model,
            message=TICKET_OFFER_MESSAGE,
            handoff_required=True,
            handoff_reason=intent.reason,
            ticket_offer=TicketOffer(
                subject=intent.suggested_subject or "Support request from help center",
                body=body,
                category=intent.category,
                reason=intent.reason,
                confidence=intent.confidence,
                original_question=request.question,
            ),
        )

    initial_state = {
        "run_id": str(uuid.uuid4()),
        "request_type": "qa",
        "question": request.question,
        "doc_type_filter": None,
        "customer_safe": True,
    }
    final_state = qa_workflow.invoke(initial_state)
    response = final_state.get("response") or {}
    chunks = final_state.get("retrieved_evidence") or []

    return PortalAssistantResponse(
        mode="answer",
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
