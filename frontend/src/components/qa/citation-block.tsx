"use client";

import { useState } from "react";
import { ChevronDown, ChevronRight, FileText } from "lucide-react";
import type { Citation } from "@/lib/types";

export function CitationBlock({ citations }: { citations: Citation[] }) {
  const [open, setOpen] = useState(false);

  if (citations.length === 0) return null;

  return (
    <div className="mt-3 border rounded-md text-sm">
      <button
        onClick={() => setOpen((o) => !o)}
        className="flex w-full items-center gap-2 px-3 py-2 text-left text-muted-foreground hover:bg-muted/40 transition-colors"
      >
        {open ? (
          <ChevronDown className="h-3.5 w-3.5" />
        ) : (
          <ChevronRight className="h-3.5 w-3.5" />
        )}
        <span className="font-medium">
          {citations.length} citation{citations.length > 1 ? "s" : ""}
        </span>
      </button>

      {open && (
        <div className="divide-y">
          {citations.map((c, i) => (
            <div key={i} className="px-3 py-2 space-y-1">
              <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
                <FileText className="h-3 w-3" />
                <span className="font-medium">{c.document}</span>
                {c.section && <span>— {c.section}</span>}
              </div>
              <p className="text-xs leading-relaxed text-foreground/80 whitespace-pre-wrap">
                {c.chunk_text}
              </p>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
