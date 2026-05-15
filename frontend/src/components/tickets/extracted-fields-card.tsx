"use client";

import { useMemo, type ReactNode } from "react";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";

const FIELD_ORDER = [
  "urgency",
  "issue_type",
  "affected_feature",
  "deadlines",
  "customer_impact",
  "requested_action",
  "risk_indicators",
] as const;

const FIELD_LABELS: Record<string, string> = {
  urgency: "Urgency",
  issue_type: "Issue type",
  affected_feature: "Affected feature",
  deadlines: "Deadline",
  customer_impact: "Customer impact",
  requested_action: "Requested action",
  risk_indicators: "Risk indicators",
};

const URGENCY_VARIANT: Record<
  string,
  "default" | "secondary" | "destructive" | "outline"
> = {
  critical: "destructive",
  high: "destructive",
  medium: "secondary",
  low: "outline",
};

function humanizeSnake(s: string): string {
  return s
    .split(/[_\s]+/)
    .filter(Boolean)
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase())
    .join(" ");
}

const ORDER_SET = new Set<string>(FIELD_ORDER);

function orderedKeys(obj: Record<string, unknown>): string[] {
  const have = new Set(Object.keys(obj));
  const first = FIELD_ORDER.filter((k) => have.has(k));
  const rest = Object.keys(obj).filter((k) => !ORDER_SET.has(k)).sort();
  return [...first, ...rest];
}

function labelForKey(key: string): string {
  return FIELD_LABELS[key] ?? humanizeSnake(key);
}

function formatValueCell(key: string, v: unknown): ReactNode {
  if (v === null || v === undefined) {
    return <span className="text-muted-foreground">—</span>;
  }

  if (key === "risk_indicators" && Array.isArray(v)) {
    const items = v.filter((x) => typeof x === "string") as string[];
    if (items.length === 0) {
      return <span className="text-muted-foreground">—</span>;
    }
    return (
      <div className="flex flex-wrap gap-1.5">
        {items.map((r, i) => (
          <Badge key={i} variant="outline" className="text-xs font-normal">
            {humanizeSnake(r)}
          </Badge>
        ))}
      </div>
    );
  }

  if (key === "urgency" && typeof v === "string") {
    const u = v.toLowerCase();
    return (
      <Badge variant={URGENCY_VARIANT[u] ?? "outline"}>
        {humanizeSnake(v)}
      </Badge>
    );
  }

  if (typeof v === "string") {
    if (key === "issue_type" || key === "affected_feature") {
      return <span className="text-foreground/90">{humanizeSnake(v)}</span>;
    }
    return <span className="text-foreground/90 whitespace-pre-wrap">{v}</span>;
  }

  if (typeof v === "number" || typeof v === "boolean") {
    return String(v);
  }

  if (Array.isArray(v)) {
    return (
      <span className="text-xs text-foreground/80">
        {v.map((x) => (typeof x === "object" ? JSON.stringify(x) : String(x))).join(", ")}
      </span>
    );
  }

  return (
    <span className="text-xs font-mono text-foreground/80 break-all">
      {JSON.stringify(v)}
    </span>
  );
}

export function ExtractedFieldsCard({
  fields,
}: {
  fields: Record<string, unknown>;
}) {
  const rawJson = useMemo(
    () => JSON.stringify(fields, null, 2),
    [fields],
  );

  const rows = useMemo(() => {
    return orderedKeys(fields).map((key) => ({
      key,
      label: labelForKey(key),
      value: formatValueCell(key, fields[key]),
    }));
  }, [fields]);

  return (
    <Card className="shadow-none border">
      <Tabs defaultValue="agent" className="w-full">
        <CardHeader className="pb-2">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between sm:gap-4">
            <CardTitle className="text-sm">Extracted fields</CardTitle>
            <TabsList className="grid w-full sm:w-[min(100%,14rem)] grid-cols-2 shrink-0 h-8 p-[3px]">
              <TabsTrigger value="agent" className="text-xs sm:text-sm">
                Agent view
              </TabsTrigger>
              <TabsTrigger value="raw" className="text-xs sm:text-sm">
                Raw JSON
              </TabsTrigger>
            </TabsList>
          </div>
        </CardHeader>
        <CardContent className="pt-0">
          <TabsContent value="agent" className="mt-0">
            <div className="rounded-md border overflow-hidden">
              <table className="w-full text-sm">
                <tbody>
                  {rows.map(({ key, label, value }) => (
                    <tr
                      key={key}
                      className="border-b border-border last:border-b-0"
                    >
                      <th
                        scope="row"
                        className="w-[min(40%,12rem)] align-top py-2.5 px-3 text-left text-muted-foreground font-medium bg-muted/30"
                      >
                        {label}
                      </th>
                      <td className="align-top py-2.5 px-3 min-w-0">
                        {value}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </TabsContent>
          <TabsContent value="raw" className="mt-0">
            <pre className="text-xs bg-muted/50 rounded-md p-3 overflow-x-auto max-h-[min(70vh,28rem)]">
              {rawJson}
            </pre>
          </TabsContent>
        </CardContent>
      </Tabs>
    </Card>
  );
}
