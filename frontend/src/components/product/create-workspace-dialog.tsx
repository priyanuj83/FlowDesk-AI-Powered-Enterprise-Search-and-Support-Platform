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
import { Textarea } from "@/components/ui/textarea";
import { useProductDemo } from "@/contexts/product-demo-context";
import { toast } from "sonner";
import type { ProductMember } from "@/lib/product-demo-data";

type Props = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
};

const ROLES: ProductMember["role"][] = ["Admin", "Member", "Viewer"];

export function CreateWorkspaceDialog({ open, onOpenChange }: Props) {
  const { createWorkspace } = useProductDemo();
  const [name, setName] = useState("");
  const [teamLabel, setTeamLabel] = useState("");
  const [invites, setInvites] = useState("");
  const [defaultRole, setDefaultRole] = useState<ProductMember["role"]>("Member");

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const n = name.trim();
    if (!n) {
      toast.error("Enter a workspace name");
      return;
    }
    createWorkspace({
      name: n,
      teamProjectLabel: teamLabel.trim() || undefined,
      inviteEmailsRaw: invites,
      defaultRole,
    });
    toast.success("Workspace created");
    setName("");
    setTeamLabel("");
    setInvites("");
    setDefaultRole("Member");
    onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <form onSubmit={handleSubmit}>
          <DialogHeader>
            <DialogTitle>Create workspace</DialogTitle>
            <DialogDescription>
              Name your workspace, optionally label a starter project, and invite
              teammates by email (comma or newline separated).
            </DialogDescription>
          </DialogHeader>
          <div className="grid gap-3 py-2">
            <div className="space-y-1.5">
              <label className="text-xs font-medium text-muted-foreground">
                Workspace name <span className="text-red-500">*</span>
              </label>
              <Input
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. Product and Design"
                autoFocus
              />
            </div>
            <div className="space-y-1.5">
              <label className="text-xs font-medium text-muted-foreground">
                Starter project name{" "}
                <span className="text-muted-foreground/70">(optional)</span>
              </label>
              <Input
                value={teamLabel}
                onChange={(e) => setTeamLabel(e.target.value)}
                placeholder="Defaults to “General”"
              />
            </div>
            <div className="space-y-1.5">
              <label className="text-xs font-medium text-muted-foreground">
                Invite emails{" "}
                <span className="text-muted-foreground/70">(optional)</span>
              </label>
              <Textarea
                value={invites}
                onChange={(e) => setInvites(e.target.value)}
                placeholder={"alex@company.com\ncasey@company.com"}
                rows={3}
                className="min-h-[72px]"
              />
            </div>
            <div className="space-y-1.5">
              <label className="text-xs font-medium text-muted-foreground">
                Default role for invites
              </label>
              <select
                className="flex h-8 w-full rounded-lg border border-input bg-transparent px-2 text-sm"
                value={defaultRole}
                onChange={(e) =>
                  setDefaultRole(e.target.value as ProductMember["role"])
                }
              >
                {ROLES.map((r) => (
                  <option key={r} value={r}>
                    {r}
                  </option>
                ))}
              </select>
            </div>
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
            <Button type="submit">Create workspace</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
