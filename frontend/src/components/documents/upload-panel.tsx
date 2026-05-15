"use client";

import { useCallback, useRef, useState } from "react";
import { Upload, FileUp, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { uploadDocument } from "@/lib/api";
import { usePollJob } from "@/hooks/use-poll-job";
import { JobStatusBadge, DOC_TYPE_LABELS } from "./status-badge";
import { toast } from "sonner";

interface Props {
  onUploaded: () => void;
}

export function UploadPanel({ onUploaded }: Props) {
  const fileRef = useRef<HTMLInputElement>(null);
  const [file, setFile] = useState<File | null>(null);
  const [uploading, setUploading] = useState(false);
  const { job, polling, start: pollJob } = usePollJob();

  const handleDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    const f = e.dataTransfer.files[0];
    if (f) setFile(f);
  }, []);

  const submit = async () => {
    if (!file) return;
    setUploading(true);
    try {
      const res = await uploadDocument(file);
      const typeLabel = DOC_TYPE_LABELS[res.doc_type] ?? res.doc_type;
      toast.success(`${res.filename} — ${typeLabel}. ${res.message}`);
      pollJob(res.job_id);
      setFile(null);
      if (fileRef.current) fileRef.current.value = "";
      onUploaded();
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : "Upload failed");
    } finally {
      setUploading(false);
    }
  };

  return (
    <div className="rounded-lg border p-5 space-y-4">
      <h3 className="text-sm font-medium">Upload Document</h3>

      {/* Dropzone */}
      <div
        onDragOver={(e) => e.preventDefault()}
        onDrop={handleDrop}
        onClick={() => fileRef.current?.click()}
        className="flex cursor-pointer flex-col items-center gap-2 rounded-md border border-dashed p-8 text-center text-sm text-muted-foreground transition-colors hover:border-foreground/30"
      >
        <Upload className="h-6 w-6" />
        {file ? (
          <span className="font-medium text-foreground">{file.name}</span>
        ) : (
          <span>
            Drop a <code>.md</code> or <code>.txt</code> file here, or click to
            browse
          </span>
        )}
        <input
          ref={fileRef}
          type="file"
          accept=".md,.txt"
          className="hidden"
          onChange={(e) => setFile(e.target.files?.[0] ?? null)}
        />
      </div>

      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-xs text-muted-foreground">
          Type is detected automatically from the file name and content.
        </p>
        <Button onClick={submit} disabled={!file || uploading} size="sm" className="w-full sm:w-auto shrink-0">
          {uploading ? (
            <Loader2 className="mr-2 h-4 w-4 animate-spin" />
          ) : (
            <FileUp className="mr-2 h-4 w-4" />
          )}
          Upload
        </Button>
      </div>

      {/* Job status */}
      {(polling || job) && (
        <div className="flex items-center gap-2 text-sm">
          {polling && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
          <span className="text-muted-foreground">Ingestion job:</span>
          {job && <JobStatusBadge status={job.status} />}
          {job?.error_message && (
            <span className="text-xs text-red-500">{job.error_message}</span>
          )}
        </div>
      )}
    </div>
  );
}
