/** Display helpers for persisted ticket rows (list + detail). */

/** First 8 characters of the ticket UUID, lowercase (matches run_id snippet style). */
export function shortTicketId(id: string): string {
  if (!id?.trim()) return "—";
  return id.trim().slice(0, 8).toLowerCase();
}
