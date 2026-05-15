"use client";

import Link from "next/link";
import { Ticket, Zap } from "lucide-react";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

const PLAYBOOKS = [
  {
    title: "P1 incident",
    description:
      "Triage urgent items in the needs-response queue.",
    href: "/workspace/tickets?queue=needs_response",
    icon: Zap,
  },
  {
    title: "Refund request",
    description:
      "Review billing-related tickets in the queue.",
    href: "/workspace/tickets",
    icon: Ticket,
  },
] as const;

export function PlaybooksRow() {
  return (
    <section className="space-y-3">
      <h2 className="text-sm font-medium text-muted-foreground uppercase tracking-wider">
        Playbooks
      </h2>
      <div className="grid gap-4 sm:grid-cols-2">
        {PLAYBOOKS.map(({ title, description, href, icon: Icon }) => (
          <Link key={title} href={href} className="group">
            <Card className="shadow-none border h-full transition-colors group-hover:border-foreground/20">
              <CardHeader className="pb-2">
                <Icon className="h-5 w-5 text-muted-foreground mb-1" />
                <CardTitle className="text-sm">{title}</CardTitle>
              </CardHeader>
              <CardContent>
                <CardDescription className="text-xs">{description}</CardDescription>
              </CardContent>
            </Card>
          </Link>
        ))}
      </div>
    </section>
  );
}
