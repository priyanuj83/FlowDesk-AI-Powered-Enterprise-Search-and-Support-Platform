import type {
  ClassificationResponse,
  AutomationRule,
  AutomationRuleListResponse,
  AutomationRunDetailResponse,
  AutomationRunListResponse,
  AutomationTestResponse,
  CreateTicketFromFindingResponse,
  DetectResponse,
  DismissResponse,
  DocumentListResponse,
  DocumentResponse,
  DocumentUploadResponse,
  ExtractionResponse,
  FindingDetailResponse,
  FindingListResponse,
  HealthResponse,
  JobResponse,
  PortalAssistantRequest,
  PortalAssistantResponse,
  QARequest,
  QAResponse,
  RoutingResponse,
  SummarizationResponse,
  TicketDetailResponse,
  TicketListResponse,
  TicketProcessResponse,
  TicketRequest,
} from "./types";

const BASE = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8000";

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`${BASE}${path}`, init);
  if (!res.ok) {
    const text = await res.text().catch(() => res.statusText);
    throw new Error(`${res.status}: ${text}`);
  }
  return res.json() as Promise<T>;
}

// ── Health ──────────────────────────────────────────────────────────

export function getHealth() {
  return request<HealthResponse>("/health");
}

// ── Documents ──────────────────────────────────────────────────────

export function getDocuments() {
  return request<DocumentListResponse>("/documents");
}

export function getDocument(id: string) {
  return request<DocumentResponse>(`/documents/${id}`);
}

export function uploadDocument(file: File) {
  const form = new FormData();
  form.append("file", file);
  return request<DocumentUploadResponse>("/documents/upload", {
    method: "POST",
    body: form,
  });
}

// ── Jobs ───────────────────────────────────────────────────────────

export function getJob(id: string) {
  return request<JobResponse>(`/jobs/${id}`);
}

// ── QA ─────────────────────────────────────────────────────────────

export function askQuestion(body: QARequest) {
  return request<QAResponse>("/qa/ask", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
}

export function askPortalAssistant(body: PortalAssistantRequest) {
  return request<PortalAssistantResponse>("/portal/assistant/ask", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
}

// ── Tickets ────────────────────────────────────────────────────────

export function getTickets(
  limit = 50,
  offset = 0,
  options?: { customerId?: string | null },
) {
  const q = new URLSearchParams({
    limit: String(limit),
    offset: String(offset),
  });
  if (options?.customerId != null && options.customerId !== "") {
    q.set("customer_id", options.customerId);
  }
  return request<TicketListResponse>(`/tickets?${q.toString()}`);
}

export function getTicket(id: string) {
  return request<TicketDetailResponse>(`/tickets/${id}`);
}

export function patchTicket(
  id: string,
  body: { status: "closed"; resolution_notes?: string | null },
) {
  return request<TicketDetailResponse>(`/tickets/${id}`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
}

export function classifyTicket(body: TicketRequest) {
  return request<ClassificationResponse>("/tickets/classify", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
}

export function summarizeTicket(body: TicketRequest) {
  return request<SummarizationResponse>("/tickets/summarize", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
}

export function extractTicket(body: TicketRequest) {
  return request<ExtractionResponse>("/tickets/extract", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
}

export function routeTicket(body: TicketRequest) {
  return request<RoutingResponse>("/tickets/route", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
}

export function processTicket(body: TicketRequest) {
  return request<TicketProcessResponse>("/tickets/process", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
}

// ── Proactive operations ───────────────────────────────────────────

export function getFindings(
  limit = 50,
  offset = 0,
  status?: string | null,
  tenantId = "demo",
) {
  const q = new URLSearchParams({
    limit: String(limit),
    offset: String(offset),
    tenant_id: tenantId,
  });
  if (status) q.set("status", status);
  return request<FindingListResponse>(`/operations/findings?${q.toString()}`);
}

export function getFinding(id: string) {
  return request<FindingDetailResponse>(`/operations/findings/${id}`);
}

export function dismissFinding(id: string) {
  return request<DismissResponse>(`/operations/findings/${id}/dismiss`, {
    method: "POST",
  });
}

export function createTicketFromFinding(id: string) {
  return request<CreateTicketFromFindingResponse>(
    `/operations/findings/${id}/create-ticket`,
    { method: "POST" },
  );
}

export function runProactiveDetect(sinceHours = 24) {
  return request<DetectResponse>("/operations/detect", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ since_hours: sinceHours }),
  });
}

// ── Automations ───────────────────────────────────────────────────

export function getAutomationRules(tenantId = "demo") {
  const q = new URLSearchParams({ tenant_id: tenantId });
  return request<AutomationRuleListResponse>(`/automations/rules?${q.toString()}`);
}

export function createAutomationRule(
  body: Pick<
    AutomationRule,
    "name" | "description" | "enabled" | "trigger_type" | "conditions" | "actions"
  > & { tenant_id?: string },
) {
  return request<AutomationRule>("/automations/rules", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
}

export function patchAutomationRule(
  id: string,
  body: Partial<Pick<AutomationRule, "name" | "description" | "enabled" | "conditions" | "actions">>,
) {
  return request<AutomationRule>(`/automations/rules/${id}`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
}

export function getAutomationRuns(options?: {
  tenantId?: string;
  limit?: number;
  offset?: number;
  triggerRefType?: string;
  triggerRefId?: string;
}) {
  const q = new URLSearchParams({
    tenant_id: options?.tenantId ?? "demo",
    limit: String(options?.limit ?? 50),
    offset: String(options?.offset ?? 0),
  });
  if (options?.triggerRefType) q.set("trigger_ref_type", options.triggerRefType);
  if (options?.triggerRefId) q.set("trigger_ref_id", options.triggerRefId);
  return request<AutomationRunListResponse>(`/automations/runs?${q.toString()}`);
}

export function getAutomationRun(id: string) {
  return request<AutomationRunDetailResponse>(`/automations/runs/${id}`);
}

export function approveAutomation(approvalId: string, decidedBy = "demo-agent") {
  return request<AutomationRunDetailResponse>(
    `/automations/approvals/${approvalId}/approve`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ decided_by: decidedBy }),
    },
  );
}

export function rejectAutomation(approvalId: string, decidedBy = "demo-agent") {
  return request<AutomationRunDetailResponse>(
    `/automations/approvals/${approvalId}/reject`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ decided_by: decidedBy }),
    },
  );
}

export function testAutomationRule(body: {
  finding_id: string;
  rule_id?: string | null;
  tenant_id?: string;
}) {
  return request<AutomationTestResponse>("/automations/test", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
}
