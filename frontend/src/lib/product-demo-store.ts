import type {
  IntegrationHealth,
  IntegrationItem,
  ProductDemoState,
  ProductMember,
  ProductProject,
  ProductTask,
  ProductWorkspace,
  TaskPriority,
  TaskStatus,
} from "./product-demo-data";
import {
  ACTIVE_WORKSPACE_ID,
  INTEGRATIONS,
  PRODUCT_DEMO_STORAGE_KEY,
  PRODUCT_TASKS,
  PRODUCT_WORKSPACES,
} from "./product-demo-data";

export type { ProductDemoState } from "./product-demo-data";

export const PRODUCT_DEMO_SCHEMA_VERSION = 1 as const;

function newId(prefix: string): string {
  if (typeof crypto !== "undefined" && crypto.randomUUID) {
    return `${prefix}_${crypto.randomUUID()}`;
  }
  return `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 9)}`;
}

function cloneSeed(): ProductDemoState {
  return {
    version: PRODUCT_DEMO_SCHEMA_VERSION,
    currentWorkspaceId: ACTIVE_WORKSPACE_ID,
    workspaces: structuredClone(PRODUCT_WORKSPACES),
    tasks: structuredClone(PRODUCT_TASKS),
    integrations: structuredClone(INTEGRATIONS),
  };
}

/** SSR-safe initial state (matches server render before hydration). */
export function initialProductDemoStateForSSR(): ProductDemoState {
  return cloneSeed();
}

function migrate(raw: unknown): ProductDemoState {
  if (!raw || typeof raw !== "object") return cloneSeed();
  const o = raw as Record<string, unknown>;
  if (o.version !== PRODUCT_DEMO_SCHEMA_VERSION) return cloneSeed();
  if (!Array.isArray(o.workspaces) || !Array.isArray(o.tasks)) return cloneSeed();
  const workspaces = o.workspaces as ProductWorkspace[];
  const tasks = (o.tasks as ProductTask[]).map((t) => ({
    ...t,
    priority: t.priority ?? ("medium" satisfies TaskPriority),
  }));
  if (workspaces.length === 0) return cloneSeed();
  return {
    version: PRODUCT_DEMO_SCHEMA_VERSION,
    currentWorkspaceId: String(o.currentWorkspaceId || workspaces[0].id),
    workspaces,
    tasks,
    integrations: Array.isArray(o.integrations)
      ? (o.integrations as IntegrationItem[])
      : structuredClone(INTEGRATIONS),
  };
}

export function loadProductDemoState(): ProductDemoState {
  if (typeof window === "undefined") return cloneSeed();
  try {
    const raw = window.localStorage.getItem(PRODUCT_DEMO_STORAGE_KEY);
    if (!raw) return cloneSeed();
    return migrate(JSON.parse(raw));
  } catch {
    return cloneSeed();
  }
}

export function saveProductDemoState(state: ProductDemoState): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(
      PRODUCT_DEMO_STORAGE_KEY,
      JSON.stringify({ ...state, version: PRODUCT_DEMO_SCHEMA_VERSION }),
    );
  } catch {
    /* quota */
  }
}

function recalcProjectTaskCounts(state: ProductDemoState): ProductDemoState {
  const workspaces = state.workspaces.map((ws) => ({
    ...ws,
    projects: ws.projects.map((p) => ({
      ...p,
      taskCount: state.tasks.filter((t) => t.projectId === p.id).length,
    })),
  }));
  return { ...state, workspaces };
}

function formatDueLabel(isoDate: string): string {
  try {
    const d = new Date(`${isoDate}T12:00:00`);
    return d.toLocaleDateString(undefined, {
      month: "short",
      day: "numeric",
      year: "numeric",
    });
  } catch {
    return isoDate;
  }
}

function parseInviteEmails(raw: string): string[] {
  return raw
    .split(/[\s,;]+/g)
    .map((s) => s.trim())
    .filter(Boolean);
}

function memberFromEmail(
  email: string,
  role: ProductMember["role"],
  index: number,
): ProductMember {
  const local = email.includes("@") ? email.split("@")[0]! : email;
  const name =
    local.length > 0
      ? local.charAt(0).toUpperCase() + local.slice(1).replace(/[._-]/g, " ")
      : `Invitee ${index + 1}`;
  const initial = name.charAt(0).toUpperCase() || "?";
  return {
    id: newId("inv"),
    name,
    role,
    initial,
  };
}

