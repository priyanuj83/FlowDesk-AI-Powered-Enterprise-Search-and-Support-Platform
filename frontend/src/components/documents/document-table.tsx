"use client";

import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { DocStatusBadge, DocTypeBadge } from "./status-badge";
import type { DocumentResponse } from "@/lib/types";

interface Props {
  documents: DocumentResponse[];
}

function fmtDate(iso: string) {
  return new Date(iso).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function fmtSize(bytes: number | null) {
  if (bytes == null) return "—";
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function DocumentTable({ documents }: Props) {
  if (documents.length === 0) {
    return (
      <p className="py-8 text-center text-sm text-muted-foreground">
        No documents yet. Upload one above.
      </p>
    );
  }

  return (
    <div className="rounded-lg border">
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Filename</TableHead>
            <TableHead>Type</TableHead>
            <TableHead>Status</TableHead>
            <TableHead className="text-right">Chunks</TableHead>
            <TableHead className="text-right">Size</TableHead>
            <TableHead>Created</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {documents.map((doc) => (
            <TableRow key={doc.id}>
              <TableCell className="font-medium max-w-[220px] truncate">
                {doc.filename}
              </TableCell>
              <TableCell>
                <DocTypeBadge docType={doc.doc_type} />
              </TableCell>
              <TableCell>
                <DocStatusBadge status={doc.status} />
              </TableCell>
              <TableCell className="text-right tabular-nums">
                {doc.chunk_count}
              </TableCell>
              <TableCell className="text-right tabular-nums text-muted-foreground">
                {fmtSize(doc.file_size)}
              </TableCell>
              <TableCell className="text-muted-foreground text-xs">
                {fmtDate(doc.created_at)}
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  );
}
