"use client";

import { useState } from "react";
import Link from "next/link";
import { WorkspaceSidebar } from "./workspace-sidebar";
import { UserPill } from "@/components/collab/workspace-switcher";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export function WorkspaceShell({ children }: { children: React.ReactNode }) {
  const [collapsed, setCollapsed] = useState(false);

  return (
    <>
      <div className="flex h-screen overflow-hidden">
        <WorkspaceSidebar
          collapsed={collapsed}
          onToggle={() => setCollapsed((c) => !c)}
        />
        <div className="flex min-w-0 flex-1 flex-col bg-background">
          <header className="flex h-14 shrink-0 items-center justify-between gap-3 border-b border-border px-4 sm:px-6">
            <div className="flex min-w-0 items-center gap-2">
              <span className="text-xs font-medium text-muted-foreground uppercase tracking-wider shrink-0 hidden sm:inline">
                Console
              </span>
              <span className="text-sm font-medium truncate">
                Internal support
              </span>
              <Link
                href="/"
                className={cn(
                  buttonVariants({ variant: "ghost", size: "sm" }),
                  "hidden sm:inline-flex shrink-0 text-muted-foreground",
                )}
              >
                Entry
              </Link>
            </div>
            <div className="flex flex-wrap items-center justify-end gap-2">
              <Link
                href="/app"
                className={cn(buttonVariants({ variant: "outline", size: "sm" }))}
              >
                Product app
              </Link>
              <Link
                href="/portal"
                className={cn(buttonVariants({ variant: "outline", size: "sm" }))}
              >
                Support portal
              </Link>
              <UserPill />
            </div>
          </header>
          <main className="flex-1 overflow-y-auto">
            <div className="mx-auto max-w-6xl px-4 py-6 sm:px-6 sm:py-8">
              {children}
            </div>
          </main>
        </div>
      </div>
    </>
  );
}
