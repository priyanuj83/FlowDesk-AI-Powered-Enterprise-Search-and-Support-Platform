"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  LayoutDashboard,
  FileText,
  Ticket,
  FlaskConical,
  PanelLeftClose,
  PanelLeft,
  Bot,
  BookOpen,
  Activity,
  Siren,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";

const BASE = "/workspace";

const NAV = [
  { href: `${BASE}`, label: "Overview", icon: LayoutDashboard },
  { href: `${BASE}/tickets`, label: "Tickets", icon: Ticket },
  { href: `${BASE}/operations`, label: "Operations", icon: Siren },
  { href: `${BASE}/copilot`, label: "Copilot", icon: Bot },
  { href: `${BASE}/documents`, label: "Knowledge base", icon: FileText },
  { href: `${BASE}/pipeline`, label: "Pipeline", icon: FlaskConical },
  { href: `${BASE}/playbooks`, label: "Playbooks", icon: BookOpen },
  { href: `${BASE}/health`, label: "System health", icon: Activity },
] as const;

function navActive(pathname: string, href: string): boolean {
  if (href === BASE) {
    return pathname === BASE || pathname === `${BASE}/`;
  }
  if (href === `${BASE}/tickets`) {
    return (
      pathname.startsWith(`${BASE}/tickets`) &&
      pathname !== `${BASE}/tickets/steps` &&
      !pathname.startsWith(`${BASE}/tickets/steps/`)
    );
  }
  if (href === `${BASE}/operations`) {
    return pathname.startsWith(`${BASE}/operations`);
  }
  return pathname === href || pathname.startsWith(`${href}/`);
}

interface Props {
  collapsed: boolean;
  onToggle: () => void;
}

export function WorkspaceSidebar({ collapsed, onToggle }: Props) {
  const pathname = usePathname();

  return (
    <aside
      className={cn(
        "flex flex-col border-r border-border bg-sidebar text-sidebar-foreground transition-all duration-200",
        collapsed ? "w-[52px]" : "w-60",
      )}
    >
      <div className="flex h-14 items-center gap-2 px-3">
        {!collapsed && (
          <div className="min-w-0">
            <span className="text-base font-semibold tracking-tight select-none block truncate">
              FlowDesk
            </span>
            {!collapsed && (
              <span className="text-[10px] text-muted-foreground uppercase tracking-wider">
                Support workspace
              </span>
            )}
          </div>
        )}
        <Button
          variant="ghost"
          size="icon"
          className={cn("ml-auto h-7 w-7 shrink-0")}
          onClick={onToggle}
          aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
        >
          {collapsed ? (
            <PanelLeft className="h-4 w-4" />
          ) : (
            <PanelLeftClose className="h-4 w-4" />
          )}
        </Button>
      </div>

      <Separator />

      <nav className="flex-1 space-y-1 px-2 py-3 overflow-y-auto">
        {NAV.map(({ href, label, icon: Icon }) => {
          const active = navActive(pathname, href);

          return (
            <Link
              key={href}
              href={href}
              title={collapsed ? label : undefined}
              className={cn(
                "flex items-center gap-2 rounded-md px-2 py-1.5 text-sm font-medium transition-colors",
                active
                  ? "bg-sidebar-accent text-sidebar-accent-foreground"
                  : "text-sidebar-foreground/70 hover:bg-sidebar-accent/50 hover:text-sidebar-foreground",
                collapsed && "justify-center",
              )}
            >
              <Icon className="h-4 w-4 shrink-0" />
              {!collapsed && <span className="truncate">{label}</span>}
            </Link>
          );
        })}
      </nav>

      <div className="border-t border-border px-3 py-2">
        {!collapsed && (
          <p className="text-[11px] text-muted-foreground">
            Internal console · v3
          </p>
        )}
      </div>
    </aside>
  );
}
