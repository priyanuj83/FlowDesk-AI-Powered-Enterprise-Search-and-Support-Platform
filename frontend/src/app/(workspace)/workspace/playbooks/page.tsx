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
      "Triage urgent items in the needs-response queue: review priority, route, and similar cases.",
    href: "/workspace/tickets?queue=needs_response",
    icon: Zap,
  },
  {
    title: "Refund request",
    description:
      "Open the ticket queue for billing-related work; use Knowledge assistant for policy citations when needed.",
    href: "/workspace/tickets",
    icon: Ticket,
  },
] as const;

export default function WorkspacePlaybooksPage() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Playbooks</h1>
        <p className="text-sm text-muted-foreground mt-1">
          Shortcuts to common support workflows (demo). Intake happens in the
          Support portal; triage happens here.
        </p>
      </div>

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
    </div>
  );
}