export function createWorkspaceAction(
  state: ProductDemoState,
  input: {
    name: string;
    teamProjectLabel?: string;
    inviteEmailsRaw: string;
    defaultRole: ProductMember["role"];
  },
): ProductDemoState {
  const name = input.name.trim();
  if (!name) return state;

  const wsId = newId("ws");
  const projectId = newId("p");
  const creator: ProductMember = {
    id: newId("u"),
    name: "You",
    role: "Admin",
    initial: "Y",
  };

  const emails = parseInviteEmails(input.inviteEmailsRaw);
  const invited = emails.map((em, i) =>
    memberFromEmail(em, input.defaultRole, i),
  );

  const projectName = input.teamProjectLabel?.trim() || "General";
  const project: ProductProject = {
    id: projectId,
    workspaceId: wsId,
    name: projectName,
    description: "Starter project for this workspace.",
    taskCount: 0,
  };

  const workspace: ProductWorkspace = {
    id: wsId,
    name,
    members: [creator, ...invited],
    projects: [project],
  };

  return recalcProjectTaskCounts({
    ...state,
    currentWorkspaceId: wsId,
    workspaces: [...state.workspaces, workspace],
  });
}

export function createTaskAction(
  state: ProductDemoState,
  input: {
    workspaceId: string;
    title: string;
    assigneeMemberId: string;
    dueDate: string | null;
    priority: TaskPriority;
    status: TaskStatus;
  },
): ProductDemoState {
  const title = input.title.trim();
  if (!title) return state;

  const ws = state.workspaces.find((w) => w.id === input.workspaceId);
  if (!ws || ws.projects.length === 0) return state;

  const member = ws.members.find((m) => m.id === input.assigneeMemberId);
  if (!member) return state;

  const projectId = ws.projects[0]!.id;
  const dueLabel = input.dueDate ? formatDueLabel(input.dueDate) : null;

  const task: ProductTask = {
    id: newId("t"),
    workspaceId: input.workspaceId,
    projectId,
    title,
    assigneeName: member.name,
    assigneeMemberId: member.id,
    status: input.status,
    dueLabel,
    priority: input.priority,
  };

  return recalcProjectTaskCounts({
    ...state,
    tasks: [...state.tasks, task],
  });
}

export function updateTaskStatusAction(
  state: ProductDemoState,
  taskId: string,
  status: TaskStatus,
): ProductDemoState {
  const tasks = state.tasks.map((t) =>
    t.id === taskId ? { ...t, status } : t,
  );
  return recalcProjectTaskCounts({ ...state, tasks });
}

export function setCurrentWorkspaceIdAction(
  state: ProductDemoState,
  id: string,
): ProductDemoState {
  if (!state.workspaces.some((w) => w.id === id)) return state;
  return { ...state, currentWorkspaceId: id };
}

const INTEGRATION_COPY: Record<
  string,
  Record<IntegrationHealth, { detail: string }>
> = {
  slack: {
    connected: { detail: "Connected · 3 channels" },
    degraded: { detail: "Intermittent delivery delays" },
    error: { detail: "Connection failed — try reconnect" },
    disconnected: { detail: "Not connected" },
  },
  drive: {
    connected: { detail: "Sync up to date" },
    degraded: { detail: "Sync delayed ~15 min" },
    error: { detail: "Folder access error — reconnect" },
    disconnected: { detail: "Drive not linked" },
  },
  jira: {
    connected: { detail: "Two-way sync active" },
    degraded: { detail: "Webhook backlog clearing" },
    error: { detail: "Auth error — reconnect in settings" },
    disconnected: { detail: "Jira not linked" },
  },
};

export function setIntegrationHealthAction(
  state: ProductDemoState,
  integrationId: string,
  health: IntegrationHealth,
): ProductDemoState {
  const integrations = state.integrations.map((i) => {
    if (i.id !== integrationId) return i;
    const copy = INTEGRATION_COPY[integrationId]?.[health];
    return {
      ...i,
      health,
      detail: copy?.detail ?? i.detail,
    };
  });
  return { ...state, integrations };
}

export function reconnectIntegrationAction(
  state: ProductDemoState,
  integrationId: string,
): ProductDemoState {
  return setIntegrationHealthAction(state, integrationId, "connected");
}

export function disconnectIntegrationAction(
  state: ProductDemoState,
  integrationId: string,
): ProductDemoState {
  return setIntegrationHealthAction(state, integrationId, "disconnected");
}

export function resetProductDemoAction(): ProductDemoState {
  return cloneSeed();
}
