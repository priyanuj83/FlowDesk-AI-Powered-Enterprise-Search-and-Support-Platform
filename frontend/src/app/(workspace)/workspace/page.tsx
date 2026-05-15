"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  BookOpen,
  Bot,
  FileText,
  FlaskConical,
  CircleHelp,
  Ticket,
} from "lucide-react";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { KnowledgeCoverage } from "@/components/collab/knowledge-coverage";
import {
  aggregateQueueCounts,
  QueueSummary,
} from "@/components/collab/queue-summary";
import { SystemHealthCollapsed } from "@/components/collab/system-health-collapsed";
import { getDocuments, getHealth, getTickets } from "@/lib/api";
import type { DocumentResponse, HealthResponse, TicketListItem } from "@/lib/types";
import { shortTicketId } from "@/lib/ticket-display";

const W = "/workspace";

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

function formatWhen(iso: string) {
  try {
    return new Date(iso).toLocaleString();
  } catch {
    return iso;
  }
}

export default function WorkspaceDashboardPage() {
  const [health, setHealth] = useState<HealthResponse | null>(null);
  const [docCount, setDocCount] = useState<number | null>(null);
  const [documents, setDocuments] = useState<DocumentResponse[] | null>(null);
  const [tickets, setTickets] = useState<TicketListItem[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Promise.allSettled([
      getHealth(),
      getDocuments(),
      getTickets(100, 0),
    ]).then(([h, d, t]) => {
      if (h.status === "fulfilled") setHealth(h.value);
      if (d.status === "fulfilled") {
        setDocCount(d.value.total);
        setDocuments(d.value.documents);
      }
      if (t.status === "fulfilled") setTickets(t.value.tickets);
      setLoading(false);
    });
  }, []);

  const queueCounts = aggregateQueueCounts(tickets.map((x) => x.status));
  const recentTickets = useMemo(() => tickets.slice(0, 8), [tickets]);
  const failedCount = useMemo(
    () => tickets.filter((x) => x.status === "failed").length,
    [tickets],
  );
  const processingCount = useMemo(
    () =>
      tickets.filter(
        (x) => x.status === "pending" || x.status === "processing",
      ).length,
    [tickets],
  );

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Overview</h1>
        <p className="text-sm text-muted-foreground mt-1">
          Monitor intake, knowledge coverage, and pipeline health.
        </p>
      </div>

      <QueueSummary counts={queueCounts} />

      {(failedCount > 0 || processingCount > 0) && (
        <p className="text-xs text-muted-foreground">
          {processingCount > 0 ? (
            <span>
              <Badge variant="secondary" className="mr-2 align-middle">
                {processingCount} processing / pending
              </Badge>
            </span>
          ) : null}
          {failedCount > 0 ? (
            <span>
              <Badge variant="destructive" className="mr-2 align-middle">
                {failedCount} failed
              </Badge>
            </span>
          ) : null}
          <Link
            href={`${W}/tickets`}
            className="text-foreground underline underline-offset-4"
          >
            View tickets
          </Link>
        </p>
      )}

      <section className="space-y-3">
        <div className="flex flex-wrap items-end justify-between gap-2">
          <h2 className="text-sm font-medium text-muted-foreground uppercase tracking-wider">
            Recent intake
          </h2>
          <Link
            href={`${W}/tickets`}
            className="text-xs text-foreground underline underline-offset-4"
          >
            All tickets
          </Link>
        </div>
        {loading ? (
          <p className="text-sm text-muted-foreground py-4">Loading…</p>
        ) : recentTickets.length === 0 ? (
          <p className="text-sm text-muted-foreground py-2">
            No tickets yet. Customers submit via the{" "}
            <Link
              href="/portal"
              className="text-foreground underline underline-offset-4"
            >
              Support portal
            </Link>
            . Then triage in{" "}
            <Link
              href={`${W}/copilot`}
              className="text-foreground underline underline-offset-4"
            >
              Copilot
            </Link>{" "}
            or open the{" "}
            <Link
              href={`${W}/tickets`}
              className="text-foreground underline underline-offset-4"
            >
              ticket queue
            </Link>
            .
          </p>
        ) : (
          <div className="rounded-lg border overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Ticket</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Created</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {recentTickets.map((t) => (
                  <TableRow key={t.id}>
                    <TableCell>
                      <Link
                        href={`${W}/tickets/${t.id}`}
                        className="font-mono text-sm hover:underline"
                      >
                        {shortTicketId(t.id)}
                      </Link>
                    </TableCell>
                    <TableCell>
                      <Badge variant={statusBadgeVariant(t.status)}>
                        {statusDisplay(t.status)}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-xs text-muted-foreground whitespace-nowrap">
                      {formatWhen(t.created_at)}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        )}
      </section>

      <section className="space-y-3">
        <h2 className="text-sm font-medium text-muted-foreground uppercase tracking-wider">
          Triage Copilot
        </h2>
        <div className="grid gap-4 sm:grid-cols-3">
          <QuickCard
            href={`${W}/copilot`}
            icon={Bot}
            title="Support Copilot"
            description="Ticket workflows, pipeline, and triage shortcuts"
          />
          <QuickCard
            href={`${W}/tickets`}
            icon={Ticket}
            title="Tickets"
            description="Queues and full pipeline output per ticket"
          />
          <QuickCard
            href={`${W}/pipeline`}
            icon={FlaskConical}
            title="Pipeline"
            description="Recent runs and status per ticket"
          />
        </div>
      </section>

      <section className="space-y-3">
        <h2 className="text-sm font-medium text-muted-foreground uppercase tracking-wider">
          Knowledge
        </h2>
        <div className="grid gap-4 sm:grid-cols-2">
          <QuickCard
            href={`${W}/documents`}
            icon={FileText}
            title="Knowledge base"
            description={
              docCount !== null
                ? `${docCount} document${docCount !== 1 ? "s" : ""} indexed`
                : "Upload and manage documents for RAG"
            }
          />
          <QuickCard
            href="/portal/help"
            icon={CircleHelp}
            title="Help center (customers)"
            description="Self-serve answers with citations—the same experience as the support portal"
          />
        </div>
        <p className="text-xs text-muted-foreground max-w-2xl">
          Internal grounded Q&amp;A over indexed docs (including support playbooks):{" "}
          <Link
            href={`${W}/qa`}
            className="text-foreground underline underline-offset-4"
          >
            Internal Q&amp;A
          </Link>
        </p>
      </section>

      <section className="space-y-3">
        <div className="flex flex-wrap items-end justify-between gap-2">
          <h2 className="text-sm font-medium text-muted-foreground uppercase tracking-wider">
            Automation & playbooks
          </h2>
          <Link
            href={`${W}/playbooks`}
            className="text-xs text-foreground underline underline-offset-4"
          >
            All playbooks
          </Link>
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <QuickCard
            href={`${W}/pipeline`}
            icon={FlaskConical}
            title="Pipeline"
            description="Recent runs and correlation IDs"
          />
          <QuickCard
            href={`${W}/playbooks`}
            icon={BookOpen}
            title="Playbooks"
            description="Shortcuts to common support workflows"
          />
        </div>
      </section>

      <KnowledgeCoverage
        total={docCount}
        documents={documents}
        loading={loading}
      />

      <section className="space-y-3">
        <div className="flex flex-wrap items-end justify-between gap-2">
          <h2 className="text-sm font-medium text-muted-foreground uppercase tracking-wider">
            Ticket pipeline health
          </h2>
          <Link
            href={`${W}/health`}
            className="text-xs text-foreground underline underline-offset-4"
          >
            View details
          </Link>
        </div>
        <SystemHealthCollapsed loading={loading} health={health} />
      </section>

      <p className="text-xs text-muted-foreground border-l-2 border-border pl-3">
        Demo console: exports and access can be audited per deployment. Connect
        identity, SSO, and retention policies in production.
      </p>
    </div>
  );
}

function QuickCard({
  href,
  icon: Icon,
  title,
  description,
}: {
  href: string;
  icon: React.ComponentType<{ className?: string }>;
  title: string;
  description: string;
}) {
  return (
    <Link href={href} className="group">
      <Card className="shadow-none border transition-colors group-hover:border-foreground/20 h-full">
        <CardHeader className="pb-2">
          <Icon className="h-5 w-5 text-muted-foreground mb-1" />
          <CardTitle className="text-sm">{title}</CardTitle>
        </CardHeader>
        <CardContent>
          <CardDescription className="text-xs">{description}</CardDescription>
        </CardContent>
      </Card>
    </Link>
  );
}
