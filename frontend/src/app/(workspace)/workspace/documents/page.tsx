"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { Loader2 } from "lucide-react";
import { getDocuments } from "@/lib/api";
import type { DocumentResponse } from "@/lib/types";
import { DocumentTable } from "@/components/documents/document-table";
import { UploadPanel } from "@/components/documents/upload-panel";

export default function WorkspaceDocumentsPage() {
  const [docs, setDocs] = useState<DocumentResponse[]>([]);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    try {
      const data = await getDocuments();
      setDocs(data.documents);
    } catch {
      /* ignore */
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Knowledge base</h1>
        <p className="text-sm text-muted-foreground mt-1">
          Upload and manage documents for RAG retrieval and the internal assistant.
        </p>
        <p className="text-xs text-muted-foreground mt-2 max-w-2xl rounded-md border border-border bg-muted/30 px-3 py-2">
          Ask questions over indexed documents—including internal support playbooks—with{" "}
          <Link
            href="/workspace/qa"
            className="text-foreground font-medium underline underline-offset-4"
          >
            Internal Q&amp;A
          </Link>
          . For customer-safe help only, use the{" "}
          <Link
            href="/portal/help"
            className="text-foreground font-medium underline underline-offset-4"
          >
            Help center
          </Link>{" "}
          in the portal.
        </p>
      </div>

      <UploadPanel onUploaded={load} />

      {loading ? (
        <div className="flex items-center gap-2 py-8 justify-center text-muted-foreground text-sm">
          <Loader2 className="h-4 w-4 animate-spin" />
          Loading documents…
        </div>
      ) : (
        <DocumentTable documents={docs} />
      )}
    </div>
  );
}
