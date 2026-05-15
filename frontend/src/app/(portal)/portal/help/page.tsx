"use client";

import { useRef, useState } from "react";
import Link from "next/link";
import { Bot, CheckCircle2, Loader2, Send, User } from "lucide-react";
import { Button, buttonVariants } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { AnswerCard } from "@/components/qa/answer-card";
import { askPortalAssistant, askQuestion, processTicket } from "@/lib/api";
import type {
  PortalAssistantAnswerResponse,
  PortalAssistantTicketOfferResponse,
  QAResponse,
  TicketProcessResponse,
  TicketRequest,
} from "@/lib/types";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import { usePortal } from "@/contexts/portal-context";
import { shortTicketId } from "@/lib/ticket-display";

type AnswerExchange = {
  type: "answer";
  question: string;
  response: PortalAssistantAnswerResponse;
};

type TicketOfferExchange = {
  type: "ticket_offer";
  question: string;
  response: PortalAssistantTicketOfferResponse;
  createdTicket?: TicketProcessResponse;
};

type Exchange = AnswerExchange | TicketOfferExchange;

const SUGGESTED_PROMPTS = [
  "How do I create a workspace?",
  "Why is Slack not syncing?",
  "How do billing refunds work?",
  "How do I change roles and permissions?",
  "Where can I find API documentation?",
];

const YES_RESPONSES = new Set(["yes", "y", "yeah", "yep", "create ticket"]);

function toQAResponse(response: PortalAssistantAnswerResponse): QAResponse {
  return {
    answer: response.answer,
    citations: response.citations,
    retrieved_chunks: response.retrieved_chunks,
    model: response.model,
    tokens_used: response.tokens_used,
    handoff_required: response.handoff_required,
    handoff_reason: response.handoff_reason,
  };
}

