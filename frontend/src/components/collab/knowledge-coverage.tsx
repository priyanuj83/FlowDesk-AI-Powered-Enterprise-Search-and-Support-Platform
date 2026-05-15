"use client";

import Link from "next/link";
import { FileText } from "lucide-react";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import type { DocumentResponse } from "@/lib/types";

type Props = {
  total: number | null;
  documents: DocumentResponse[] | null;
  loading: boolean;
};

function typeLabel(t: string) {
  return t.replace(/_/g, " ");
}

export function KnowledgeCoverage({ total, documents, loading }: Props) {
  const byType: Record<string, number> = {};
  if (documents) {
    for (const d of documents) {
      byType[d.doc_type] = (byType[d.doc_type] ?? 0) + 1;
    }
  }
  const topTypes = Object.entries(byType)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 3);

  return (
    <section className="space-y-3">
      <h2 className="text-sm font-medium text-muted-foreground uppercase tracking-wider">
        Knowledge base coverage
      </h2>
      <Card className="shadow-none border">
        <CardHeader className="pb-2">
          <div className="flex items-center gap-2">
            <FileText className="h-5 w-5 text-muted-foreground" />
            <CardTitle className="text-sm">Indexed documents</CardTitle>
          </div>
          <CardDescription className="text-xs">
            Coverage for RAG and ticket retrieval in this environment.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-2">
          {loading ? (
            <div className="h-6 w-24 bg-muted/50 rounded animate-pulse" />
          ) : (
            <p className="text-2xl font-semibold tabular-nums">
              {total ?? "—"}
              <span className="text-sm font-normal text-muted-foreground ml-1">
                total
              </span>
            </p>
          )}
          {topTypes.length > 0 && (
            <p className="text-xs text-muted-foreground">
              Mix:{" "}
              {topTypes.map(([k, v], i) => (
                <span key={k}>
                  {i > 0 ? " · " : ""}
                  {typeLabel(k)} ({v})
                </span>
              ))}
            </p>
          )}
          {total === 0 && !loading && (
            <p className="text-xs text-amber-700 dark:text-amber-400">
              Gap: upload playbooks and product docs to improve answers.
            </p>
          )}
          <Link
            href="/workspace/documents"
            className={cn(buttonVariants({ variant: "secondary", size: "sm" }), "inline-flex mt-1")}
          >
            Manage documents
          </Link>
        </CardContent>
      </Card>
    </section>
  );
}
