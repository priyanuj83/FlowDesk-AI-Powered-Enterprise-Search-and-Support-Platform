"use client";

import Link from "next/link";
import { ArrowRight, Bot, FlaskConical, Ticket } from "lucide-react";
import { shortTicketId } from "@/lib/ticket-display";

type Props = {
  latestTicketId: string | null;
};

export function CopilotSuggestions({ latestTicketId }: Props) {
  const items = [
    {
      title: "Triage Copilot",
      description:
        "Prioritized tickets, disposition hints, and links to full pipeline output.",
      href: "/workspace/copilot",
      icon: Bot,
    },
    {
      title: latestTicketId
        ? `Review ticket ${shortTicketId(latestTicketId)}`
        : "Review customer tickets",
      description: latestTicketId
        ? "Open the latest ticket for full pipeline results."
        : "Open the queue for triage when tickets arrive from the portal.",
      href: latestTicketId
        ? `/workspace/tickets/${latestTicketId}`
        : "/workspace/tickets",
      icon: Ticket,
    },
    {
      title: "Pipeline activity",
      description: "Recent runs and run IDs per ticket.",
      href: "/workspace/pipeline",
      icon: FlaskConical,
    },
  ];

  return (
    <section className="space-y-3">
      <h2 className="text-sm font-medium text-muted-foreground uppercase tracking-wider">
        Copilot actions
      </h2>
      <ul className="rounded-lg border divide-y">
        {items.map(({ title, description, href, icon: Icon }) => (
          <li key={title}>
            <Link
              href={href}
              className="flex items-start gap-3 px-4 py-3 hover:bg-muted/40 transition-colors group"
            >
              <Icon className="h-4 w-4 text-muted-foreground mt-0.5 shrink-0" />
              <div className="min-w-0 flex-1">
                <p className="text-sm font-medium group-hover:underline underline-offset-4">
                  {title}
                </p>
                <p className="text-xs text-muted-foreground mt-0.5">
                  {description}
                </p>
              </div>
              <ArrowRight className="h-4 w-4 text-muted-foreground shrink-0 mt-1 opacity-0 group-hover:opacity-100 transition-opacity" />
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
