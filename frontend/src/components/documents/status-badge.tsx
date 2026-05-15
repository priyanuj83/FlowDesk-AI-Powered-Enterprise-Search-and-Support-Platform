import { Badge } from "@/components/ui/badge";
import type { DocStatus, DocType, JobStatus } from "@/lib/types";

const DOC_STATUS_VARIANT: Record<DocStatus, "default" | "secondary" | "destructive" | "outline"> = {
  uploaded: "outline",
  processing: "secondary",
  indexed: "default",
  failed: "destructive",
};

export function DocStatusBadge({ status }: { status: DocStatus }) {
  return <Badge variant={DOC_STATUS_VARIANT[status]}>{status}</Badge>;
}

export const DOC_TYPE_LABELS: Record<DocType, string> = {
  product_doc: "Product Doc",
  billing_policy: "Billing Policy",
  troubleshooting: "Troubleshooting",
  api_doc: "API Doc",
  support_playbook: "Support Playbook",
};

export function DocTypeBadge({ docType }: { docType: DocType }) {
  return (
    <Badge variant="outline" className="font-normal">
      {DOC_TYPE_LABELS[docType] ?? docType}
    </Badge>
  );
}

const JOB_STATUS_VARIANT: Record<JobStatus, "default" | "secondary" | "destructive" | "outline"> = {
  pending: "outline",
  processing: "secondary",
  completed: "default",
  failed: "destructive",
};

export function JobStatusBadge({ status }: { status: JobStatus }) {
  return <Badge variant={JOB_STATUS_VARIANT[status]}>{status}</Badge>;
}
