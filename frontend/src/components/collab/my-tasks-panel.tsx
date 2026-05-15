"use client";

import { useState } from "react";
import { Plus, Trash2 } from "lucide-react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useWorkspace } from "@/contexts/workspace-context";

export function MyTasksPanel() {
  const {
    tasksForCurrent,
    membersForCurrent,
    addTask,
    updateTask,
    deleteTask,
    hydrated,
  } = useWorkspace();
  const [open, setOpen] = useState(false);
  const [title, setTitle] = useState("");
  const [assigneeId, setAssigneeId] = useState("");
  const [due, setDue] = useState("");

  const defaultAssignee = membersForCurrent[0]?.id ?? "";

  const openNew = () => {
    setTitle("");
    setAssigneeId(defaultAssignee);
    setDue("");
    setOpen(true);
  };

  const submit = () => {
    const t = title.trim();
    if (!t) return;
    addTask({
      title: t,
      assigneeId: assigneeId || defaultAssignee,
      dueDate: due.trim() ? new Date(due).toISOString() : null,
    });
    setOpen(false);
  };

  const watchingPlaceholder = (
    <p className="text-sm text-muted-foreground py-6 text-center border border-dashed rounded-lg">
      Watchers let you follow tickets and doc changes without owning the work.{" "}
      <Link href="/workspace/tickets" className="text-primary underline-offset-4 hover:underline">
        Browse tickets
      </Link>{" "}
      to subscribe in a future release.
    </p>
  );

  if (!hydrated) {
    return (
      <section className="space-y-3">
        <h2 className="text-sm font-medium text-muted-foreground uppercase tracking-wider">
          My work
        </h2>
        <div className="h-32 rounded-lg border bg-muted/20 animate-pulse" />
      </section>
    );
  }

  return (
    <section className="space-y-3">
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-sm font-medium text-muted-foreground uppercase tracking-wider">
          My work
        </h2>
        <Button type="button" size="sm" variant="outline" onClick={openNew}>
          <Plus className="h-3.5 w-3.5 mr-1" />
          Add task
        </Button>
      </div>

      <Tabs defaultValue="assigned" className="w-full">
        <TabsList className="grid w-full max-w-md grid-cols-2">
          <TabsTrigger value="assigned">Assigned</TabsTrigger>
          <TabsTrigger value="watching">Watching</TabsTrigger>
        </TabsList>
        <TabsContent value="assigned" className="mt-3 space-y-2">
          {tasksForCurrent.length === 0 ? (
            <p className="text-sm text-muted-foreground rounded-lg border border-dashed p-6 text-center">
              No tasks in this workspace. Delegate follow-ups to a teammate to
              keep work visible.
            </p>
          ) : (
            <ul className="rounded-lg border divide-y">
              {tasksForCurrent.map((task) => {
                const assignee = membersForCurrent.find(
                  (m) => m.id === task.assigneeId,
                );
                return (
                  <li
                    key={task.id}
                    className="flex flex-col sm:flex-row sm:items-center gap-2 px-3 py-3"
                  >
                    <div className="flex items-start gap-2 min-w-0 flex-1">
                      <span
                        className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-muted text-xs font-medium"
                        title={assignee?.name}
                      >
                        {assignee?.initial ?? "?"}
                      </span>
                      <div className="min-w-0">
                        <p className="text-sm font-medium truncate">
                          {task.title}
                        </p>
                        <p className="text-xs text-muted-foreground">
                          {assignee?.name ?? "Unassigned"}
                          {task.dueDate && (
                            <>
                              {" · Due "}
                              {new Date(task.dueDate).toLocaleDateString()}
                            </>
                          )}
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center gap-2 shrink-0 sm:ml-auto">
                      <Select
                        value={task.status}
                        onValueChange={(v) => {
                          if (v === "open" || v === "in_progress" || v === "done") {
                            updateTask(task.id, { status: v });
                          }
                        }}
                      >
                        <SelectTrigger size="sm" className="w-[120px]">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="open">Open</SelectItem>
                          <SelectItem value="in_progress">In progress</SelectItem>
                          <SelectItem value="done">Done</SelectItem>
                        </SelectContent>
                      </Select>
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon-sm"
                        className="text-muted-foreground"
                        aria-label="Delete task"
                        onClick={() => deleteTask(task.id)}
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </TabsContent>
        <TabsContent value="watching" className="mt-3">
          {watchingPlaceholder}
        </TabsContent>
      </Tabs>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Delegate task</DialogTitle>
            <DialogDescription>
              Assign to a teammate in this workspace. Stored in this browser for
              the demo.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-3">
            <Input
              placeholder="Task title"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") submit();
              }}
            />
            <div className="space-y-1">
              <label className="text-xs text-muted-foreground">Assignee</label>
              <Select
                value={assigneeId || defaultAssignee}
                onValueChange={(v) => {
                  if (v) setAssigneeId(v);
                }}
              >
                <SelectTrigger>
                  <SelectValue placeholder="Select teammate" />
                </SelectTrigger>
                <SelectContent>
                  {membersForCurrent.map((m) => (
                    <SelectItem key={m.id} value={m.id}>
                      {m.name} · {m.role}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1">
              <label className="text-xs text-muted-foreground">
                Due date (optional)
              </label>
              <Input
                type="date"
                value={due}
                onChange={(e) => setDue(e.target.value)}
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setOpen(false)}>
              Cancel
            </Button>
            <Button onClick={submit} disabled={!title.trim()}>
              Add task
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </section>
  );
}
