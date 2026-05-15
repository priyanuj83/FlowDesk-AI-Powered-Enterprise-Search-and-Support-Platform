// ── Health ──────────────────────────────────────────────────────────

export interface HealthResponse {
  status: "ok" | "degraded";
  services: Record<string, string>;
}

// ── Documents ──────────────────────────────────────────────────────

export type DocType =
  | "product_doc"
  | "billing_policy"
  | "troubleshooting"
  | "api_doc"
  | "support_playbook";

export type DocStatus = "uploaded" | "processing" | "indexed" | "failed";

export interface DocumentResponse {
  id: string;
  filename: string;
  doc_type: DocType;
  status: DocStatus;
  file_size: number | null;
  chunk_count: number;
  created_at: string;
  updated_at: string | null;
}

export interface DocumentListResponse {
  documents: DocumentResponse[];
  total: number;
}

export interface DocumentUploadResponse {
  id: string;
  filename: string;
  doc_type: DocType;
  status: DocStatus;
  job_id: string;
  message: string;
}

// ── Jobs ───────────────────────────────────────────────────────────

export type JobStatus = "pending" | "processing" | "completed" | "failed";

export interface JobResponse {
  id: string;
  document_id: string;
  status: JobStatus;
  error_message: string | null;
  started_at: string | null;
  completed_at: string | null;
  created_at: string;
}

// ── QA ─────────────────────────────────────────────────────────────

export interface QARequest {
  question: string;
  doc_type_filter?: string | null;
  /** Customer portal: exclude internal playbooks from retrieval */
  customer_safe?: boolean;
}

export interface Citation {
  document: string;
  section: string;
  chunk_text: string;
}

export interface RetrievedChunk {
  text: string;
  document: string;
  section: string | null;
  score: number;
}

export interface QAResponse {
  answer: string;
  citations: Citation[];
  retrieved_chunks: RetrievedChunk[];
  model: string;
  tokens_used: Record<string, number>;
  handoff_required: boolean;
  handoff_reason: string | null;
}

// ── Portal assistant ──────────────────────────────────────────────

export interface PortalAssistantRequest {
  question: string;
  customer_id?: string | null;
  conversation_context?: string[];
}

export interface TicketOffer {
  subject: string;
  body: string;
  category: string;
  reason: string;
  confidence: number;
  original_question: string;
}

export interface PortalAssistantAnswerResponse extends QAResponse {
  mode: "answer";
}

export interface PortalAssistantTicketOfferResponse {
  mode: "ticket_offer";
  answer: null;
  citations: [];
  retrieved_chunks: [];
  model: string;
  tokens_used: Record<string, number>;
  handoff_required: boolean;
  handoff_reason: string | null;
  message: string;
  ticket_offer: TicketOffer;
}

export type PortalAssistantResponse =
  | PortalAssistantAnswerResponse
  | PortalAssistantTicketOfferResponse;

// ── Tickets ────────────────────────────────────────────────────────

export interface TicketRequest {
  subject?: string | null;
  body: string;
  customer_id?: string | null;
}

export interface ClassificationResult {
  category: string;
  confidence: number;
  reasoning: string;
}

export interface SummarizationResult {
  summary: string;
  key_points: string[];
  customer_sentiment: string;
  action_required: string;
}

export interface ExtractionResult {
  issue_type: string;
  urgency: string;
  affected_feature?: string | null;
  customer_impact: string;
  requested_action?: string | null;
  deadlines?: string | null;
  risk_indicators: string[];
}

export interface RoutingResult {
  team: string;
  priority: string;
  escalation_needed: boolean;
  routing_reasoning: string;
}

export interface ClassificationResponse {
  run_id: string;
  classification: ClassificationResult;
  model: string;
  tokens_used: Record<string, number>;
}

export interface SummarizationResponse {
  run_id: string;
  summarization: SummarizationResult;
  model: string;
  tokens_used: Record<string, number>;
}

export interface ExtractionResponse {
  run_id: string;
  extraction: ExtractionResult;
  model: string;
  tokens_used: Record<string, number>;
}

export interface RoutingResponse {
  run_id: string;
  routing: RoutingResult;
  model: string;
  tokens_used: Record<string, number>;
}

