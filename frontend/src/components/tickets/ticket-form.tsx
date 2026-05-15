"use client";

import { useState } from "react";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import type { TicketRequest } from "@/lib/types";

interface Props {
  onSubmit: (req: TicketRequest) => void;
  loading: boolean;
  children?: React.ReactNode;
  /** When set, customer ID field is hidden and this value is always sent. */
  fixedCustomerId?: string | null;
  /** Heading and labels for customer-facing vs internal forms */
  variant?: "default" | "portal";
  /** Prefill from URL (e.g. product app “Report issue”). Remount with `key` when query changes. */
  initialSubject?: string | null;
  initialBody?: string | null;
}

export function TicketForm({
  onSubmit,
  loading,
  children,
  fixedCustomerId,
  variant = "default",
  initialSubject,
  initialBody,
}: Props) {
  const [subject, setSubject] = useState(() => initialSubject ?? "");
  const [body, setBody] = useState(() => initialBody ?? "");
  const [customerId, setCustomerId] = useState("");

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (body.trim().length < 10) return;
    const cid =
      fixedCustomerId !== undefined
        ? fixedCustomerId?.trim() || null
        : customerId.trim() || null;
    onSubmit({
      subject: subject.trim() || null,
      body: body.trim(),
      customer_id: cid,
    });
  };

  const portal = variant === "portal";

  return (
    <form onSubmit={handleSubmit} className="space-y-4 rounded-lg border p-5">
      <h3 className="text-sm font-medium">
        {portal ? "Describe your issue" : "Ticket input"}
      </h3>

      <div
        className={
          fixedCustomerId !== undefined
            ? "space-y-3"
            : "grid gap-3 sm:grid-cols-2"
        }
      >
        <div className="space-y-1.5">
          <label className="text-xs font-medium text-muted-foreground">
            {portal ? "Subject" : "Subject"}{" "}
            <span className="text-muted-foreground/50">(optional)</span>
          </label>
          <Input
            value={subject}
            onChange={(e) => setSubject(e.target.value)}
            placeholder="Brief subject line"
            disabled={loading}
          />
        </div>
        {fixedCustomerId === undefined && (
          <div className="space-y-1.5">
            <label className="text-xs font-medium text-muted-foreground">
              Customer ID{" "}
              <span className="text-muted-foreground/50">(optional)</span>
            </label>
            <Input
              value={customerId}
              onChange={(e) => setCustomerId(e.target.value)}
              placeholder="e.g. CUST-1234"
              disabled={loading}
            />
          </div>
        )}
      </div>

      <div className="space-y-1.5">
        <label className="text-xs font-medium text-muted-foreground">
          {portal ? "Details" : "Ticket body"}{" "}
          <span className="text-red-500">*</span>
        </label>
        <Textarea
          value={body}
          onChange={(e) => setBody(e.target.value)}
          placeholder={
            portal
              ? "What happened? What do you need? (min 10 characters)"
              : "Describe the issue (min 10 characters)…"
          }
          rows={5}
          disabled={loading}
        />
      </div>

      {/* Action buttons injected by parent */}
      <div className="flex flex-wrap gap-2">{children}</div>
    </form>
  );
}
