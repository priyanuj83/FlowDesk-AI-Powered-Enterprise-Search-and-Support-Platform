"use client";

import { use, useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { ArrowLeft, Loader2 } from "lucide-react";
import { AutomationRunTimeline } from "@/components/automations/run-timeline";
import { Button, buttonVariants } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import {
  createTicketFromFinding,
  getAutomationRun,
  getAutomationRuns,
  dismissFinding,
  getFinding,
} from "@/lib/api";
import type { AutomationRunDetailResponse, FindingDetailResponse } from "@/lib/types";
import { shortTicketId } from "@/lib/ticket-display";

function statusVariant(
  s: string,
): "default" | "secondary" | "destructive" | "outline" {
  switch (s) {
    case "open":
      return "default";
    case "dismissed":
      return "secondary";
    case "auto_executed":
    case "converted_to_ticket":
      return "outline";
    default:
      return "secondary";
  }
}

export default function OperationFindingPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = use(params);
  const [f, setF] = useState<FindingDetailResponse | null>(null);
  const [runs, setRuns] = useState<AutomationRunDetailResponse[]>([]);
  const [loading, setLoading] = useState(true);
  const [actionError, setActionError] = useState<string | null>(null);
  const [working, setWorking] = useState<"dismiss" | "ticket" | null>(null);

  const load = useCallback(async () => {
    setActionError(null);
    try {
      const [data, runList] = await Promise.all([
        getFinding(id),
        getAutomationRuns({
          triggerRefType: "operational_finding",
          triggerRefId: id,
          limit: 10,
        }),
      ]);
      const runDetails = await Promise.all(
        runList.runs.slice(0, 3).map((r) => getAutomationRun(r.id)),
      );
      setF(data);
      setRuns(runDetails);
    } catch {
      setF(null);
      setRuns([]);
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    load();
  }, [load]);

  const onDismiss = async () => {
    if (!f) return;
    setWorking("dismiss");
    setActionError(null);
    try {
      await dismissFinding(f.id);
      await load();
    } catch (e) {
      setActionError(e instanceof Error ? e.message : "Dismiss failed");
    } finally {
      setWorking(null);
    }
  };

  const onCreateTicket = async () => {
    if (!f) return;
    setWorking("ticket");
    setActionError(null);
    try {
      await createTicketFromFinding(f.id);
      await load();
    } catch (e) {
      setActionError(e instanceof Error ? e.message : "Create ticket failed");
    } finally {
      setWorking(null);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center gap-2 py-12 justify-center text-muted-foreground text-sm">
        <Loader2 className="h-4 w-4 animate-spin" />
        Loading…
      </div>
    );
  }

  if (!f) {
    return (
      <div className="space-y-4">
        <p className="text-sm text-destructive">Finding not found.</p>
        <Link
          href="/workspace/operations"
          className={cn(buttonVariants({ variant: "secondary" }))}
        >
          Back to operations
        </Link>
      </div>
    );
  }

  const canAct = f.status === "open";

  return (
    <div className="space-y-6 max-w-3xl">
      <div>
        <Link
          href="/workspace/operations"
          className="text-sm text-muted-foreground hover:text-foreground inline-flex items-center gap-1"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Operations
        </Link>
        <div className="mt-2 flex flex-wrap items-center gap-2">
          <h1 className="text-2xl font-semibold tracking-tight font-mono text-sm break-all">
            {f.event_type}
          </h1>
          <Badge variant={statusVariant(f.status)}>{f.status}</Badge>
        </div>
        <p className="text-xs text-muted-foreground font-mono mt-1 break-all">
          {f.fingerprint}
        </p>
      </div>

      {actionError && (
        <p className="text-sm text-destructive" role="alert">
          {actionError}
        </p>
      )}

      <div className="grid gap-2 text-sm">
        <div>
          <span className="text-muted-foreground">Risk / confidence: </span>
          {f.risk_score.toFixed(2)} / {f.confidence.toFixed(2)}
        </div>
        <div>
          <span className="text-muted-foreground">Policy: </span>
          {f.policy_decision ?? "—"}
        </div>
        <div>
          <span className="text-muted-foreground">Team / priority: </span>
          {f.recommended_team ?? "—"} / {f.recommended_priority ?? "—"}
        </div>
        {f.linked_ticket_id && (
          <div>
            <span className="text-muted-foreground">Linked ticket: </span>
            <Link
              className="text-primary hover:underline font-mono"
              href={`/workspace/tickets/${f.linked_ticket_id}`}
            >
              {shortTicketId(f.linked_ticket_id)}
            </Link>
          </div>
        )}
      </div>

      <div className="rounded-md border p-4 bg-muted/30">
        <h2 className="text-sm font-medium mb-2">Summary</h2>
        <p className="text-sm whitespace-pre-wrap">
          {f.summary ?? "—"}
        </p>
      </div>

      {runs.length > 0 && (
        <div className="space-y-3">
          <h2 className="text-sm font-medium text-muted-foreground uppercase tracking-wider">
            Automation history
          </h2>
          {runs.map((run) => (
            <AutomationRunTimeline key={run.id} run={run} onChanged={load} />
          ))}
        </div>
      )}

      {f.evidence && Object.keys(f.evidence).length > 0 && (
        <div className="rounded-md border p-4">
          <h2 className="text-sm font-medium mb-2">Evidence (JSON)</h2>
          <pre className="text-xs overflow-x-auto p-2 rounded bg-muted/50 max-h-80">
            {JSON.stringify(f.evidence, null, 2)}
          </pre>
        </div>
      )}

      {canAct && (
        <div className="flex flex-wrap gap-2">
          <Button
            variant="secondary"
            onClick={onDismiss}
            disabled={working !== null}
            className="gap-1.5"
          >
            {working === "dismiss" ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : null}
            Dismiss
          </Button>
          <Button
            onClick={onCreateTicket}
            disabled={working !== null || Boolean(f.linked_ticket_id)}
            className="gap-1.5"
          >
            {working === "ticket" ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : null}
            Create ticket
          </Button>
        </div>
      )}
    </div>
  );
}