function TicketOfferCard({
  exchange,
  onCreate,
  onShowHelp,
  creating,
  showingHelp,
}: {
  exchange: TicketOfferExchange;
  onCreate: () => void;
  onShowHelp: () => void;
  creating: boolean;
  showingHelp: boolean;
}) {
  const offer = exchange.response.ticket_offer;

  return (
    <div className="space-y-3">
      <div className="flex items-start gap-2">
        <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-muted">
          <User className="h-3.5 w-3.5" />
        </div>
        <p className="mt-1 text-sm">{exchange.question}</p>
      </div>

      <div className="flex items-start gap-2">
        <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-primary text-primary-foreground">
          <Bot className="h-3.5 w-3.5" />
        </div>
        <Card className="flex-1 shadow-none border">
          <CardContent className="p-4 space-y-3">
            <p className="text-sm leading-relaxed">
              {exchange.response.message}
            </p>
            <div className="rounded-md border bg-muted/30 p-3 space-y-2">
              <div className="flex flex-wrap items-center gap-2">
                <p className="text-sm font-medium">{offer.subject}</p>
                <Badge variant="secondary">{offer.category}</Badge>
                <Badge variant="outline">
                  {(offer.confidence * 100).toFixed(0)}% confidence
                </Badge>
              </div>
              <p className="text-xs text-muted-foreground">{offer.reason}</p>
            </div>
            {exchange.createdTicket ? (
              <div className="rounded-md border border-green-300 bg-green-50 px-3 py-2 text-sm text-green-800">
                <div className="flex items-center gap-2">
                  <CheckCircle2 className="h-4 w-4" />
                  <span>
                    Ticket created:{" "}
                    <Link
                      href={`/portal/tickets/${exchange.createdTicket.ticket_id}`}
                      className="font-mono underline underline-offset-4"
                    >
                      {shortTicketId(exchange.createdTicket.ticket_id)}
                    </Link>
                  </span>
                </div>
              </div>
            ) : (
              <div className="flex flex-wrap gap-2">
                <Button onClick={onCreate} disabled={creating}>
                  {creating ? (
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  ) : null}
                  Create ticket
                </Button>
                <Button
                  variant="outline"
                  onClick={onShowHelp}
                  disabled={showingHelp}
                >
                  {showingHelp ? (
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  ) : null}
                  Show help articles instead
                </Button>
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

export default function PortalHelpPage() {
  const { portalCustomerId } = usePortal();
  const [exchanges, setExchanges] = useState<Exchange[]>([]);
  const [question, setQuestion] = useState("");
  const [loading, setLoading] = useState(false);
  const [creatingOfferIndex, setCreatingOfferIndex] = useState<number | null>(
    null,
  );
  const [showingHelpIndex, setShowingHelpIndex] = useState<number | null>(null);
  const scrollRef = useRef<HTMLDivElement>(null);

  const scrollToBottom = () => {
    setTimeout(
      () =>
        scrollRef.current?.scrollTo({
          top: scrollRef.current.scrollHeight,
          behavior: "smooth",
        }),
      50,
    );
  };

  const pendingOfferIndex = (() => {
    for (let i = exchanges.length - 1; i >= 0; i -= 1) {
      const ex = exchanges[i];
      if (ex?.type === "ticket_offer" && !ex.createdTicket) return i;
    }
    return -1;
  })();

  const createTicketFromOffer = async (index: number) => {
    const ex = exchanges[index];
    if (!ex || ex.type !== "ticket_offer" || ex.createdTicket) return;
    setCreatingOfferIndex(index);
    try {
      const offer = ex.response.ticket_offer;
      const req: TicketRequest = {
        subject: offer.subject || "Support request from help center",
        body: offer.body,
        customer_id: portalCustomerId,
      };
      const ticket = await processTicket(req);
      setExchanges((prev) =>
        prev.map((item, i) =>
          i === index && item.type === "ticket_offer"
            ? { ...item, createdTicket: ticket }
            : item,
        ),
      );
      toast.success("Ticket created");
      scrollToBottom();
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : "Ticket creation failed");
    } finally {
      setCreatingOfferIndex(null);
    }
  };

  const showHelpInstead = async (index: number) => {
    const ex = exchanges[index];
    if (!ex || ex.type !== "ticket_offer") return;
    setShowingHelpIndex(index);
    try {
      const response = await askQuestion({
        question: ex.response.ticket_offer.original_question,
        doc_type_filter: null,
        customer_safe: true,
      });
      const answerResponse: PortalAssistantAnswerResponse = {
        mode: "answer",
        ...response,
      };
      setExchanges((prev) => [
        ...prev,
        {
          type: "answer",
          question: ex.response.ticket_offer.original_question,
          response: answerResponse,
        },
      ]);
      scrollToBottom();
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : "Request failed");
    } finally {
      setShowingHelpIndex(null);
    }
  };

  const submit = async () => {
    const q = question.trim();
    if (!q) return;

    if (pendingOfferIndex >= 0 && YES_RESPONSES.has(q.toLowerCase())) {
      setQuestion("");
      await createTicketFromOffer(pendingOfferIndex);
      return;
    }

    setLoading(true);
    setQuestion("");
    try {
      const context = exchanges
        .slice(-4)
        .map((ex) =>
          ex.type === "answer"
            ? `Customer: ${ex.question}\nAssistant: ${ex.response.answer}`
            : `Customer: ${ex.question}\nAssistant: ${ex.response.message}`,
        );
      const res = await askPortalAssistant({
        question: q,
        customer_id: portalCustomerId,
        conversation_context: context,
      });
      setExchanges((prev) => [
        ...prev,
        res.mode === "answer"
          ? { type: "answer", question: q, response: res }
          : { type: "ticket_offer", question: q, response: res },
      ]);
      scrollToBottom();
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : "Request failed");
    } finally {
      setLoading(false);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      submit();
    }
  };

  const applyPrompt = (text: string) => {
    setQuestion(text);
  };

  return (
    <div className="flex flex-col min-h-[calc(100vh-8rem)]">
      <div className="mb-4">
        <h1 className="text-2xl font-semibold tracking-tight">Help center</h1>
        <p className="text-sm text-muted-foreground mt-1 max-w-2xl">
          Ask in plain language. We search published help articles when a
          question is informational, and offer to create a support ticket when
          the issue needs investigation.
        </p>
      </div>

      <div ref={scrollRef} className="flex-1 overflow-y-auto space-y-6 pb-4">
        {exchanges.length === 0 && !loading && (
          <div className="flex flex-col items-center justify-center py-8 px-2 space-y-6">
            <p className="text-sm text-muted-foreground text-center max-w-md">
              Try one of these, or type your own question below.
            </p>
            <div className="flex flex-wrap justify-center gap-2 max-w-lg">
              {SUGGESTED_PROMPTS.map((p) => (
                <button
                  key={p}
                  type="button"
                  onClick={() => applyPrompt(p)}
                  className={cn(
                    buttonVariants({ variant: "outline", size: "sm" }),
                    "h-auto min-h-8 whitespace-normal text-left text-xs sm:text-sm py-2 px-3",
                  )}
                >
                  {p}
                </button>
              ))}
            </div>
            <p className="text-xs text-muted-foreground text-center max-w-md">
              Didn&apos;t find what you need?{" "}
              <Link
                href="/portal/tickets/new"
                className="text-primary font-medium underline-offset-4 hover:underline"
              >
                Submit a ticket
              </Link>
            </p>
          </div>
        )}
        {exchanges.map((ex, i) =>
          ex.type === "answer" ? (
            <AnswerCard
              key={i}
              question={ex.question}
              response={toQAResponse(ex.response)}
            />
          ) : (
            <TicketOfferCard
              key={i}
              exchange={ex}
              creating={creatingOfferIndex === i}
              showingHelp={showingHelpIndex === i}
              onCreate={() => createTicketFromOffer(i)}
              onShowHelp={() => showHelpInstead(i)}
            />
          ),
        )}
        {loading && (
          <div className="flex items-center gap-2 text-sm text-muted-foreground">
            <Loader2 className="h-4 w-4 animate-spin" />
            Thinking…
          </div>
        )}
      </div>

      <div className="border-t pt-4 space-y-3 mt-auto">
        <div className="flex items-end gap-2 min-w-0">
          <Textarea
            value={question}
            onChange={(e) => setQuestion(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder={
              pendingOfferIndex >= 0
                ? "Type yes to create the ticket, or ask another question"
                : "What do you need help with?"
            }
            rows={2}
            className="flex-1 min-w-0 resize-none"
          />

          <Button
            size="icon"
            disabled={loading || creatingOfferIndex !== null || !question.trim()}
            onClick={submit}
            className="shrink-0"
            aria-label="Send question"
          >
            <Send className="h-4 w-4" />
          </Button>
        </div>
        <p className="text-xs text-muted-foreground text-center sm:text-left">
          Didn&apos;t find what you need?{" "}
          <Link
            href="/portal/tickets/new"
            className="text-primary font-medium underline-offset-4 hover:underline"
          >
            Submit a ticket
          </Link>
        </p>
      </div>
    </div>
  );
}
