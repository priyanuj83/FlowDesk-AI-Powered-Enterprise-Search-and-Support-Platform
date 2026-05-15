"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { SystemHealthCollapsed } from "@/components/collab/system-health-collapsed";
import { getHealth } from "@/lib/api";
import type { HealthResponse } from "@/lib/types";

export default function WorkspaceHealthPage() {
  const [health, setHealth] = useState<HealthResponse | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    getHealth()
      .then(setHealth)
      .catch(() => setHealth(null))
      .finally(() => setLoading(false));
  }, []);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">System health</h1>
        <p className="text-sm text-muted-foreground mt-1">
          API and dependency status for this environment.{" "}
          <Link
            href="/workspace"
            className="text-foreground underline underline-offset-4"
          >
            Back to overview
          </Link>
          .
        </p>
      </div>

      <SystemHealthCollapsed loading={loading} health={health} />
    </div>
  );
}
