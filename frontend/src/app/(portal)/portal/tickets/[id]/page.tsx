"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { ArrowLeft, Loader2 } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { getTicket } from "@/lib/api";
import type { TicketDetailResponse } from "@/lib/types";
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

function formatWhen(iso: string | null) {
  if (!iso) return "—";
  try {
    return new Date(iso).toLocaleString();
  } catch {
    return iso;
  }
}

export default function PortalTicketDetailPage() {
  const params = useParams();
  const id = typeof params.id === "string" ? params.id : "";
  const { portalCustomerId } = usePortal();
  const [ticket, setTicket] = useState<TicketDetailResponse | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    if (!id) return;
    setLoading(true);
    setError(null);
    try {
      const data = await getTicket(id);
      setTicket(data);
    } catch {
      setTicket(null);
      setError("We couldn’t load this request.");
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    load();
  }, [load]);

  if (loading) {
    return (
      <div className="flex items-center gap-2 py-12 justify-center text-muted-foreground text-sm">
        <Loader2 className="h-4 w-4 animate-spin" />
        Loading…
      </div>
    );
  }

  if (error || !ticket) {
    return (
      <div className="space-y-4">
        <Link
          href={BASE}
          className={cn(
            buttonVariants({ variant: "ghost", size: "sm" }),
            "inline-flex",
          )}
        >
          <ArrowLeft className="mr-2 h-4 w-4" />
          Back to my tickets
        </Link>
        <p className="text-sm text-destructive">{error ?? "Not found."}</p>
      </div>
    );
  }

  const belongs =
    ticket.customer_id == null ||
    ticket.customer_id === portalCustomerId;

  if (!belongs) {
    return (
      <div className="space-y-4">
        <Link
          href={BASE}
          className={cn(
            buttonVariants({ variant: "ghost", size: "sm" }),
            "inline-flex",
          )}
        >
          <ArrowLeft className="mr-2 h-4 w-4" />
          Back to my tickets
        </Link>
        <p className="text-sm text-muted-foreground">
          This request isn’t linked to your current account. If you need help, contact
          support or check your customer ID in the header.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-6 max-w-3xl">
      <div>
        <Link
          href={BASE}
          className={cn(
            buttonVariants({ variant: "ghost", size: "sm" }),
            "mb-2 -ml-2 inline-flex",
          )}
        >
          <ArrowLeft className="mr-2 h-4 w-4" />
          Back to my tickets
        </Link>
        <h1 className="text-2xl font-semibold tracking-tight">
          {ticket.subject?.trim() || "Your request"}
        </h1>
        <div className="flex flex-wrap items-center gap-2 mt-2 text-sm">
          <Badge variant={statusBadgeVariant(ticket.status)}>
            {statusLabel(ticket.status)}
          </Badge>
        </div>
      </div>

      <Card className="shadow-none border">
        <CardHeader className="pb-2">
          <CardTitle className="text-sm">What you told us</CardTitle>
        </CardHeader>
        <CardContent>
          <p className="text-sm whitespace-pre-wrap text-foreground/90">
            {ticket.body}
          </p>
        </CardContent>
      </Card>

      {ticket.summary && (
        <Card className="shadow-none border">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm">Summary for you</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-sm text-foreground/90">{ticket.summary}</p>
          </CardContent>
        </Card>
      )}

      <p className="text-xs text-muted-foreground">
        Submitted {formatWhen(ticket.created_at)}
        {ticket.processed_at && (
          <> · Last updated {formatWhen(ticket.processed_at)}</>
        )}
        {ticket.closed_at && (
          <> · Resolved {formatWhen(ticket.closed_at)}</>
        )}
      </p>
    </div>
  );
}
