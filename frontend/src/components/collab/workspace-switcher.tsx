"use client";

import { useState } from "react";
import { Plus } from "lucide-react";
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
import { useWorkspace } from "@/contexts/workspace-context";

export function WorkspaceSwitcher() {
  const { workspaces, currentWorkspace, setCurrentWorkspaceId, createWorkspace, hydrated } =
    useWorkspace();
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");

  const currentId = currentWorkspace?.id ?? "";

  const submitNew = () => {
    const n = name.trim();
    if (!n) return;
    createWorkspace(n);
    setName("");
    setOpen(false);
  };

  if (!hydrated) {
    return (
      <div className="h-8 w-[200px] rounded-lg border border-border/60 bg-muted/30 animate-pulse" />
    );
  }

  return (
    <div className="flex items-center gap-2 min-w-0">
      <span className="text-xs font-medium text-muted-foreground uppercase tracking-wider shrink-0 hidden sm:inline">
        Workspace
      </span>
      <Select
        value={currentId}
        onValueChange={(v) => {
          if (v) setCurrentWorkspaceId(v);
        }}
      >
        <SelectTrigger size="sm" className="min-w-[140px] max-w-[220px]">
          <SelectValue placeholder="Select workspace" />
        </SelectTrigger>
        <SelectContent>
          {workspaces.map((w) => (
            <SelectItem key={w.id} value={w.id}>
              {w.name}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>

      <Button
        type="button"
        variant="outline"
        size="sm"
        onClick={() => setOpen(true)}
      >
        <Plus className="h-3.5 w-3.5 mr-1" />
        New
      </Button>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>New workspace</DialogTitle>
            <DialogDescription>
              Workspaces group documents, tickets, and tasks for a team or
              customer segment. Data is stored in this browser for the demo.
            </DialogDescription>
          </DialogHeader>
          <Input
            placeholder="Workspace name"
            value={name}
            onChange={(e) => setName(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") submitNew();
            }}
            autoFocus
          />
          <DialogFooter>
            <Button variant="outline" onClick={() => setOpen(false)}>
              Cancel
            </Button>
            <Button onClick={submitNew} disabled={!name.trim()}>
              Create
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

export function UserPill() {
  return (
    <div
      className="flex items-center gap-2 rounded-full border border-border bg-muted/40 px-3 py-1 text-xs shrink-0"
      title="Demo user"
    >
      <span className="flex h-6 w-6 items-center justify-center rounded-full bg-foreground/10 font-medium">
        Y
      </span>
      <span className="text-muted-foreground hidden sm:inline">
        You · Agent
      </span>
    </div>
  );
}
