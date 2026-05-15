/** Queue priority from routing (and legacy P1–P4) → display label + badge style */

const LEGACY: Record<string, string> = {
  p1: "Critical",
  p2: "High",
  p3: "Medium",
  p4: "Low",
};

const SEMANTIC: Record<string, string> = {
  critical: "Critical",
  high: "High",
  medium: "Medium",
  low: "Low",
};

function normalizedKey(raw: string | null | undefined): string {
  if (raw == null || raw === "") return "";
  return raw.trim().toLowerCase();
}

export function formatQueuePriority(raw: string | null | undefined): string {
  const key = normalizedKey(raw);
  if (!key) return "—";
  return LEGACY[key] ?? SEMANTIC[key] ?? raw!.trim();
}

export function queuePriorityBadgeVariant(
  raw: string | null | undefined,
): "default" | "secondary" | "destructive" | "outline" {
  const key = normalizedKey(raw);
  if (key === "critical" || key === "p1") return "destructive";
  if (key === "high" || key === "p2") return "destructive";
  if (key === "medium" || key === "p3") return "secondary";
  return "outline";
}
