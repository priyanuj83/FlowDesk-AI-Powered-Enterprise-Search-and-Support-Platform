"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  BookOpen,
  HelpCircle,
  Loader2,
  PlusCircle,
  Ticket,
} from "lucide-react";
import {
  Card,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { usePortal } from "@/contexts/portal-context";
import { getTickets } from "@/lib/api";
import type { TicketListItem } from "@/lib/types";
import { shortTicketId } from "@/lib/ticket-display";

export default function PortalHomePage() {
  const { hydrated, portalCustomerId } = usePortal();
  const [recent, setRecent] = useState<TicketListItem[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!hydrated) return;
    let cancelled = false;
    queueMicrotask(() => {
      if (!cancelled) setLoading(true);
    });
    getTickets(8, 0, { customerId: portalCustomerId })
      .then((data) => {
        if (!cancelled) setRecent(data.tickets);
      })
      .catch(() => {
        if (!cancelled) setRecent([]);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [hydrated, portalCustomerId]);

  return (
    <div className="space-y-10">
      <div className="space-y-2">
        <h1 className="text-2xl font-semibold tracking-tight">
          How can we help?
        </h1>
        <p className="text-sm text-muted-foreground max-w-xl">
          Submit a request, track status, or search help articles. This portal is
          for customers and end users—not internal tools.
        </p>
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        <Link href="/portal/tickets/new" className="group">
          <Card className="shadow-none border h-full transition-colors group-hover:border-foreground/20">
            <CardHeader>
              <PlusCircle className="h-5 w-5 text-muted-foreground mb-1" />
              <CardTitle className="text-base">Submit a ticket</CardTitle>
              <CardDescription>
                Tell us what’s wrong and we’ll route it to the right team.
              </CardDescription>
            </CardHeader>
          </Card>
        </Link>
        <Link href="/portal/tickets" className="group">
          <Card className="shadow-none border h-full transition-colors group-hover:border-foreground/20">
            <CardHeader>
              <Ticket className="h-5 w-5 text-muted-foreground mb-1" />
              <CardTitle className="text-base">My tickets</CardTitle>
              <CardDescription>
                See updates on requests you’ve already submitted.
              </CardDescription>
            </CardHeader>
          </Card>
        </Link>
        <Link href="/portal/help" className="group">
          <Card className="shadow-none border h-full transition-colors group-hover:border-foreground/20">
            <CardHeader>
              <BookOpen className="h-5 w-5 text-muted-foreground mb-1" />
              <CardTitle className="text-base">Help center</CardTitle>
              <CardDescription>
                Search answers from our documentation and guides.
              </CardDescription>
            </CardHeader>
          </Card>
        </Link>
      </div>

      <section className="space-y-3">
        <div className="flex items-center gap-2">
          <h2 className="text-sm font-medium text-muted-foreground uppercase tracking-wider">
            Recent requests
          </h2>
          <span title="Scoped to your simulated customer ID">
            <HelpCircle className="h-3.5 w-3.5 text-muted-foreground" aria-hidden />
          </span>
        </div>
        {!hydrated || loading ? (
          <div className="flex items-center gap-2 text-sm text-muted-foreground py-6">
            <Loader2 className="h-4 w-4 animate-spin" />
            Loading…
          </div>
        ) : recent.length === 0 ? (
          <p className="text-sm text-muted-foreground rounded-lg border border-dashed p-6 text-center">
            No tickets yet for this account.{" "}
            <Link href="/portal/tickets/new" className="text-primary underline-offset-4 hover:underline">
              Submit your first request
            </Link>
            .
          </p>
        ) : (
          <ul className="rounded-lg border divide-y text-sm">
            {recent.map((t) => (
              <li key={t.id}>
                <Link
                  href={`/portal/tickets/${t.id}`}
                  className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 hover:bg-muted/40 transition-colors"
                >
                  <span className="font-mono text-xs">{shortTicketId(t.id)}</span>
                  <span className="text-muted-foreground truncate flex-1 min-w-0">
                    {t.subject?.trim() || "(no subject)"}
                  </span>
                  <span className="text-xs capitalize shrink-0">{t.status}</span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>

      <div className="flex flex-wrap gap-2">
        <Link
          href="/portal/tickets/new"
          className={cn(buttonVariants(), "inline-flex")}
        >
          Submit a ticket
        </Link>
        <Link
          href="/portal/contact"
          className={cn(buttonVariants({ variant: "outline" }), "inline-flex")}
        >
          Contact options
        </Link>
      </div>
    </div>
  );
}
