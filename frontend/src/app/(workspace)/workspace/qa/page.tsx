"use client";

import { useRef, useState } from "react";
import Link from "next/link";
import { Loader2, Send } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { AnswerCard } from "@/components/qa/answer-card";
import { askQuestion } from "@/lib/api";
import type { QAResponse } from "@/lib/types";
import { toast } from "sonner";

interface Exchange {
  question: string;
  response: QAResponse;
}

const DOC_FILTERS = [
  { value: "__all__", label: "All documents" },
  { value: "product_doc", label: "Product Docs" },
  { value: "billing_policy", label: "Billing Policies" },
  { value: "troubleshooting", label: "Troubleshooting" },
  { value: "api_doc", label: "API Docs" },
  { value: "support_playbook", label: "Support Playbooks" },
];

export default function WorkspaceQAPage() {
  const [exchanges, setExchanges] = useState<Exchange[]>([]);
  const [question, setQuestion] = useState("");
  const [filter, setFilter] = useState("__all__");
  const [loading, setLoading] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);

  const submit = async () => {
    const q = question.trim();
    if (!q) return;
    setLoading(true);
    setQuestion("");
    try {
      const res = await askQuestion({
        question: q,
        doc_type_filter: filter === "__all__" ? null : filter,
        customer_safe: false,
      });
      setExchanges((prev) => [...prev, { question: q, response: res }]);
      setTimeout(
        () => scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: "smooth" }),
        50,
      );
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

  return (
    <div className="flex flex-col h-[calc(100vh-4rem)]">
      <div className="mb-4 space-y-2">
        <h1 className="text-2xl font-semibold tracking-tight">
          Internal Q&amp;A
        </h1>
        <p className="text-sm text-muted-foreground">
          Grounded answers with citations for agents: includes internal support
          playbooks and filters not exposed to customers. For customer-safe
          self-serve help, use the{" "}
          <Link
            href="/portal/help"
            className="text-foreground underline underline-offset-4"
          >
            portal Help center
          </Link>
          . For ticket triage and queues, use{" "}
          <Link
            href="/workspace/copilot"
            className="text-foreground underline underline-offset-4"
          >
            Support Copilot
          </Link>
          .
        </p>
      </div>

      <div
        ref={scrollRef}
        className="flex-1 overflow-y-auto space-y-6 pb-4"
      >
        {exchanges.length === 0 && !loading && (
          <div className="flex h-full items-center justify-center">
            <p className="text-sm text-muted-foreground">
              Ask a question to get started.
            </p>
          </div>
        )}
        {exchanges.map((ex, i) => (
          <AnswerCard key={i} question={ex.question} response={ex.response} />
        ))}
        {loading && (
          <div className="flex items-center gap-2 text-sm text-muted-foreground">
            <Loader2 className="h-4 w-4 animate-spin" />
            Thinking…
          </div>
        )}
      </div>

      <div className="border-t pt-4 space-y-2">
        <div className="flex items-end gap-2">
          <Select value={filter} onValueChange={(v) => { if (v) setFilter(v); }}>
            <SelectTrigger className="w-44 shrink-0">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {DOC_FILTERS.map((f) => (
                <SelectItem key={f.value} value={f.value}>
                  {f.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>

          <Textarea
            value={question}
            onChange={(e) => setQuestion(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder="Type your question…"
            rows={2}
            className="flex-1 resize-none"
          />

          <Button
            size="icon"
            disabled={loading || !question.trim()}
            onClick={submit}
            className="shrink-0"
          >
            <Send className="h-4 w-4" />
          </Button>
        </div>
      </div>
    </div>
  );
}
