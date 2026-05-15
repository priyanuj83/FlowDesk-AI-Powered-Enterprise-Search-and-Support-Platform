"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { Loader2, RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { getAutomationRuns, getFindings, runProactiveDetect } from "@/lib/api";
import type { AutomationRunListItem, FindingListItem } from "@/lib/types";
import { cn } from "@/lib/utils";

const BASE = "/workspace/operations";

function statusVariant(
  s: string,
): "default" | "secondary" | "destructive" | "outline" {
  switch (s) {
    case "open":
      return "default";
    case "dismissed":
      return "secondary";
    case "failed":
      return "destructive";
    case "succeeded":
      return "default";
    case "waiting_approval":
    case "running":
    case "skipped":
      return "secondary";
    case "auto_executed":
    case "converted_to_ticket":
      return "outline";
    default:
      return "secondary";
  }
}

function formatWhen(iso: string) {
  try {
    return new Date(iso).toLocaleString();
  } catch {
    return iso;
  }
}

export default function OperationsPage() {
  const [findings, setFindings] = useState<FindingListItem[]>([]);
  const [runs, setRuns] = useState<AutomationRunListItem[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [detecting, setDetecting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setError(null);
    try {
      const [data, runData] = await Promise.all([
        getFindings(),
        getAutomationRuns({ limit: 100 }),
      ]);
      setFindings(data.findings);
      setRuns(runData.runs);
      setTotal(data.total);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to load");
      setFindings([]);
      setRuns([]);
      setTotal(0);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const onDetect = async () => {
    setDetecting(true);
    setError(null);
    try {
      await runProactiveDetect(24);
      await load();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Detect failed");
    } finally {
      setDetecting(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Operations</h1>
          <p className="text-sm text-muted-foreground mt-1 max-w-2xl">
            Proactive findings from ingested signals and scheduled ticket-volume
            checks. Create tickets or dismiss when you have reviewed a row.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button
            variant="secondary"
            size="sm"
            onClick={onDetect}
            disabled={detecting}
            className="gap-1.5"
          >
            {detecting ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <RefreshCw className="h-3.5 w-3.5" />
            )}
            Run detection
          </Button>
        </div>
      </div>

      {error && (
        <p className="text-sm text-destructive" role="alert">
          {error}
        </p>
      )}

      {loading ? (
        <div className="flex items-center gap-2 py-8 justify-center text-muted-foreground text-sm">
          <Loader2 className="h-4 w-4 animate-spin" />
          Loading…
        </div>
      ) : findings.length === 0 ? (
        <div className="rounded-lg border border-dashed p-8 text-center text-sm text-muted-foreground">
          <p>No findings yet.</p>
          <p className="text-xs max-w-md mx-auto mt-2">
            POST signals to <code className="text-xs">/operations/signals</code> or
            use <strong>Run detection</strong> after tickets exist to evaluate
            volume spikes.
          </p>
        </div>
      ) : (
        <div className="rounded-md border">
          <p className="text-xs text-muted-foreground p-2 border-b">
            {total} finding{total === 1 ? "" : "s"} total
          </p>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Event</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Automation</TableHead>
                <TableHead>Risk / conf.</TableHead>
                <TableHead>Policy</TableHead>
                <TableHead className="hidden md:table-cell">Summary</TableHead>
                <TableHead className="hidden lg:table-cell">Created</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {findings.map((f) => {
                const run = runs.find((r) => r.trigger_ref_id === f.id);
                return (
                <TableRow key={f.id} className="cursor-pointer">
                  <TableCell className="font-mono text-xs max-w-[140px] truncate">
                    <Link
                      href={`${BASE}/${f.id}`}
                      className="text-primary hover:underline"
                    >
                      {f.event_type}
                    </Link>
                  </TableCell>
                  <TableCell>
                    <Badge variant={statusVariant(f.status)}>{f.status}</Badge>
                  </TableCell>
                  <TableCell>
                    {run ? (
                      <Link
                        href={`/workspace/automations/runs/${run.id}`}
                        className="hover:underline"
                      >
                        <Badge variant={statusVariant(run.status)}>
                          {run.status}
                        </Badge>
                      </Link>
                    ) : (
                      <span className="text-xs text-muted-foreground">—</span>
                    )}
                  </TableCell>
                  <TableCell className="text-xs text-muted-foreground">
                    {f.risk_score.toFixed(2)} / {f.confidence.toFixed(2)}
                  </TableCell>
                  <TableCell className="text-xs max-w-[120px] truncate">
                    {f.policy_decision ?? "—"}
                  </TableCell>
                  <TableCell
                    className={cn("max-w-[220px] truncate text-sm hidden md:table-cell")}
                    title={f.summary ?? ""}
                  >
                    <Link href={`${BASE}/${f.id}`} className="hover:underline">
                      {f.summary ?? "—"}
                    </Link>
                  </TableCell>
                  <TableCell className="text-xs text-muted-foreground hidden lg:table-cell">
                    {formatWhen(f.created_at)}
                  </TableCell>
                </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </div>
      )}
    </div>
  );
}
