"use client";

import { useState } from "react";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { CreateWorkspaceDialog } from "@/components/product/create-workspace-dialog";
import { useProductDemo } from "@/contexts/product-demo-context";

export default function ProductWorkspacesPage() {
  const { workspaces, state, setCurrentWorkspaceId } = useProductDemo();
  const [open, setOpen] = useState(false);

  return (
    <div className="space-y-8">
      <CreateWorkspaceDialog open={open} onOpenChange={setOpen} />

      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="space-y-2">
          <h1 className="text-2xl font-semibold tracking-tight">Workspaces</h1>
          <p className="text-sm text-muted-foreground max-w-2xl">
            Teams organize work in workspaces. Each workspace has members, projects,
            and its own automations and integrations scope.
          </p>
        </div>
        <Button type="button" onClick={() => setOpen(true)}>
          Create workspace
        </Button>
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        {workspaces.map((ws) => {
          const active = ws.id === state.currentWorkspaceId;
          return (
            <Card
              key={ws.id}
              className={`shadow-none border ${active ? "ring-1 ring-primary/30" : ""}`}
            >
              <CardHeader>
                <div className="flex items-start justify-between gap-2">
                  <CardTitle className="text-lg">{ws.name}</CardTitle>
                  {active && (
                    <span className="text-[10px] font-medium uppercase tracking-wider text-primary">
                      Active
                    </span>
                  )}
                </div>
                <CardDescription>
                  {ws.members.length} members · {ws.projects.length} projects
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-6">
                <div>
                  <h3 className="text-xs font-medium text-muted-foreground uppercase tracking-wider mb-2">
                    Team
                  </h3>
                  <ul className="flex flex-wrap gap-2">
                    {ws.members.map((m) => (
                      <li
                        key={m.id}
                        className="inline-flex items-center gap-2 rounded-full border px-2.5 py-1 text-xs"
                      >
                        <span className="flex h-6 w-6 items-center justify-center rounded-full bg-muted text-[10px] font-medium">
                          {m.initial}
                        </span>
                        <span>{m.name}</span>
                        <span className="text-muted-foreground">· {m.role}</span>
                      </li>
                    ))}
                  </ul>
                </div>
                <div>
                  <h3 className="text-xs font-medium text-muted-foreground uppercase tracking-wider mb-2">
                    Projects
                  </h3>
                  <ul className="space-y-2">
                    {ws.projects.map((p) => (
                      <li
                        key={p.id}
                        className="rounded-md border px-3 py-2 text-sm"
                      >
                        <div className="font-medium">{p.name}</div>
                        <div className="text-xs text-muted-foreground">
                          {p.description}
                        </div>
                        <div className="text-[11px] text-muted-foreground mt-1">
                          {p.taskCount} tasks
                        </div>
                      </li>
                    ))}
                  </ul>
                </div>
                {!active && (
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => setCurrentWorkspaceId(ws.id)}
                  >
                    Switch to this workspace
                  </Button>
                )}
              </CardContent>
            </Card>
          );
        })}
      </div>
    </div>
  );
}
