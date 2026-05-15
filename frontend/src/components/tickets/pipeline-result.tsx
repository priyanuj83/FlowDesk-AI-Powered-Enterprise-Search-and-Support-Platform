"use client";

import { AlertTriangle, CheckCircle2, Clock, Hash, Cpu } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import { ClassificationCard } from "./classification-card";
import { SummarizationCard } from "./summarization-card";
import { ExtractionCard } from "./extraction-card";
import { RoutingCard } from "./routing-card";
import type { TicketProcessResponse } from "@/lib/types";

export function PipelineResult({ data }: { data: TicketProcessResponse }) {
  return (
    <div className="space-y-5">
      {/* Handoff alert */}
      {data.handoff_required && (
        <div className="flex items-center gap-2 rounded-md border border-amber-300 bg-amber-50 px-4 py-3 text-sm text-amber-800">
          <AlertTriangle className="h-4 w-4 shrink-0" />
          <span>
            <strong>Handoff required.</strong>
            {data.handoff_reason && ` ${data.handoff_reason}`}
          </span>
        </div>
      )}

      {/* Meta bar */}
      <div className="flex flex-wrap items-center gap-3 text-xs text-muted-foreground">
        <Badge variant={data.status === "handoff" ? "destructive" : "default"}>
          {data.status}
        </Badge>
        <span className="flex items-center gap-1">
          <Hash className="h-3 w-3" />
          <span className="font-mono">{data.run_id.slice(0, 8)}</span>
        </span>
        <span className="flex items-center gap-1">
          <Clock className="h-3 w-3" />
          {data.total_duration_ms.toFixed(0)} ms
        </span>
        <span className="flex items-center gap-1">
          <Cpu className="h-3 w-3" />
          {data.model}
        </span>
        <span>
          tokens: {data.tokens_used.input ?? 0} in /{" "}
          {data.tokens_used.output ?? 0} out
        </span>
      </div>

      <Separator />

      {/* Vertical stepper */}
      <div className="relative space-y-4 pl-6">
        {/* Vertical line */}
        <div className="absolute left-[11px] top-2 bottom-2 w-px bg-border" />

        <Step number={1} label="Classification">
          <ClassificationCard data={data.classification} />
        </Step>
        <Step number={2} label="Summarization">
          <SummarizationCard data={data.summarization} />
        </Step>
        <Step number={3} label="Extraction">
          <ExtractionCard data={data.extraction} />
        </Step>
        <Step number={4} label="Routing">
          <RoutingCard data={data.routing} />
        </Step>
      </div>
    </div>
  );
}

function Step({
  number,
  label,
  children,
}: {
  number: number;
  label: string;
  children: React.ReactNode;
}) {
  return (
    <div className="relative">
      <div className="absolute -left-6 top-1 flex h-5 w-5 items-center justify-center rounded-full bg-primary text-primary-foreground text-[10px] font-semibold">
        {number}
      </div>
      <div className="space-y-2">
        <div className="flex items-center gap-2">
          <CheckCircle2 className="h-4 w-4 text-emerald-500" />
          <span className="text-sm font-medium">{label}</span>
        </div>
        {children}
      </div>
    </div>
  );
}
