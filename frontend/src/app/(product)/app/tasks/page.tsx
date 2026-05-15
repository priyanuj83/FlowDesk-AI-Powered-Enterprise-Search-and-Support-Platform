"use client";

import { useState } from "react";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { CreateTaskDialog } from "@/components/product/create-task-dialog";
import { useProductDemo } from "@/contexts/product-demo-context";
import type { TaskStatus } from "@/lib/product-demo-data";

const STATUS_LABEL: Record<string, string> = {
  todo: "To do",
  in_progress: "In progress",
  done: "Done",
  blocked: "Blocked",
};

const STATUS_OPTIONS: TaskStatus[] = [
  "todo",
  "in_progress",
  "done",
  "blocked",
];

export default function ProductTasksPage() {
  const { tasks, workspaces, updateTaskStatus } = useProductDemo();
  const [open, setOpen] = useState(false);

  return (
    <div className="space-y-8">
      <CreateTaskDialog open={open} onOpenChange={setOpen} />

      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="space-y-2">
          <h1 className="text-2xl font-semibold tracking-tight">Tasks</h1>
          <p className="text-sm text-muted-foreground max-w-2xl">
            Work assigned across projects. Blocked items often correlate with
            integration or permission issues—good candidates for support tickets.
          </p>
        </div>
        <Button type="button" onClick={() => setOpen(true)}>
          New task
        </Button>
      </div>

      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Task</TableHead>
            <TableHead>Workspace</TableHead>
            <TableHead>Assignee</TableHead>
            <TableHead>Priority</TableHead>
            <TableHead>Status</TableHead>
            <TableHead>Due</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {tasks.map((t) => {
            const ws = workspaces.find((w) => w.id === t.workspaceId);
            return (
              <TableRow key={t.id}>
                <TableCell className="max-w-[240px] whitespace-normal">
                  {t.title}
                </TableCell>
                <TableCell>{ws?.name ?? t.workspaceId}</TableCell>
                <TableCell>{t.assigneeName}</TableCell>
                <TableCell>
                  <Badge variant="outline" className="capitalize text-[10px]">
                    {t.priority}
                  </Badge>
                </TableCell>
                <TableCell>
                  <select
                    className="h-7 rounded-md border border-input bg-background px-2 text-xs"
                    value={t.status}
                    onChange={(e) =>
                      updateTaskStatus(t.id, e.target.value as TaskStatus)
                    }
                    aria-label={`Status for ${t.title}`}
                  >
                    {STATUS_OPTIONS.map((s) => (
                      <option key={s} value={s}>
                        {STATUS_LABEL[s]}
                      </option>
                    ))}
                  </select>
                </TableCell>
                <TableCell className="text-muted-foreground">
                  {t.dueLabel ?? "—"}
                </TableCell>
              </TableRow>
            );
          })}
        </TableBody>
      </Table>
    </div>
  );
}
