"use client";

import Link from "next/link";
import { CheckCircle2, AlertTriangle, Inbox, FolderOpen } from "lucide-react";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

export type QueueCounts = {
  needsResponse: number;
  open: number;
  closed: number;
  failed: number;
};

type Props = {
  counts: QueueCounts;
};

export function QueueSummary({ counts }: Props) {
  const items = [
    {
      key: "needs_response",
      label: "Needs first response",
      description: "Pending or processing",
      count: counts.needsResponse,
      href: "/workspace/tickets?queue=needs_response",
      icon: Inbox,
    },
    {
      key: "open",
      label: "Open",
      description: "Triage done, awaiting the team",
      count: counts.open,
      href: "/workspace/tickets?queue=open",
      icon: FolderOpen,
    },
    {
      key: "closed",
      label: "Closed",
      description: "Resolved in the workspace",
      count: counts.closed,
      href: "/workspace/tickets?queue=closed",
      icon: CheckCircle2,
    },
    {
      key: "failed",
      label: "Failed",
      description: "Needs attention",
      count: counts.failed,
      href: "/workspace/tickets?queue=failed",
      icon: AlertTriangle,
    },
  ] as const;

  return (
    <section className="space-y-3">
      <h2 className="text-sm font-medium text-muted-foreground uppercase tracking-wider">
        Queue overview
      </h2>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {items.map(({ key, label, description, count, href, icon: Icon }) => (
          <Link key={key} href={href} className="group">
            <Card className="shadow-none border transition-colors group-hover:border-foreground/20 h-full">
              <CardHeader className="pb-2">
                <div className="flex items-center justify-between gap-2">
                  <Icon className="h-4 w-4 text-muted-foreground" />
                  <span className="text-lg font-semibold tabular-nums">
                    {count}
                  </span>
                </div>
                <CardTitle className="text-sm">{label}</CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-xs text-muted-foreground">{description}</p>
              </CardContent>
            </Card>
          </Link>
        ))}
      </div>
    </section>
  );
}

export function aggregateQueueCounts(
  statuses: string[],
): QueueCounts {
  let needsResponse = 0;
  let open = 0;
  let closed = 0;
  let failed = 0;
  for (const s of statuses) {
    if (s === "pending" || s === "processing") needsResponse += 1;
    else if (s === "open") open += 1;
    else if (s === "closed") closed += 1;
    else if (s === "failed") failed += 1;
  }
  return { needsResponse, open, closed, failed };
}
