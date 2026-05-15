"use client";

import {
  CheckCircle2,
  Loader2,
  XCircle,
} from "lucide-react";
import {
  Card,
  CardContent,
} from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import type { HealthResponse } from "@/lib/types";

type Props = {
  loading: boolean;
  health: HealthResponse | null;
};

export function SystemHealthCollapsed({ loading, health }: Props) {
  return (
    <details className="rounded-lg border group">
      <summary className="cursor-pointer list-none px-4 py-3 text-sm font-medium flex items-center justify-between gap-2 hover:bg-muted/30 rounded-t-lg [&::-webkit-details-marker]:hidden">
        <span>System health</span>
        <span className="text-xs text-muted-foreground font-normal">
          {loading
            ? "Checking…"
            : health
              ? `Overall: ${health.status}`
              : "Unavailable"}
        </span>
      </summary>
      <div className="border-t px-4 pb-4 pt-2 space-y-3">
        {loading ? (
          <div className="flex items-center gap-2 text-muted-foreground text-sm py-2">
            <Loader2 className="h-4 w-4 animate-spin" />
            Checking services…
          </div>
        ) : health ? (
          <>
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              {Object.entries(health.services).map(([name, status]) => (
                <Card key={name} className="shadow-none border">
                  <CardContent className="flex items-center gap-3 p-4">
                    {status === "healthy" ? (
                      <CheckCircle2 className="h-5 w-5 text-emerald-500 shrink-0" />
                    ) : (
                      <XCircle className="h-5 w-5 text-red-500 shrink-0" />
                    )}
                    <div>
                      <p className="text-sm font-medium capitalize">{name}</p>
                      <p className="text-xs text-muted-foreground">{status}</p>
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
            <Badge
              variant={health.status === "ok" ? "default" : "destructive"}
              className="text-xs"
            >
              Overall: {health.status}
            </Badge>
          </>
        ) : (
          <p className="text-sm text-red-500 py-2">
            Could not connect to the backend. Is it running on{" "}
            <code className="text-xs">localhost:8000</code>?
          </p>
        )}
      </div>
    </details>
  );
}
