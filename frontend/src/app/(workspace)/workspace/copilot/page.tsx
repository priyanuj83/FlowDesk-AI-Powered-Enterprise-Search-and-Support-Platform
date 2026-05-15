"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { ArrowRight, Inbox, Loader2 } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { getTickets } from "@/lib/api";
import type { TicketListItem } from "@/lib/types";
import {
  formatQueuePriority,
  queuePriorityBadgeVariant,
} from "@/lib/priority";
import {
  needsAttentionNow,
  sortTicketsForTriage,
  triageDispositionHint,
} from "@/lib/triage-disposition";
import { shortTicketId } from "@/lib/ticket-display";

const TICKETS_PATH = "/workspace/tickets";

function formatSnakeLabel(raw: string | null | undefined): string {
  if (!raw || !raw.trim()) return "—";
  return raw
    .split("_")
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase())
    .join(" ");
}

function statusBadgeVariant(
  status: string,
): "default" | "secondary" | "destructive" | "outline" {
  switch (status) {
    case "closed":
      return "default";
    case "open":
    case "processing":
      return "secondary";
    case "failed":
      return "destructive";
    default:
      return "outline";
  }
}

function statusDisplay(status: string) {
  switch (status) {
    case "open":
      return "Open";
    case "closed":
      return "Closed";
    case "pending":
      return "Pending";
    case "processing":
      return "Processing";
    case "failed":
      return "Failed";
    default:
      return status;
  }
}

function urgencyBadgeVariant(
  u: string | null | undefined,
): "default" | "secondary" | "destructive" | "outline" {
  const k = (u ?? "").trim().toLowerCase();
  if (k === "critical") return "destructive";
  if (k === "high") return "destructive";
  if (k === "medium") return "secondary";
  return "outline";
}

function TriageTicketCard({ ticket }: { ticket: TicketListItem }) {
  const hint = triageDispositionHint(ticket);
  const subject =
    ticket.subject?.trim() || `Ticket ${shortTicketId(ticket.id)}`;

  return (
    <Link
      href={`${TICKETS_PATH}/${ticket.id}`}
      className="block rounded-lg border bg-card px-4 py-3 transition-colors hover:bg-muted/40"
    >
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0 flex-1 space-y-1">
          <p className="text-sm font-medium leading-snug">{subject}</p>
          <p className="text-xs text-muted-foreground font-mono">
            {shortTicketId(ticket.id)}
            {ticket.customer_id ? ` · ${ticket.customer_id}` : null}
          </p>
          {ticket.summary_preview ? (
            <p className="text-xs text-muted-foreground line-clamp-2 mt-1.5">
              {ticket.summary_preview}
            </p>
          ) : null}
          <p className="text-xs text-muted-foreground mt-1">{hint}</p>
        </div>
        <ArrowRight className="h-4 w-4 text-muted-foreground shrink-0 mt-0.5" />
      </div>
      <div className="flex flex-wrap gap-1.5 mt-3">
        <Badge variant={statusBadgeVariant(ticket.status)}>
          {statusDisplay(ticket.status)}
        </Badge>
        {ticket.priority ? (
          <Badge variant={queuePriorityBadgeVariant(ticket.priority)}>
            {formatQueuePriority(ticket.priority)}
          </Badge>
        ) : null}
        {ticket.urgency ? (
          <Badge variant={urgencyBadgeVariant(ticket.urgency)}>
            Urgency: {formatSnakeLabel(ticket.urgency)}
          </Badge>
        ) : null}
        {ticket.category ? (
          <Badge variant="outline">{formatSnakeLabel(ticket.category)}</Badge>
        ) : null}
        {ticket.routed_team ? (
          <Badge variant="outline">Team: {formatSnakeLabel(ticket.routed_team)}</Badge>
        ) : null}
        {ticket.escalation_needed === true ? (
          <Badge variant="destructive">Escalation</Badge>
        ) : null}
      </div>
    </Link>
  );
}

