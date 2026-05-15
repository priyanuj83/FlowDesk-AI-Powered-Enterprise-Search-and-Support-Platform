"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { Loader2, RefreshCw } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { IntegrationLogo } from "@/components/product/integration-logo";
import {
  getAutomationRules,
  getAutomationRuns,
  patchAutomationRule,
} from "@/lib/api";
import type { AutomationRule, AutomationRunListItem } from "@/lib/types";
import { shortTicketId } from "@/lib/ticket-display";

const CHANNEL_IDS = ["slack", "drive", "jira"] as const;

function statusVariant(
  status: string,
): "default" | "secondary" | "destructive" | "outline" {
  switch (status) {
    case "succeeded":
      return "default";
    case "failed":
      return "destructive";
    case "waiting_approval":
    case "running":
      return "secondary";
    default:
      return "outline";
  }
}

export default function ProductAutomationsPage() {
  const [rules, setRules] = useState<AutomationRule[]>([]);
  const [runs, setRuns] = useState<AutomationRunListItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [savingId, setSavingId] = useState<string | null>(null);

  const load = useCallback(async () => {
    setError(null);
    try {
      const [ruleData, runData] = await Promise.all([
        getAutomationRules(),
        getAutomationRuns({ limit: 10 }),
      ]);
      setRules(ruleData.rules);
      setRuns(runData.runs);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to load automations");
      setRules([]);
      setRuns([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const toggleRule = async (rule: AutomationRule) => {
    setSavingId(rule.id);
    setError(null);
    try {
      await patchAutomationRule(rule.id, { enabled: !rule.enabled });
      await load();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to update rule");
    } finally {
      setSavingId(null);
    }
  };

  return (
    <div className="space-y-10">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="space-y-2">
          <h1 className="text-2xl font-semibold tracking-tight">Automations</h1>
          <p className="text-sm text-muted-foreground max-w-2xl">
            Rules turn operational findings into audited support workflows with
            approvals, ticket creation, and run history.
          </p>
        </div>
        <Button variant="secondary" size="sm" onClick={load} className="gap-1.5">
          <RefreshCw className="h-3.5 w-3.5" />
          Refresh
        </Button>
      </div>

      <div className="flex flex-wrap items-center gap-3 rounded-lg border bg-muted/30 px-4 py-3">
        <span className="text-[11px] font-medium uppercase tracking-wider text-muted-foreground">
          Connected channels
        </span>
        <div className="flex flex-wrap items-center gap-2">
          {CHANNEL_IDS.map((id) => (
            <IntegrationLogo key={id} integrationId={id} size="sm" />
          ))}
        </div>
      </div>

      {error && (
        <p className="text-sm text-destructive" role="alert">
          {error}
        </p>
      )}

      {loading ? (
        <div className="flex items-center gap-2 py-12 justify-center text-muted-foreground text-sm">
          <Loader2 className="h-4 w-4 animate-spin" />
          Loading…
        </div>
      ) : (
        <>
          <section className="space-y-3">
            <h2 className="text-sm font-medium text-muted-foreground uppercase tracking-wider">
              Rules
            </h2>
            <div className="rounded-lg border divide-y">
              {rules.map((rule) => (
                <div key={rule.id} className="p-4 space-y-3">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="text-sm font-medium">{rule.name}</h3>
                        <Badge variant={rule.enabled ? "default" : "secondary"}>
                          {rule.enabled ? "On" : "Off"}
                        </Badge>
                      </div>
                      <p className="text-xs text-muted-foreground mt-1">
                        {rule.description ?? rule.trigger_type}
                      </p>
                    </div>
                    <Button
                      variant="secondary"
                      size="sm"
                      disabled={savingId === rule.id}
                      onClick={() => toggleRule(rule)}
                    >
                      {savingId === rule.id ? "Saving…" : rule.enabled ? "Disable" : "Enable"}
                    </Button>
                  </div>
                  <div className="grid gap-2 md:grid-cols-2">
                    <details className="rounded border bg-muted/30 p-2">
                      <summary className="cursor-pointer text-xs text-muted-foreground">
                        Conditions
                      </summary>
                      <pre className="mt-2 max-h-48 overflow-auto text-xs">
                        {JSON.stringify(rule.conditions, null, 2)}
                      </pre>
                    </details>
                    <details className="rounded border bg-muted/30 p-2">
                      <summary className="cursor-pointer text-xs text-muted-foreground">
                        Actions
                      </summary>
                      <pre className="mt-2 max-h-48 overflow-auto text-xs">
                        {JSON.stringify(rule.actions, null, 2)}
                      </pre>
                    </details>
                  </div>
                </div>
              ))}
            </div>
          </section>

          <section className="space-y-3">
            <h2 className="text-sm font-medium text-muted-foreground uppercase tracking-wider">
              Recent runs
            </h2>
            {runs.length === 0 ? (
              <p className="rounded-lg border border-dashed p-8 text-center text-sm text-muted-foreground">
                No automation runs yet.
              </p>
            ) : (
              <ul className="rounded-lg border divide-y text-sm">
                {runs.map((run) => (
                  <li key={run.id} className="px-4 py-3 space-y-1">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <Link
                        href={`/workspace/automations/runs/${run.id}`}
                        className="font-medium hover:underline"
                      >
                        {run.rule_name ?? "Automation run"}
                      </Link>
                      <Badge variant={statusVariant(run.status)}>
                        {run.status}
                      </Badge>
                    </div>
                    <p className="text-xs text-muted-foreground">
                      {run.summary ?? "No summary"}
                    </p>
                    <p className="text-[11px] font-mono text-muted-foreground">
                      {shortTicketId(run.id)} · {new Date(run.created_at).toLocaleString()}
                    </p>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </>
      )}
    </div>
  );
}
