"use client";

import { use, useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { ArrowLeft, Loader2 } from "lucide-react";
import { AutomationRunTimeline } from "@/components/automations/run-timeline";
import { buttonVariants } from "@/components/ui/button";
import { getAutomationRun } from "@/lib/api";
import type { AutomationRunDetailResponse } from "@/lib/types";
import { cn } from "@/lib/utils";

export default function AutomationRunPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = use(params);
  const [run, setRun] = useState<AutomationRunDetailResponse | null>(null);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    try {
      const data = await getAutomationRun(id);
      setRun(data);
    } catch {
      setRun(null);
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    load();
  }, [load]);

  if (loading) {
    return (
      <div className="flex items-center gap-2 py-12 justify-center text-muted-foreground text-sm">
        <Loader2 className="h-4 w-4 animate-spin" />
        Loading…
      </div>
    );
  }

  if (!run) {
    return (
      <div className="space-y-4">
        <p className="text-sm text-destructive">Automation run not found.</p>
        <Link
          href="/workspace/operations"
          className={cn(buttonVariants({ variant: "secondary" }))}
        >
          Back to operations
        </Link>
      </div>
    );
  }

  return (
    <div className="space-y-6 max-w-4xl">
      <Link
        href="/workspace/operations"
        className="text-sm text-muted-foreground hover:text-foreground inline-flex items-center gap-1"
      >
        <ArrowLeft className="h-3.5 w-3.5" />
        Operations
      </Link>
      <AutomationRunTimeline run={run} onChanged={load} />
    </div>
  );
}
