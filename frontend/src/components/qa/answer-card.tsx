"use client";

import { AlertTriangle, Bot, User } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { CitationBlock } from "./citation-block";
import type { QAResponse } from "@/lib/types";

interface Props {
  question: string;
  response: QAResponse;
}

export function AnswerCard({ question, response }: Props) {
  return (
    <div className="space-y-3">
      {/* User bubble */}
      <div className="flex items-start gap-2">
        <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-muted">
          <User className="h-3.5 w-3.5" />
        </div>
        <p className="mt-1 text-sm">{question}</p>
      </div>

      {/* Assistant answer */}
      <div className="flex items-start gap-2">
        <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-primary text-primary-foreground">
          <Bot className="h-3.5 w-3.5" />
        </div>
        <Card className="flex-1 shadow-none border">
          <CardContent className="p-4 space-y-3">
            {response.handoff_required && (
              <div className="flex items-center gap-2 rounded-md border border-amber-300 bg-amber-50 px-3 py-2 text-xs text-amber-800">
                <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
                <span>
                  <strong>Handoff required</strong>
                  {response.handoff_reason && ` — ${response.handoff_reason}`}
                </span>
              </div>
            )}

            <p className="text-sm leading-relaxed whitespace-pre-wrap">
              {response.answer}
            </p>

            <CitationBlock citations={response.citations} />

            {/* Meta */}
            <div className="flex flex-wrap gap-2 pt-1">
              <Badge variant="outline" className="text-[10px]">
                {response.model}
              </Badge>
              <Badge variant="outline" className="text-[10px]">
                tokens: {response.tokens_used.input ?? 0} in /{" "}
                {response.tokens_used.output ?? 0} out
              </Badge>
              <Badge variant="outline" className="text-[10px]">
                {response.retrieved_chunks.length} chunks retrieved
              </Badge>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
