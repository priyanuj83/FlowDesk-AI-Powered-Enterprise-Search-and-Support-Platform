"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { AUTOMATION_RUNS } from "@/lib/product-demo-data";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { IntegrationHealthBadge } from "@/components/product/integration-health-badge";
import { IntegrationLogo } from "@/components/product/integration-logo";
import { CreateWorkspaceDialog } from "@/components/product/create-workspace-dialog";
import { CreateTaskDialog } from "@/components/product/create-task-dialog";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { useProductDemo } from "@/contexts/product-demo-context";

const STATUS_LABEL: Record<string, string> = {
  todo: "To do",
  in_progress: "In progress",
  done: "Done",
  blocked: "Blocked",
};

export default function ProductHomePage() {
  const { currentWorkspace, tasks, integrations } = useProductDemo();
  const [workspaceOpen, setWorkspaceOpen] = useState(false);
  const [taskOpen, setTaskOpen] = useState(false);

  const ws = currentWorkspace;
  const recentTasks = useMemo(() => {
    if (!ws) return [];
    return tasks.filter((t) => t.workspaceId === ws.id).slice(-4).reverse();
  }, [tasks, ws]);

  const recentRuns = AUTOMATION_RUNS.slice(0, 3);

  if (!ws) {
    return (
      <p className="text-sm text-muted-foreground">
        No workspace selected. Open{" "}
        <Link href="/app/workspaces" className="text-primary underline">
          Workspaces
        </Link>{" "}
        to continue.
      </p>
    );
  }

  return (
    <div className="space-y-10">
      <CreateWorkspaceDialog open={workspaceOpen} onOpenChange={setWorkspaceOpen} />
      <CreateTaskDialog open={taskOpen} onOpenChange={setTaskOpen} />

      <div className="space-y-2">
        <h1 className="text-2xl font-semibold tracking-tight">
          Welcome back, Riley
        </h1>
        <p className="text-sm text-muted-foreground max-w-2xl">
          You’re in{" "}
          <span className="text-foreground font-medium">{ws.name}</span>. Here’s
          a snapshot of projects, tasks, automations, and integrations.
        </p>
      </div>

      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          className={cn(buttonVariants(), "inline-flex")}
          onClick={() => setWorkspaceOpen(true)}
        >
          Create workspace
        </button>
        <button
          type="button"
          className={cn(buttonVariants({ variant: "secondary" }), "inline-flex")}
          onClick={() => setTaskOpen(true)}
        >
          New task
        </button>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <Card className="shadow-none border lg:col-span-2">
          <CardHeader>
            <CardTitle className="text-base">Active workspace</CardTitle>
            <CardDescription>
              {ws.members.length} members · {ws.projects.length} projects
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            <div className="flex flex-wrap gap-2">
              {ws.projects.map((p) => (
                <span
                  key={p.id}
                  className="inline-flex items-center rounded-md border px-2.5 py-1 text-xs font-medium"
                >
                  {p.name}
                  <span className="text-muted-foreground ml-1">
                    ({p.taskCount} tasks)
                  </span>
                </span>
              ))}
            </div>
            <Link
              href="/app/workspaces"
              className={cn(
                buttonVariants({ variant: "outline", size: "sm" }),
                "inline-flex w-fit",
              )}
            >
              View workspaces
            </Link>
          </CardContent>
        </Card>

        <Card className="shadow-none border">
          <CardHeader>
            <CardTitle className="text-base">Integration health</CardTitle>
            <CardDescription>Customer-facing connectors</CardDescription>
          </CardHeader>
          <CardContent className="space-y-2">
            {integrations.map((i) => (
              <div
                key={i.id}
                className="flex items-center justify-between gap-2 text-sm"
              >
                <span className="flex min-w-0 items-center gap-2">
                  <IntegrationLogo integrationId={i.id} size="sm" />
                  <span className="truncate font-medium">{i.name}</span>
                </span>
                <IntegrationHealthBadge health={i.health} />
              </div>
            ))}
            <Link
              href="/app/integrations"
              className={cn(
                buttonVariants({ variant: "link" }),
                "h-auto p-0 text-sm",
              )}
            >
              Manage integrations
            </Link>
          </CardContent>
        </Card>
      </div>

      <section className="space-y-3">
        <h2 className="text-sm font-medium text-muted-foreground uppercase tracking-wider">
          Recent tasks
        </h2>
        {recentTasks.length === 0 ? (
          <p className="text-sm text-muted-foreground rounded-lg border border-dashed p-6">
            No tasks in this workspace yet.{" "}
            <button
              type="button"
              className="text-primary underline"
              onClick={() => setTaskOpen(true)}
            >
              Create a task
            </button>
            .
          </p>
        ) : (
          <ul className="rounded-lg border divide-y text-sm">
            {recentTasks.map((t) => (
              <li
                key={t.id}
                className="flex flex-wrap items-center justify-between gap-2 px-4 py-3"
              >
                <span className="min-w-0 flex-1">{t.title}</span>
                <div className="flex items-center gap-2 shrink-0 flex-wrap">
                  <Badge variant="outline" className="text-[10px] capitalize">
                    {t.priority}
                  </Badge>
                  <Badge variant="secondary">{STATUS_LABEL[t.status]}</Badge>
                  {t.dueLabel && (
                    <span className="text-xs text-muted-foreground">
                      Due {t.dueLabel}
                    </span>
                  )}
                </div>
              </li>
            ))}
          </ul>
        )}
        <Link
          href="/app/tasks"
          className={cn(buttonVariants({ variant: "outline", size: "sm" }))}
        >
          All tasks
        </Link>
      </section>

      <section className="space-y-3">
        <h2 className="text-sm font-medium text-muted-foreground uppercase tracking-wider">
          Automation activity
        </h2>
        <ul className="rounded-lg border divide-y text-sm">
          {recentRuns.map((r) => (
            <li key={r.id} className="px-4 py-3 space-y-1">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-medium">{r.ruleName}</span>
                <Badge
                  variant={r.status === "failed" ? "destructive" : "secondary"}
                >
                  {r.status}
                </Badge>
              </div>
              <p className="text-xs text-muted-foreground">{r.detail}</p>
              <p className="text-[11px] text-muted-foreground font-mono">
                {r.at}
              </p>
            </li>
          ))}
        </ul>
        <Link
          href="/app/automations"
          className={cn(buttonVariants({ variant: "outline", size: "sm" }))}
        >
          Automations
        </Link>
      </section>

      <div className="flex flex-wrap gap-2 pt-2 border-t">
        <Link href="/portal/tickets/new" className={cn(buttonVariants())}>
          Get help with an issue
        </Link>
        <Link
          href="/portal"
          className={cn(buttonVariants({ variant: "outline" }))}
        >
          Open support portal
        </Link>
      </div>
    </div>
  );
}
