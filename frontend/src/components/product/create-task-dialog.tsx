"use client";

import { useState } from "react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useProductDemo } from "@/contexts/product-demo-context";
import { toast } from "sonner";
import type { TaskPriority, TaskStatus } from "@/lib/product-demo-data";

type Props = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
};

const STATUSES: TaskStatus[] = [
  "todo",
  "in_progress",
  "done",
  "blocked",
];

const PRIORITIES: TaskPriority[] = ["low", "medium", "high"];

const STATUS_LABEL: Record<TaskStatus, string> = {
  todo: "To do",
  in_progress: "In progress",
  done: "Done",
  blocked: "Blocked",
};

export function CreateTaskDialog({ open, onOpenChange }: Props) {
  const { createTask, workspaces, state } = useProductDemo();
  const [workspaceId, setWorkspaceId] = useState(state.currentWorkspaceId);
  const [assigneeId, setAssigneeId] = useState("");
  const [title, setTitle] = useState("");
  const [due, setDue] = useState("");
  const [priority, setPriority] = useState<TaskPriority>("medium");
  const [status, setStatus] = useState<TaskStatus>("todo");

  const ws = workspaces.find((w) => w.id === workspaceId);

  const handleDialogOpenChange = (next: boolean) => {
    if (next) {
      queueMicrotask(() => {
        const wid = state.currentWorkspaceId;
        setWorkspaceId(wid);
        const w = workspaces.find((x) => x.id === wid);
        setAssigneeId(w?.members[0]?.id ?? "");
      });
    }
    onOpenChange(next);
  };

  const handleWorkspaceChange = (next: string) => {
    setWorkspaceId(next);
    const w = workspaces.find((x) => x.id === next);
    setAssigneeId(w?.members[0]?.id ?? "");
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const t = title.trim();
    if (!t) {
      toast.error("Enter a task title");
      return;
    }
    const aid =
      assigneeId && ws?.members.some((m) => m.id === assigneeId)
        ? assigneeId
        : ws?.members[0]?.id ?? "";
    if (!aid) {
      toast.error("Pick an assignee");
      return;
    }
    createTask({
      workspaceId,
      title: t,
      assigneeMemberId: aid,
      dueDate: due.trim() || null,
      priority,
      status,
    });
    toast.success("Task created");
    setTitle("");
    setDue("");
    setPriority("medium");
    setStatus("todo");
    onOpenChange(false);
  };

  const assigneeValue =
    assigneeId && ws?.members.some((m) => m.id === assigneeId)
      ? assigneeId
      : (ws?.members[0]?.id ?? "");

  return (
    <Dialog open={open} onOpenChange={handleDialogOpenChange}>
      <DialogContent className="sm:max-w-md">
        <form onSubmit={handleSubmit}>
          <DialogHeader>
            <DialogTitle>New task</DialogTitle>
            <DialogDescription>
              Create a task and assign it to someone on the team.
            </DialogDescription>
          </DialogHeader>
          <div className="grid gap-3 py-2">
            <div className="space-y-1.5">
              <label className="text-xs font-medium text-muted-foreground">
                Workspace
              </label>
              <select
                className="flex h-8 w-full rounded-lg border border-input bg-transparent px-2 text-sm"
                value={workspaceId}
                onChange={(e) => handleWorkspaceChange(e.target.value)}
              >
                {workspaces.map((w) => (
                  <option key={w.id} value={w.id}>
                    {w.name}
                  </option>
                ))}
              </select>
            </div>
            <div className="space-y-1.5">
              <label className="text-xs font-medium text-muted-foreground">
                Title <span className="text-red-500">*</span>
              </label>
              <Input
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="What needs to be done?"
              />
            </div>
            <div className="space-y-1.5">
              <label className="text-xs font-medium text-muted-foreground">
                Assignee
              </label>
              <select
                className="flex h-8 w-full rounded-lg border border-input bg-transparent px-2 text-sm"
                value={assigneeValue}
                onChange={(e) => setAssigneeId(e.target.value)}
                disabled={!ws?.members.length}
              >
                {ws?.members.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.name} ({m.role})
                  </option>
                ))}
              </select>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <label className="text-xs font-medium text-muted-foreground">
                  Due date
                </label>
                <Input
                  type="date"
                  value={due}
                  onChange={(e) => setDue(e.target.value)}
                />
              </div>
              <div className="space-y-1.5">
                <label className="text-xs font-medium text-muted-foreground">
                  Priority
                </label>
                <select
                  className="flex h-8 w-full rounded-lg border border-input bg-transparent px-2 text-sm"
                  value={priority}
                  onChange={(e) =>
                    setPriority(e.target.value as TaskPriority)
                  }
                >
                  {PRIORITIES.map((p) => (
                    <option key={p} value={p}>
                      {p.charAt(0).toUpperCase() + p.slice(1)}
                    </option>
                  ))}
                </select>
              </div>
            </div>
            <div className="space-y-1.5">
              <label className="text-xs font-medium text-muted-foreground">
                Status
              </label>
              <select
                className="flex h-8 w-full rounded-lg border border-input bg-transparent px-2 text-sm"
                value={status}
                onChange={(e) => setStatus(e.target.value as TaskStatus)}
              >
                {STATUSES.map((s) => (
                  <option key={s} value={s}>
                    {STATUS_LABEL[s]}
                  </option>
                ))}
              </select>
            </div>
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
            <Button type="submit">Create task</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
