"use client";

import {
  Suspense,
  useCallback,
  useEffect,
  useState,
} from "react";
import Link from "next/link";
import { Loader2, Plus } from "lucide-react";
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
import { shortTicketId } from "@/lib/ticket-display";
import { usePortal } from "@/contexts/portal-context";

const BASE = "/portal/tickets";

function statusLabel(status: string) {
  switch (status) {
    case "open":
      return "With our team";
    case "closed":
      return "Resolved";
    case "processing":
    case "pending":
      return "In progress";
    case "failed":
      return "Needs attention";
    default:
      return status;
  }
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

function formatWhen(iso: string) {
  try {
    return new Date(iso).toLocaleString();
  } catch {
    return iso;
  }
}

function PortalTicketsInner() {
  const { hydrated, portalCustomerId } = usePortal();
  const [tickets, setTickets] = useState<TicketListItem[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    try {
      const data = await getTickets(100, 0, { customerId: portalCustomerId });
      setTickets(data.tickets);
      setTotal(data.total);
    } catch {
      setTickets([]);
      setTotal(0);
    } finally {
      setLoading(false);
    }
  }, [portalCustomerId]);

  useEffect(() => {
    if (!hydrated) return;
    load();
  }, [hydrated, load]);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">My tickets</h1>
          <p className="text-sm text-muted-foreground mt-1">
            Requests you submitted under your account.
          </p>
        </div>
        <Link
          href={`${BASE}/new`}
          className={cn(buttonVariants(), "inline-flex")}
        >
          <Plus className="mr-2 h-4 w-4" />
          New request
        </Link>
      </div>

      {loading ? (
        <div className="flex items-center gap-2 py-8 justify-center text-muted-foreground text-sm">
          <Loader2 className="h-4 w-4 animate-spin" />
          Loading tickets…
        </div>
      ) : tickets.length === 0 ? (
        <div className="rounded-lg border border-dashed p-8 text-center text-sm text-muted-foreground">
          <p>No requests yet.</p>
          <Link
            href={`${BASE}/new`}
            className={cn(buttonVariants({ variant: "secondary" }), "mt-4 inline-flex")}
          >
            Submit a request
          </Link>
        </div>
      ) : (
        <div className="rounded-md border">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Reference</TableHead>
                <TableHead>Subject</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="hidden md:table-cell">Submitted</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {tickets.map((t) => (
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
                  <TableCell className="max-w-[280px] truncate">
                    <Link
                      href={`${BASE}/${t.id}`}
                      className="hover:underline"
                    >
                      {t.subject?.trim() || "(no subject)"}
                    </Link>
                  </TableCell>
                  <TableCell>
                    <Badge variant={statusBadgeVariant(t.status)}>
                      {statusLabel(t.status)}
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
            {total} request(s) for your account
          </p>
        </div>
      )}
    </div>
  );
}

export default function PortalTicketsPage() {
  return (
    <Suspense
      fallback={
        <div className="flex items-center gap-2 py-12 justify-center text-muted-foreground text-sm">
          <Loader2 className="h-4 w-4 animate-spin" />
          Loading…
        </div>
      }
    >
      <PortalTicketsInner />
    </Suspense>
  );
}
