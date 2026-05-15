"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { ArrowLeft, Loader2 } from "lucide-react";
import { Button, buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
import { Textarea } from "@/components/ui/textarea";
import { toast } from "sonner";
import { getTicket, patchTicket } from "@/lib/api";
import type { TicketDetailResponse } from "@/lib/types";
import {
  formatQueuePriority,
  queuePriorityBadgeVariant,
} from "@/lib/priority";
import { ExtractedFieldsCard } from "@/components/tickets/extracted-fields-card";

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

function formatWhen(iso: string | null) {
  if (!iso) return "—";
  try {
    return new Date(iso).toLocaleString();
  } catch {
    return iso;
  }
}

export default function WorkspaceTicketDetailPage() {
  const params = useParams();
  const id = typeof params.id === "string" ? params.id : "";
  const [ticket, setTicket] = useState<TicketDetailResponse | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [closeNotes, setCloseNotes] = useState("");
  const [closing, setClosing] = useState(false);

  const load = useCallback(async () => {
    if (!id) return;
    setLoading(true);
    setError(null);
    try {
      const data = await getTicket(id);
      setTicket(data);
    } catch {
      setTicket(null);
      setError("Ticket not found or failed to load.");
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
        Loading ticket…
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
          Back to tickets
        </Link>
        <p className="text-sm text-destructive">{error ?? "Not found."}</p>
      </div>
    );
  }

  const impact =
    ticket.extracted_fields &&
    typeof ticket.extracted_fields.urgency === "string"
      ? ticket.extracted_fields.urgency
      : null;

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
          Back to tickets
        </Link>
        <h1 className="text-2xl font-semibold tracking-tight">
          {ticket.subject?.trim() || "Ticket"}
        </h1>
        <div className="flex flex-wrap items-center gap-2 mt-2 text-sm">
          <span className="text-muted-foreground">Customer ID:</span>
          <span className="font-medium">
            {ticket.customer_id ?? "—"}
          </span>
          <Separator orientation="vertical" className="h-4" />
          <Badge variant={statusBadgeVariant(ticket.status)}>
            {statusDisplay(ticket.status)}
          </Badge>
        </div>
      </div>

      <Card className="shadow-none border">
        <CardHeader className="pb-2">
          <CardTitle className="text-sm">Issue</CardTitle>
        </CardHeader>
        <CardContent>
          <p className="text-sm whitespace-pre-wrap text-foreground/90">
            {ticket.body}
          </p>
        </CardContent>
      </Card>

      <div className="grid gap-4 sm:grid-cols-2">
        <Card className="shadow-none border">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm">Queue priority</CardTitle>
          </CardHeader>
          <CardContent>
            <Badge variant={queuePriorityBadgeVariant(ticket.priority)}>
              {formatQueuePriority(ticket.priority)}
            </Badge>
          </CardContent>
        </Card>
        <Card className="shadow-none border">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm">Impact (extracted)</CardTitle>
          </CardHeader>
          <CardContent>
            {impact ? (
              <Badge variant="outline" className="capitalize">
                {impact}
              </Badge>
            ) : (
              <span className="text-sm text-muted-foreground">—</span>
            )}
          </CardContent>
        </Card>
      </div>

      <Card className="shadow-none border">
        <CardHeader className="pb-2">
          <CardTitle className="text-sm">Routing and classification</CardTitle>
        </CardHeader>
        <CardContent className="space-y-2 text-sm">
          <div>
            <span className="text-muted-foreground">Team: </span>
            {ticket.routed_team ?? "—"}
          </div>
          <div>
            <span className="text-muted-foreground">Category: </span>
            {ticket.category ?? "—"}
            {ticket.category_confidence != null && (
              <span className="text-muted-foreground">
                {" "}
                ({(ticket.category_confidence * 100).toFixed(0)}%)
              </span>
            )}
          </div>
          <div>
            <span className="text-muted-foreground">Escalation: </span>
            {ticket.escalation_needed === true
              ? "Yes"
              : ticket.escalation_needed === false
                ? "No"
                : "—"}
          </div>
        </CardContent>
      </Card>

      {ticket.resolution_notes && (
        <Card className="shadow-none border">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm">Resolution notes</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-sm whitespace-pre-wrap text-foreground/90">
              {ticket.resolution_notes}
            </p>
          </CardContent>
        </Card>
      )}

      {ticket.summary && (
        <Card className="shadow-none border">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm">Summary</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-sm text-foreground/90">{ticket.summary}</p>
          </CardContent>
        </Card>
      )}

      {ticket.extracted_fields &&
        Object.keys(ticket.extracted_fields).length > 0 && (
          <ExtractedFieldsCard fields={ticket.extracted_fields} />
        )}

      {ticket.status === "open" && (
        <Card className="shadow-none border">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm">Close ticket</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <p className="text-xs text-muted-foreground">
              When the owning team has resolved this case, close it here. This
              moves the ticket to the Closed list.
            </p>
            <Textarea
              value={closeNotes}
              onChange={(e) => setCloseNotes(e.target.value)}
              placeholder="Resolution notes (optional)"
              rows={3}
              disabled={closing}
              className="text-sm resize-y min-h-[80px]"
            />
            <Button
              type="button"
              disabled={closing}
              onClick={async () => {
                setClosing(true);
                try {
                  const updated = await patchTicket(id, {
                    status: "closed",
                    resolution_notes: closeNotes.trim() || undefined,
                  });
                  setTicket(updated);
                  setCloseNotes("");
                  toast.success("Ticket closed");
                } catch (e) {
                  toast.error(
                    e instanceof Error ? e.message : "Could not close ticket",
                  );
                } finally {
                  setClosing(false);
                }
              }}
            >
              {closing ? (
                <Loader2 className="h-4 w-4 animate-spin mr-2" />
              ) : null}
              Close ticket
            </Button>
          </CardContent>
        </Card>
      )}

      <p className="text-xs text-muted-foreground">
        Created {formatWhen(ticket.created_at)}
        {ticket.processed_at && (
          <> · Processed {formatWhen(ticket.processed_at)}</>
        )}
        {ticket.closed_at && (
          <> · Closed {formatWhen(ticket.closed_at)}</>
        )}
      </p>
    </div>
  );
}
