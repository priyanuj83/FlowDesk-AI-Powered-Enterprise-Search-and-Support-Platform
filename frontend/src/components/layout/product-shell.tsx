"use client";

import { useState } from "react";
import Link from "next/link";
import { ProductSidebar } from "./product-sidebar";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { BookOpen, Headphones, LifeBuoy } from "lucide-react";
import { useProductDemo } from "@/contexts/product-demo-context";

function ProductWorkspacePicker() {
  const { workspaces, state, setCurrentWorkspaceId } = useProductDemo();
  return (
    <label className="flex min-w-0 max-w-[min(100%,12rem)] items-center gap-1.5 sm:max-w-[14rem]">
      <span className="text-[10px] font-medium uppercase tracking-wider text-muted-foreground hidden sm:inline">
        Workspace
      </span>
      <select
        className="h-7 min-w-0 flex-1 truncate rounded-lg border border-input bg-background px-2 text-xs"
        value={state.currentWorkspaceId}
        onChange={(e) => setCurrentWorkspaceId(e.target.value)}
        title="Active workspace"
      >
        {workspaces.map((w) => (
          <option key={w.id} value={w.id}>
            {w.name}
          </option>
        ))}
      </select>
    </label>
  );
}

export function ProductShell({ children }: { children: React.ReactNode }) {
  const [collapsed, setCollapsed] = useState(false);

  return (
    <>
      <div className="flex h-screen overflow-hidden">
        <ProductSidebar
          collapsed={collapsed}
          onToggle={() => setCollapsed((c) => !c)}
        />
        <div className="flex min-w-0 flex-1 flex-col bg-background">
          <header className="flex h-14 shrink-0 items-center justify-between gap-2 border-b border-border px-4 sm:px-6">
            <div className="flex min-w-0 items-center gap-2 sm:gap-3">
              <Link
                href="/"
                className={cn(
                  buttonVariants({ variant: "ghost", size: "sm" }),
                  "text-muted-foreground shrink-0",
                )}
              >
                Exit to entry
              </Link>
              <ProductWorkspacePicker />
            </div>
            <div className="flex flex-wrap items-center justify-end gap-1.5 sm:gap-2">
              <Link
                href="/portal/help"
                className={cn(
                  buttonVariants({ variant: "ghost", size: "sm" }),
                  "inline-flex",
                )}
                title="Help center"
              >
                <BookOpen className="h-4 w-4 sm:mr-1.5" />
                <span className="hidden sm:inline">Help</span>
              </Link>
              <Link
                href="/portal/contact"
                className={cn(
                  buttonVariants({ variant: "ghost", size: "sm" }),
                  "hidden sm:inline-flex",
                )}
              >
                <Headphones className="h-4 w-4 sm:mr-1.5" />
                Contact support
              </Link>
              <Link
                href="/portal/tickets/new"
                className={cn(
                  buttonVariants({ variant: "ghost", size: "sm" }),
                  "inline-flex sm:hidden",
                )}
                title="Contact support"
              >
                <LifeBuoy className="h-4 w-4" />
              </Link>
              <Link
                href="/portal"
                className={cn(buttonVariants({ variant: "default", size: "sm" }))}
              >
                Support portal
              </Link>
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
