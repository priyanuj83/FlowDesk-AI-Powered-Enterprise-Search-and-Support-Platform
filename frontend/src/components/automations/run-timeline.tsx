"use client";

import Link from "next/link";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import type { AutomationRunDetailResponse } from "@/lib/types";
import { approveAutomation, rejectAutomation } from "@/lib/api";
import { shortTicketId } from "@/lib/ticket-display";

function statusVariant(
  s: string,
): "default" | "secondary" | "destructive" | "outline" {
  switch (s) {
    case "succeeded":
    case "approved":
      return "default";
    case "failed":
    case "rejected":
      return "destructive";
    case "waiting_approval":
    case "pending":
    case "running":
      return "secondary";
    default:
      return "outline";
  }
}

function asRecord(value: unknown): Record<string, unknown> | null {
  return value && typeof value === "object" && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : null;
}

function ticketIdFromRun(run: AutomationRunDetailResponse): string | null {
  for (const step of run.steps) {
    const out = asRecord(step.output);
    const tid = out?.ticket_id;
    if (typeof tid === "string" && tid.length > 0) return tid;
  }
  return null;
}

interface Props {
  run: AutomationRunDetailResponse;
  onChanged?: () => void;
}

export function AutomationRunTimeline({ run, onChanged }: Props) {
  const pendingApproval = run.approvals.find((a) => a.status === "pending");
  const ticketId = ticketIdFromRun(run);

  const decide = async (kind: "approve" | "reject") => {
    if (!pendingApproval) return;
    if (kind === "approve") {
      await approveAutomation(pendingApproval.id);
    } else {
      await rejectAutomation(pendingApproval.id);
    }
    onChanged?.();
  };

  return (
    <div className="rounded-md border">
      <div className="flex flex-wrap items-start justify-between gap-3 border-b p-4">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="text-sm font-medium">Automation run</h2>
            <Badge variant={statusVariant(run.status)}>{run.status}</Badge>
          </div>
          <p className="text-xs text-muted-foreground">
            {run.rule_name ?? "Automation rule"} ·{" "}
            <span className="font-mono">{shortTicketId(run.id)}</span>
          </p>
          {run.summary && <p className="text-sm">{run.summary}</p>}
          {ticketId && (
            <Link
              href={`/workspace/tickets/${ticketId}`}
              className="text-xs text-primary hover:underline font-mono"
            >
              Ticket {shortTicketId(ticketId)}
            </Link>
          )}
        </div>
        {pendingApproval && (
          <div className="flex flex-wrap gap-2">
            <Button size="sm" onClick={() => decide("approve")}>
              Approve
            </Button>
            <Button
              size="sm"
              variant="secondary"
              onClick={() => decide("reject")}
            >
              Reject
            </Button>
          </div>
        )}
      </div>
      <ol className="divide-y">
        {run.steps.map((step) => (
          <li key={step.id} className="p-4 text-sm">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <p className="font-medium">{step.step_key}</p>
                <p className="text-xs text-muted-foreground">
                  {step.action_type}
                </p>
              </div>
              <Badge variant={statusVariant(step.status)}>{step.status}</Badge>
            </div>
            {step.error && (
              <p className="mt-2 text-xs text-destructive">{step.error}</p>
            )}
            <div className="mt-3 grid gap-2 md:grid-cols-2">
              <details className="rounded border bg-muted/30 p-2">
                <summary className="cursor-pointer text-xs text-muted-foreground">
                  Input
                </summary>
                <pre className="mt-2 max-h-48 overflow-auto text-xs">
                  {JSON.stringify(step.input ?? {}, null, 2)}
                </pre>
              </details>
              <details className="rounded border bg-muted/30 p-2">
                <summary className="cursor-pointer text-xs text-muted-foreground">
                  Output
                </summary>
                <pre className="mt-2 max-h-48 overflow-auto text-xs">
                  {JSON.stringify(step.output ?? {}, null, 2)}
                </pre>
              </details>
            </div>
          </li>
        ))}
      </ol>
    </div>
  );
}
