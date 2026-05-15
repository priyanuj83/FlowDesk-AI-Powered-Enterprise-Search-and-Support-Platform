"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { Loader2 } from "lucide-react";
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

const TICKET_BASE = "/workspace/tickets";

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

function formatWhen(iso: string | null) {
  if (!iso) return "—";
  try {
    return new Date(iso).toLocaleString();
  } catch {
    return iso;
  }
}

export default function WorkspacePipelinePage() {
  const [tickets, setTickets] = useState<TicketListItem[]>([]);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    try {
      const data = await getTickets(50, 0);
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

  return (
    <div className="space-y-10">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Pipeline</h1>
        <p className="text-sm text-muted-foreground mt-1">
          Recent ticket pipeline runs (correlation ID and status per case).
        </p>
      </div>

      <section className="space-y-3">
        <h2 className="text-sm font-medium text-muted-foreground uppercase tracking-wider">
          Recent runs
        </h2>
        <div className="rounded-lg border">
          {loading ? (
            <div className="flex items-center gap-2 justify-center py-12 text-muted-foreground text-sm">
              <Loader2 className="h-4 w-4 animate-spin" />
              Loading tickets…
            </div>
          ) : tickets.length === 0 ? (
            <p className="text-sm text-muted-foreground py-8 text-center px-4">
              No tickets yet. Customers submit requests via the{" "}
              <Link
                href="/portal"
                className="text-foreground underline underline-offset-4"
              >
                Support portal
              </Link>
              . Then triage them under{" "}
              <Link
                href="/workspace/tickets"
                className="text-foreground underline underline-offset-4"
              >
                Tickets
              </Link>
              .
            </p>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Ticket</TableHead>
                  <TableHead>Run ID</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Priority</TableHead>
                  <TableHead>Created</TableHead>
                  <TableHead>Processed</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {tickets.map((t) => (
                  <TableRow key={t.id}>
                    <TableCell>
                      <Link
                        href={`${TICKET_BASE}/${t.id}`}
                        className="font-mono text-sm hover:underline"
                      >
                        {shortTicketId(t.id)}
                      </Link>
                    </TableCell>
                    <TableCell className="font-mono text-xs text-muted-foreground">
                      {t.run_id ? shortTicketId(t.run_id) : "—"}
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
                    <TableCell className="text-xs text-muted-foreground whitespace-nowrap">
                      {formatWhen(t.created_at)}
                    </TableCell>
                    <TableCell className="text-xs text-muted-foreground whitespace-nowrap">
                      {formatWhen(t.processed_at)}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </div>
      </section>
    </div>
  );
}
