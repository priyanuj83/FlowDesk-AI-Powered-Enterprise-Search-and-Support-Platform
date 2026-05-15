/**
 * Static demo data for the simulated FlowDesk customer product (/app).
 * Separate from internal workspace collab state (collab-store).
 */

export type TaskStatus = "todo" | "in_progress" | "done" | "blocked";

export type TaskPriority = "low" | "medium" | "high";

export interface ProductMember {
  id: string;
  name: string;
  role: "Admin" | "Member" | "Viewer";
  initial: string;
}

export interface ProductProject {
  id: string;
  workspaceId: string;
  name: string;
  description: string;
  taskCount: number;
}

export interface ProductWorkspace {
  id: string;
  name: string;
  members: ProductMember[];
  projects: ProductProject[];
}

export interface ProductTask {
  id: string;
  workspaceId: string;
  projectId: string;
  title: string;
  assigneeName: string;
  /** Optional link to workspace member id for picker round-trip */
  assigneeMemberId?: string;
  status: TaskStatus;
  dueLabel: string | null;
  priority: TaskPriority;
}

export type AutomationRunStatus = "success" | "failed" | "skipped";

export interface AutomationRule {
  id: string;
  name: string;
  trigger: string;
  action: string;
  enabled: boolean;
}

export interface AutomationRun {
  id: string;
  ruleId: string;
  ruleName: string;
  at: string;
  status: AutomationRunStatus;
  detail: string;
}

export type IntegrationHealth = "connected" | "degraded" | "error" | "disconnected";

export interface IntegrationItem {
  id: string;
  name: string;
  description: string;
  health: IntegrationHealth;
  detail: string;
}

export interface RoleRow {
  capability: string;
  admin: boolean;
  member: boolean;
  viewer: boolean;
}

export interface AnalyticsKpi {
  id: string;
  label: string;
  value: string;
  delta: string;
  trend: "up" | "down" | "flat";
}

export interface BillingStub {
  planName: string;
  seats: number;
  renewalLabel: string;
  monthlyAmount: string;
}

/** Persisted client state for `/app` (product demo). */
export type ProductDemoState = {
  version: 1;
  currentWorkspaceId: string;
  workspaces: ProductWorkspace[];
  tasks: ProductTask[];
  integrations: IntegrationItem[];
};

export const PRODUCT_DEMO_STORAGE_KEY = "flowdesk_product_demo_v1";

export const ACTIVE_WORKSPACE_ID = "ws_acme";

export const PRODUCT_WORKSPACES: ProductWorkspace[] = [
  {
    id: ACTIVE_WORKSPACE_ID,
    name: "Acme Product",
    members: [
      { id: "m1", name: "Riley Chen", role: "Admin", initial: "R" },
      { id: "m2", name: "Morgan Blake", role: "Member", initial: "M" },
      { id: "m3", name: "Casey Nguyen", role: "Member", initial: "C" },
      { id: "m4", name: "Jamie Ortiz", role: "Viewer", initial: "J" },
    ],
    projects: [
      {
        id: "p1",
        workspaceId: ACTIVE_WORKSPACE_ID,
        name: "Q1 Launch",
        description: "Release checklist and GTM tasks.",
        taskCount: 12,
      },
      {
        id: "p2",
        workspaceId: ACTIVE_WORKSPACE_ID,
        name: "Integrations hardening",
        description: "Slack, Drive, and Jira reliability.",
        taskCount: 8,
      },
    ],
  },
  {
    id: "ws_ops",
    name: "Operations",
    members: [
      { id: "m1", name: "Riley Chen", role: "Admin", initial: "R" },
      { id: "m5", name: "Taylor Kim", role: "Member", initial: "T" },
    ],
    projects: [
      {
        id: "p3",
        workspaceId: "ws_ops",
        name: "Vendor review",
        description: "Annual vendor access audit.",
        taskCount: 5,
      },
    ],
  },
];

