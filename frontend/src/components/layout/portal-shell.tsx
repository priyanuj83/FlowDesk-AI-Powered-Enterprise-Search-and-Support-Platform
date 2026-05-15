"use client";

import { useState } from "react";
import Link from "next/link";
import { PortalSidebar } from "./portal-sidebar";
import { PortalCustomerPill } from "./portal-customer-pill";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export function PortalShell({ children }: { children: React.ReactNode }) {
  const [collapsed, setCollapsed] = useState(false);

  return (
    <>
      <div className="flex h-screen overflow-hidden">
        <PortalSidebar
          collapsed={collapsed}
          onToggle={() => setCollapsed((c) => !c)}
        />
        <div className="flex min-w-0 flex-1 flex-col bg-background">
          <header className="flex h-14 shrink-0 items-center justify-between gap-3 border-b border-border px-4 sm:px-6">
            <Link
              href="/"
              className={cn(
                buttonVariants({ variant: "ghost", size: "sm" }),
                "text-muted-foreground",
              )}
            >
              Exit to entry
            </Link>
            <div className="flex flex-wrap items-center justify-end gap-2">
              <Link
                href="/app"
                className={cn(buttonVariants({ variant: "outline", size: "sm" }))}
              >
                FlowDesk app
              </Link>
              <PortalCustomerPill />
              <Link
                href="/workspace"
                className={cn(buttonVariants({ variant: "outline", size: "sm" }))}
              >
                Support workspace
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
