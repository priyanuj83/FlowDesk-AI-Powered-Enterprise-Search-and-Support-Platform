import type { TicketListItem } from "@/lib/types";

/** User-facing hint for how to treat the ticket (no extra LLM). */
export function triageDispositionHint(t: TicketListItem): string {
  if (t.escalation_needed === true) {
    return "Escalation suggested";
  }
  const u = (t.urgency ?? "").trim().toLowerCase();
  const relaxedUrgency = u === "low" || u === "medium" || u === "";
  if (t.category === "feature_usage" && relaxedUrgency) {
    return "Likely documentation / how-to";
  }
  return "Action likely required";
}

function priorityRank(p: string | null | undefined): number {
  const k = (p ?? "").trim().toLowerCase();
  if (k === "critical" || k === "p1") return 0;
  if (k === "high" || k === "p2") return 1;
  if (k === "medium" || k === "p3") return 2;
  if (k === "low" || k === "p4") return 3;
  return 4;
}

function urgencyRank(u: string | null | undefined): number {
  const k = (u ?? "").trim().toLowerCase();
  if (k === "critical") return 0;
  if (k === "high") return 1;
  if (k === "medium") return 2;
  if (k === "low") return 3;
  return 4;
}

function statusRank(s: string): number {
  if (s === "failed") return 0;
  if (s === "pending" || s === "processing") return 1;
  if (s === "closed") return 4;
  return 2;
}

/** Tickets that should surface in the “needs attention now” bucket. */
export function needsAttentionNow(t: TicketListItem): boolean {
  const st = t.status;
  if (st === "closed") {
    return false;
  }
  if (st === "failed" || st === "pending" || st === "processing") {
    return true;
  }
  if (t.escalation_needed === true) {
    return true;
  }
  const pr = priorityRank(t.priority);
  if (pr <= 1) {
    return true;
  }
  const ur = urgencyRank(t.urgency);
  if (ur <= 1) {
    return true;
  }
  return false;
}

/** Sort: pipeline issues first, then priority, urgency, escalation, recency. */
export function compareTicketsForTriage(a: TicketListItem, b: TicketListItem): number {
  const sr = statusRank(a.status) - statusRank(b.status);
  if (sr !== 0) return sr;

  const pr = priorityRank(a.priority) - priorityRank(b.priority);
  if (pr !== 0) return pr;

  const ur = urgencyRank(a.urgency) - urgencyRank(b.urgency);
  if (ur !== 0) return ur;

  const ea = a.escalation_needed === true ? 0 : 1;
  const eb = b.escalation_needed === true ? 0 : 1;
  if (ea !== eb) return ea - eb;

  const ta = new Date(a.created_at).getTime();
  const tb = new Date(b.created_at).getTime();
  return tb - ta;
}

export function sortTicketsForTriage(list: TicketListItem[]): TicketListItem[] {
  return [...list].sort(compareTicketsForTriage);
}