export default function WorkspaceCopilotPage() {
  const [tickets, setTickets] = useState<TicketListItem[]>([]);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const data = await getTickets(100, 0);
      setTickets(data.tickets);
    } catch {
      setTickets([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const sorted = useMemo(
    () =>
      sortTicketsForTriage(
        tickets.filter((t) => t.status !== "closed"),
      ),
    [tickets],
  );

  const { attention, rest } = useMemo(() => {
    const a: TicketListItem[] = [];
    const r: TicketListItem[] = [];
    for (const t of sorted) {
      if (needsAttentionNow(t)) {
        a.push(t);
      } else {
        r.push(t);
      }
    }
    return { attention: a, rest: r };
  }, [sorted]);

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Support Copilot</h1>
        <p className="text-sm text-muted-foreground mt-1 max-w-2xl">
          Prioritized view of customer-submitted tickets using pipeline output
          (category, urgency, routing). New requests are filed from the{" "}
          <Link
            href="/portal"
            className="text-foreground underline underline-offset-4"
          >
            Support portal
          </Link>
          . Customer-safe help lives in the{" "}
          <Link
            href="/portal/help"
            className="text-foreground underline underline-offset-4"
          >
            Help center
          </Link>
          ; agents can use{" "}
          <Link
            href="/workspace/qa"
            className="text-foreground underline underline-offset-4"
          >
            Internal Q&amp;A
          </Link>{" "}
          for playbooks and internal-only retrieval.
        </p>
      </div>

      {loading ? (
        <div className="flex items-center gap-2 py-12 justify-center text-muted-foreground text-sm">
          <Loader2 className="h-4 w-4 animate-spin" />
          Loading triage queue…
        </div>
      ) : tickets.length === 0 ? (
        <div className="rounded-lg border border-dashed p-8 text-center text-sm text-muted-foreground space-y-3">
          <p>No tickets yet.</p>
          <p className="text-xs max-w-md mx-auto">
            When customers submit requests from the portal, they will appear here
            with classification and routing hints.
          </p>
          <div className="flex flex-wrap justify-center gap-2 pt-2">
            <Link
              href="/portal/tickets/new"
              className={cn(buttonVariants({ variant: "default" }), "inline-flex")}
            >
              Open portal submit
            </Link>
            <Link
              href={TICKETS_PATH}
              className={cn(buttonVariants({ variant: "outline" }), "inline-flex")}
            >
              <Inbox className="mr-2 h-4 w-4" />
              All tickets
            </Link>
          </div>
        </div>
      ) : (
        <>
          <section className="space-y-3">
            <h2 className="text-sm font-medium text-muted-foreground uppercase tracking-wider">
              Needs attention now
            </h2>
            <p className="text-xs text-muted-foreground max-w-2xl">
              Pipeline failures, open runs, escalations, or high priority /
              urgency. Sorted by status, priority, urgency, then newest first.
            </p>
            {attention.length === 0 ? (
              <p className="text-sm text-muted-foreground rounded-lg border border-dashed px-4 py-6 text-center">
                Nothing in the urgent bucket right now. See “Can wait” below or
                open the full queue.
              </p>
            ) : (
              <ul className="space-y-2">
                {attention.map((t) => (
                  <li key={t.id}>
                    <TriageTicketCard ticket={t} />
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section className="space-y-3">
            <h2 className="text-sm font-medium text-muted-foreground uppercase tracking-wider">
              Can wait / informational
            </h2>
            <p className="text-xs text-muted-foreground max-w-2xl">
              Lower priority items—still review in order when you clear the top
              bucket. “Likely documentation / how-to” appears for typical
              low-urgency feature questions.
            </p>
            {rest.length === 0 ? (
              <p className="text-sm text-muted-foreground rounded-lg border border-dashed px-4 py-6 text-center">
                All current tickets are in the attention bucket above.
              </p>
            ) : (
              <ul className="space-y-2">
                {rest.map((t) => (
                  <li key={t.id}>
                    <TriageTicketCard ticket={t} />
                  </li>
                ))}
              </ul>
            )}
          </section>
        </>
      )}

      {!loading && tickets.length > 0 ? (
        <div className="flex flex-wrap gap-3 text-sm">
          <Link
            href={TICKETS_PATH}
            className={cn(
              buttonVariants({ variant: "outline", size: "sm" }),
              "inline-flex",
            )}
          >
            Full ticket queue
          </Link>
          <Link
            href="/workspace/pipeline"
            className={cn(
              buttonVariants({ variant: "outline", size: "sm" }),
              "inline-flex",
            )}
          >
            Pipeline activity
          </Link>
        </div>
      ) : null}
    </div>
  );
}