export const PRODUCT_TASKS: ProductTask[] = [
  {
    id: "t1",
    workspaceId: ACTIVE_WORKSPACE_ID,
    projectId: "p1",
    title: "Finalize Slack channel mapping for #customer-success",
    assigneeName: "Morgan Blake",
    assigneeMemberId: "m2",
    status: "in_progress",
    dueLabel: "Apr 14",
    priority: "high",
  },
  {
    id: "t2",
    workspaceId: ACTIVE_WORKSPACE_ID,
    projectId: "p2",
    title: "Investigate Jira webhook duplicate events",
    assigneeName: "Casey Nguyen",
    assigneeMemberId: "m3",
    status: "blocked",
    dueLabel: "Apr 13",
    priority: "high",
  },
  {
    id: "t3",
    workspaceId: ACTIVE_WORKSPACE_ID,
    projectId: "p1",
    title: "Approve workflow template: New hire onboarding",
    assigneeName: "Riley Chen",
    assigneeMemberId: "m1",
    status: "todo",
    dueLabel: "Apr 18",
    priority: "medium",
  },
  {
    id: "t4",
    workspaceId: ACTIVE_WORKSPACE_ID,
    projectId: "p2",
    title: "Verify Google Drive folder permissions sync",
    assigneeName: "Morgan Blake",
    assigneeMemberId: "m2",
    status: "done",
    dueLabel: "Apr 10",
    priority: "low",
  },
  {
    id: "t5",
    workspaceId: "ws_ops",
    projectId: "p3",
    title: "Export audit log for SOC2 sample",
    assigneeName: "Taylor Kim",
    assigneeMemberId: "m5",
    status: "in_progress",
    dueLabel: "Apr 20",
    priority: "medium",
  },
];

export const AUTOMATION_RULES: AutomationRule[] = [
  {
    id: "ar1",
    name: "Task overdue → Slack DM",
    trigger: "Task due date passed",
    action: "Send DM to assignee via Slack",
    enabled: true,
  },
  {
    id: "ar2",
    name: "New Jira issue → FlowDesk task",
    trigger: "Jira issue created in linked project",
    action: "Create linked task in FlowDesk",
    enabled: true,
  },
  {
    id: "ar3",
    name: "Weekly digest",
    trigger: "Every Monday 09:00 (workspace timezone)",
    action: "Email summary of open tasks",
    enabled: false,
  },
];

export const AUTOMATION_RUNS: AutomationRun[] = [
  {
    id: "run1",
    ruleId: "ar2",
    ruleName: "New Jira issue → FlowDesk task",
    at: "2026-04-12T14:22:00.000Z",
    status: "failed",
    detail: "Jira OAuth token expired — refresh required.",
  },
  {
    id: "run2",
    ruleId: "ar1",
    ruleName: "Task overdue → Slack DM",
    at: "2026-04-12T09:01:00.000Z",
    status: "success",
    detail: "DM sent to Morgan Blake.",
  },
  {
    id: "run3",
    ruleId: "ar2",
    ruleName: "New Jira issue → FlowDesk task",
    at: "2026-04-11T16:40:00.000Z",
    status: "success",
    detail: "Created task FD-4821.",
  },
];

export const INTEGRATIONS: IntegrationItem[] = [
  {
    id: "slack",
    name: "Slack",
    health: "connected",
    description: "Workspace notifications and DMs",
    detail: "Connected · 3 channels",
  },
  {
    id: "drive",
    name: "Google Drive",
    health: "degraded",
    description: "Attach files and sync folders",
    detail: "Sync delayed ~15 min",
  },
  {
    id: "jira",
    name: "Jira Cloud",
    health: "error",
    description: "Two-way issue sync",
    detail: "Auth error — reconnect in settings",
  },
];

export const ROLE_MATRIX: RoleRow[] = [
  {
    capability: "Manage workspace settings",
    admin: true,
    member: false,
    viewer: false,
  },
  {
    capability: "Create and edit projects",
    admin: true,
    member: true,
    viewer: false,
  },
  {
    capability: "Run automations",
    admin: true,
    member: true,
    viewer: false,
  },
  {
    capability: "Manage integrations & API keys",
    admin: true,
    member: false,
    viewer: false,
  },
  {
    capability: "View analytics",
    admin: true,
    member: true,
    viewer: true,
  },
  {
    capability: "View projects and tasks",
    admin: true,
    member: true,
    viewer: true,
  },
];

export const ANALYTICS_KPIS: AnalyticsKpi[] = [
  {
    id: "k1",
    label: "Tasks completed (30d)",
    value: "186",
    delta: "+12% vs prior",
    trend: "up",
  },
  {
    id: "k2",
    label: "Avg. cycle time",
    value: "3.2 d",
    delta: "−0.4 d",
    trend: "up",
  },
  {
    id: "k3",
    label: "Automation success rate",
    value: "94.1%",
    delta: "−1.2% vs prior",
    trend: "down",
  },
  {
    id: "k4",
    label: "Active integrations",
    value: "2 / 3",
    delta: "Jira needs attention",
    trend: "flat",
  },
];

export const BILLING_STUB: BillingStub = {
  planName: "FlowDesk Business",
  seats: 25,
  renewalLabel: "Renews May 1, 2026",
  monthlyAmount: "$499/mo",
};

export function getWorkspace(id: string): ProductWorkspace | undefined {
  return PRODUCT_WORKSPACES.find((w) => w.id === id);
}

export function activeWorkspace(): ProductWorkspace {
  return getWorkspace(ACTIVE_WORKSPACE_ID) ?? PRODUCT_WORKSPACES[0];
}
