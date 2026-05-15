"use client";

import type { ActivityItem } from "@/lib/collab-types";
import type { TicketListItem } from "@/lib/types";
import { shortTicketId } from "@/lib/ticket-display";

export type TicketActivityLine = {
  id: string;
  message: string;
  at: string;
};

type Props = {
  localActivity: ActivityItem[];
  tickets: TicketListItem[];
  maxItems?: number;
};

function safeRelative(iso: string) {
  try {
    const d = new Date(iso);
    const diff = Date.now() - d.getTime();
    const sec = Math.floor(diff / 1000);
    if (sec < 60) return "just now";
    const min = Math.floor(sec / 60);
    if (min < 60) return `${min}m ago`;
    const hr = Math.floor(min / 60);
    if (hr < 48) return `${hr}h ago`;
    const day = Math.floor(hr / 24);
    return `${day}d ago`;
  } catch {
    return iso;
  }
}

export function ActivityFeed({
  localActivity,
  tickets,
  maxItems = 8,
}: Props) {
  const ticketLines: TicketActivityLine[] = tickets.slice(0, 6).map((t) => ({
    id: `t-${t.id}`,
    message: `Ticket ${shortTicketId(t.id)} — ${t.status}${
      t.subject?.trim() ? ` · ${t.subject.trim().slice(0, 48)}` : ""
    }`,
    at: t.processed_at ?? t.created_at,
  }));

  const merged: { id: string; message: string; at: string; source: "local" | "ticket" }[] = [
    ...localActivity.map((a) => ({
      id: a.id,
      message: a.message,
      at: a.at,
      source: "local" as const,
    })),
    ...ticketLines.map((l) => ({
      id: l.id,
      message: l.message,
      at: l.at,
      source: "ticket" as const,
    })),
  ];

  merged.sort(
    (a, b) => new Date(b.at).getTime() - new Date(a.at).getTime(),
  );

  const rows = merged.slice(0, maxItems);

  return (
    <section className="space-y-3">
      <h2 className="text-sm font-medium text-muted-foreground uppercase tracking-wider">
        Activity
      </h2>
      {rows.length === 0 ? (
        <p className="text-sm text-muted-foreground rounded-lg border border-dashed p-6 text-center">
          No activity yet. Add tasks or process a ticket to see updates here.
        </p>
      ) : (
        <ul className="rounded-lg border divide-y text-sm max-h-[280px] overflow-y-auto">
          {rows.map((r) => (
            <li
              key={r.id}
              className="flex gap-3 px-3 py-2.5 items-start"
            >
              <span className="text-[11px] text-muted-foreground whitespace-nowrap shrink-0 pt-0.5">
                {safeRelative(r.at)}
              </span>
              <span className="text-foreground/90 min-w-0">{r.message}</span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