export interface TicketProcessResponse {
  run_id: string;
  ticket_id: string;
  classification: ClassificationResult;
  summarization: SummarizationResult;
  extraction: ExtractionResult;
  routing: RoutingResult;
  total_duration_ms: number;
  tokens_used: Record<string, number>;
  model: string;
  status: string;
  handoff_required: boolean;
  handoff_reason: string | null;
}

export interface TicketListItem {
  id: string;
  customer_id: string | null;
  subject: string | null;
  status: string;
  priority: string | null;
  run_id: string | null;
  created_at: string;
  processed_at: string | null;
  category?: string | null;
  summary_preview?: string | null;
  urgency?: string | null;
  routed_team?: string | null;
  escalation_needed?: boolean | null;
}

export interface TicketListResponse {
  tickets: TicketListItem[];
  total: number;
}

export interface TicketDetailResponse {
  id: string;
  customer_id: string | null;
  subject: string | null;
  body: string;
  category: string | null;
  category_confidence: number | null;
  summary: string | null;
  extracted_fields: Record<string, unknown> | null;
  routed_team: string | null;
  priority: string | null;
  escalation_needed: boolean | null;
  resolution_notes: string | null;
  feedback_score: number | null;
  run_id: string | null;
  /** Lifecycle: pending, processing, open, closed, or failed. */
  status: string;
  created_at: string;
  processed_at: string | null;
  closed_at: string | null;
}

// ── Proactive operations ───────────────────────────────────────────

export interface FindingListItem {
  id: string;
  fingerprint: string;
  event_type: string;
  status: string;
  risk_score: number;
  confidence: number;
  summary: string | null;
  policy_decision: string | null;
  recommended_team: string | null;
  recommended_priority: string | null;
  linked_ticket_id: string | null;
  created_at: string;
  updated_at: string | null;
}

export interface FindingListResponse {
  findings: FindingListItem[];
  total: number;
}

export interface FindingDetailResponse extends FindingListItem {
  evidence: Record<string, unknown> | null;
}

export interface DismissResponse {
  id: string;
  status: string;
}

export interface CreateTicketFromFindingResponse {
  finding_id: string;
  ticket_id: string;
  run_id: string | null;
}

export interface DetectResponse {
  run_id: string;
  finding_ids: string[];
  candidates: number;
  workflow: Record<string, unknown>;
}

// ── Automations ───────────────────────────────────────────────────

export interface AutomationRule {
  id: string;
  tenant_id: string;
  name: string;
  description: string | null;
  enabled: boolean;
  trigger_type: string;
  conditions: Record<string, unknown>;
  actions: Array<Record<string, unknown>>;
  created_at: string;
  updated_at: string | null;
}

export interface AutomationRuleListResponse {
  rules: AutomationRule[];
  total: number;
}

export interface AutomationRunListItem {
  id: string;
  rule_id: string | null;
  rule_name: string | null;
  tenant_id: string;
  trigger_type: string;
  trigger_ref_type: string;
  trigger_ref_id: string;
  status: string;
  summary: string | null;
  error: string | null;
  created_at: string;
  updated_at: string | null;
  completed_at: string | null;
}

export interface AutomationRunStep {
  id: string;
  run_id: string;
  step_key: string;
  action_type: string;
  status: string;
  input: Record<string, unknown> | null;
  output: Record<string, unknown> | null;
  error: string | null;
  order_index: number;
  created_at: string;
  updated_at: string | null;
  completed_at: string | null;
}

export interface AutomationApproval {
  id: string;
  run_id: string;
  step_id: string;
  status: string;
  reason: string | null;
  decided_by: string | null;
  decided_at: string | null;
  created_at: string;
  updated_at: string | null;
}

export interface AutomationRunListResponse {
  runs: AutomationRunListItem[];
  total: number;
}

export interface AutomationRunDetailResponse extends AutomationRunListItem {
  steps: AutomationRunStep[];
  approvals: AutomationApproval[];
}

export interface AutomationTestResponse {
  matched: boolean;
  reason: string | null;
  planned_actions: Array<Record<string, unknown>>;
}
