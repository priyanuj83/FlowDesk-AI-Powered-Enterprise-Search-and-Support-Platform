"use client";

import { Suspense, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { ArrowLeft, Loader2 } from "lucide-react";
import { Button, buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { TicketForm } from "@/components/tickets/ticket-form";
import { processTicket } from "@/lib/api";
import type { TicketProcessResponse, TicketRequest } from "@/lib/types";
import { toast } from "sonner";
import { usePortal } from "@/contexts/portal-context";

const BASE = "/portal/tickets";

function PortalNewTicketInner() {
  const searchParams = useSearchParams();
  const { portalCustomerId } = usePortal();
  const [result, setResult] = useState<TicketProcessResponse | null>(null);
  const [loading, setLoading] = useState(false);

  const initialSubject = searchParams.get("subject");
  const initialBody = searchParams.get("body");

  const handleSubmit = async (req: TicketRequest) => {
    setLoading(true);
    setResult(null);
    try {
      const res = await processTicket(req);
      setResult(res);
      toast.success("Request received");
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : "Something went wrong");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-6">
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
        <h1 className="text-2xl font-semibold tracking-tight">Submit a request</h1>
        <p className="text-sm text-muted-foreground mt-1">
          Describe your issue. Our team will review it and get back to you.
        </p>
      </div>

      <TicketForm
        key={searchParams.toString()}
        variant="portal"
        fixedCustomerId={portalCustomerId}
        onSubmit={handleSubmit}
        loading={loading}
        initialSubject={initialSubject}
        initialBody={initialBody}
      >
        <Button type="submit" disabled={loading}>
          {loading ? (
            <Loader2 className="mr-2 h-4 w-4 animate-spin" />
          ) : null}
          Submit request
        </Button>
      </TicketForm>

      {result && (
        <div className="rounded-lg border p-5 space-y-3">
          <p className="text-sm font-medium">We’ve received your request</p>
          <p className="text-sm text-muted-foreground">
            You can track status anytime from My tickets.
          </p>
          <div className="flex flex-wrap gap-2">
            <Link
              href={`${BASE}/${result.ticket_id}`}
              className={cn(buttonVariants({ variant: "default" }), "inline-flex")}
            >
              View request
            </Link>
            <Link
              href={BASE}
              className={cn(buttonVariants({ variant: "outline" }), "inline-flex")}
            >
              Back to list
            </Link>
          </div>
        </div>
      )}
    </div>
  );
}

export default function PortalNewTicketPage() {
  return (
    <Suspense
      fallback={
        <div className="flex items-center gap-2 text-sm text-muted-foreground py-8">
          <Loader2 className="h-4 w-4 animate-spin" />
          Loading form…
        </div>
      }
    >
      <PortalNewTicketInner />
    </Suspense>
  );
}
