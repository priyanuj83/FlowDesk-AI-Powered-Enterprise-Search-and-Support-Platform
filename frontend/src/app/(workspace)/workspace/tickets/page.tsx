"use client";

import {
  Suspense,
  useCallback,
  useEffect,
  useMemo,
  useState,
} from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Loader2 } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { getTickets } from "@/lib/api";
import type { TicketListItem } from "@/lib/types";
import {
  formatQueuePriority,
  queuePriorityBadgeVariant,
} from "@/lib/priority";
import { shortTicketId } from "@/lib/ticket-display";

const BASE = "/workspace/tickets";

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

function formatWhen(iso: string) {
  try {
    return new Date(iso).toLocaleString();
  } catch {
    return iso;
  }
}

const QUEUE_LABELS: Record<string, string> = {
  needs_response: "Needs first response",
  open: "Open (triage done)",
  closed: "Closed",
  failed: "Failed",
};

function filterByQueue(
  list: TicketListItem[],
  queue: string | null,
): TicketListItem[] {
  if (!queue) {
    return list.filter((t) => t.status !== "closed");
  }
  if (queue === "needs_response") {
    return list.filter(
      (t) => t.status === "pending" || t.status === "processing",
    );
  }
  if (queue === "open") {
    return list.filter((t) => t.status === "open");
  }
  if (queue === "closed") {
    return list.filter((t) => t.status === "closed");
  }
  if (queue === "failed") {
    return list.filter((t) => t.status === "failed");
  }
  return list;
}

function TicketsPageInner() {
  const searchParams = useSearchParams();
  const queue = searchParams.get("queue");
  const [tickets, setTickets] = useState<TicketListItem[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);

  const filtered = useMemo(
    () => filterByQueue(tickets, queue),
    [tickets, queue],
  );

  const load = useCallback(async () => {
    try {
      const data = await getTickets();
      setTickets(data.tickets);
      setTotal(data.total);
    } catch {
      setTickets([]);
      setTotal(0);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="space-y-3 w-full">
          <h1 className="text-2xl font-semibold tracking-tight">
            Tickets
          </h1>
          <p className="text-sm text-muted-foreground">
            Customer-submitted requests. Open a row for triage details and pipeline output.
          </p>
          <p className="text-xs text-muted-foreground/90 max-w-xl">
            Ticket ID is unique per case; customer ID identifies the account.
          </p>
          <div className="flex flex-wrap gap-2">
            <Link
              href={BASE}
              className={cn(
                buttonVariants({
                  variant: queue !== "closed" ? "default" : "outline",
                  size: "sm",
                }),
                "h-8",
              )}
            >
              Active
            </Link>
            <Link
              href={`${BASE}?queue=closed`}
              className={cn(
                buttonVariants({
                  variant: queue === "closed" ? "default" : "outline",
                  size: "sm",
                }),
                "h-8",
              )}
            >
              Closed
            </Link>
          </div>
          {queue && QUEUE_LABELS[queue] && (
            <p className="text-xs text-muted-foreground mt-2">
              Filter:{" "}
              <span className="font-medium text-foreground">
                {QUEUE_LABELS[queue]}
              </span>
              {" · "}
              <Link href={BASE} className="text-primary hover:underline">
                Clear filter
              </Link>
            </p>
          )}
        </div>
      </div>

      {loading ? (
        <div className="flex items-center gap-2 py-8 justify-center text-muted-foreground text-sm">
          <Loader2 className="h-4 w-4 animate-spin" />
          Loading tickets…
        </div>
      ) : tickets.length === 0 ? (
        <div className="rounded-lg border border-dashed p-8 text-center text-sm text-muted-foreground space-y-3">
          <p>No tickets yet.</p>
          <p className="text-xs max-w-md mx-auto">
            New requests are submitted by customers via the{" "}
            <Link href="/portal" className="text-primary hover:underline">
              Support portal
            </Link>
            . Refresh this list after a submission.
          </p>
        </div>
      ) : filtered.length === 0 ? (
        <div className="rounded-lg border border-dashed p-8 text-center text-sm text-muted-foreground">
          <p>No tickets in this queue.</p>
          <Link
            href={BASE}
            className={cn(buttonVariants({ variant: "secondary" }), "mt-4 inline-flex")}
          >
            View all tickets
          </Link>
        </div>
      ) : (
        <div className="rounded-md border">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Ticket ID</TableHead>
                <TableHead>Customer ID</TableHead>
                <TableHead>Subject</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Queue priority</TableHead>
                <TableHead className="hidden md:table-cell">Created</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filtered.map((t) => (
                <TableRow key={t.id} className="cursor-pointer">
                  <TableCell className="font-mono text-sm">
                    <Link
                      href={`${BASE}/${t.id}`}
                      title={t.id}
                      className="text-primary hover:underline"
                    >
                      {shortTicketId(t.id)}
                    </Link>
                  </TableCell>
                  <TableCell className="font-medium">
                    <Link
                      href={`${BASE}/${t.id}`}
                      className="text-primary hover:underline"
                    >
                      {t.customer_id ?? "—"}
                    </Link>
                  </TableCell>
                  <TableCell className="max-w-[240px] truncate">
                    <Link
                      href={`${BASE}/${t.id}`}
                      className="hover:underline"
                    >
                      {t.subject?.trim() || "(no subject)"}
                    </Link>
                  </TableCell>
                  <TableCell>
                    <Badge variant={statusBadgeVariant(t.status)}>
                      {statusDisplay(t.status)}
                    </Badge>
                  </TableCell>
                  <TableCell>
                    <Badge variant={queuePriorityBadgeVariant(t.priority)}>
                      {formatQueuePriority(t.priority)}
                    </Badge>
                  </TableCell>
                  <TableCell className="hidden md:table-cell text-muted-foreground text-xs">
                    {formatWhen(t.created_at)}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
          <p className="text-xs text-muted-foreground px-4 py-2 border-t">
            Showing {filtered.length}
            {queue ? ` (filtered)` : ""} of {total} ticket(s)
          </p>
        </div>
      )}
    </div>
  );
}

export default function WorkspaceTicketsPage() {
  return (
    <Suspense
      fallback={
        <div className="flex items-center gap-2 py-12 justify-center text-muted-foreground text-sm">
          <Loader2 className="h-4 w-4 animate-spin" />
          Loading tickets…
        </div>
      }
    >
      <TicketsPageInner />
    </Suspense>
  );
}
