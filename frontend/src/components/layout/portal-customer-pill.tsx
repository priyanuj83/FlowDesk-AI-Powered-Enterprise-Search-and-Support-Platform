"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { usePortal } from "@/contexts/portal-context";

/** Demo-only: edit simulated customer id for portal API scoping. Production: use auth claims. */
export function PortalCustomerPill() {
  const { hydrated, portalCustomerId, setPortalCustomerId } = usePortal();
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState(portalCustomerId);

  if (!hydrated) {
    return (
      <span className="text-xs text-muted-foreground rounded-md border px-2 py-1">
        …
      </span>
    );
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(v) => {
        setOpen(v);
        if (v) setDraft(portalCustomerId);
      }}
    >
      <DialogTrigger
        className="text-xs text-muted-foreground rounded-md border border-border bg-muted/40 px-2 py-1 max-w-[200px] truncate hover:bg-muted/60 transition-colors text-left"
        title="Simulated customer identity (demo)"
      >
        You: <span className="text-foreground font-medium">{portalCustomerId}</span>
      </DialogTrigger>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Simulate customer ID</DialogTitle>
        </DialogHeader>
        <p className="text-sm text-muted-foreground">
          For demos, the portal scopes tickets to this value. In production this
          would come from your account session, not manual entry.
        </p>
        <div className="flex gap-2">
          <Input
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            placeholder="Customer ID"
          />
          <Button
            type="button"
            onClick={() => {
              setPortalCustomerId(draft);
              setOpen(false);
            }}
          >
            Save
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
