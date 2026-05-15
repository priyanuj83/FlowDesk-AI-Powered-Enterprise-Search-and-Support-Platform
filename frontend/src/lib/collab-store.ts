import type {
  ActivityItem,
  CollabState,
  MockMember,
  OnboardingState,
  Workspace,
  WorkspaceTask,
} from "./collab-types";

export const COLLAB_STORAGE_KEY = "flowdesk_collab_v1";
const SCHEMA_VERSION = 1;

/** Stable id for the default “General” workspace so SSR and first client paint match. */
export const SEED_GENERAL_WORKSPACE_ID =
  "00000000-0000-4000-8000-000000000001";

/** Fixed timestamps so seeded activity/workspace rows match server vs client HTML. */
const SEED_ISO_TIME = "2026-01-01T00:00:00.000Z";

const DEFAULT_MEMBERS: MockMember[] = [
  { id: "m1", name: "Alex Rivera", role: "Admin", initial: "A" },
  { id: "m2", name: "Jordan Lee", role: "Agent", initial: "J" },
  { id: "m3", name: "Sam Patel", role: "Agent", initial: "S" },
  { id: "m4", name: "You", role: "Agent", initial: "Y" },
];

function defaultWorkspaceId(): string {
  if (typeof crypto !== "undefined" && crypto.randomUUID) {
    return crypto.randomUUID();
  }
  return `ws_${Date.now()}`;
}

function seedState(): CollabState {
  const wid = SEED_GENERAL_WORKSPACE_ID;
  const general: Workspace = {
    id: wid,
    name: "General",
    createdAt: SEED_ISO_TIME,
    members: DEFAULT_MEMBERS,
  };
  return {
    version: SCHEMA_VERSION,
    currentWorkspaceId: wid,
    workspaces: [general],
    tasks: [],
    activity: [
      {
        id: `act_${wid}_seed`,
        workspaceId: wid,
        kind: "workspace_created",
        message: `Workspace “${general.name}” is ready for your team.`,
        at: SEED_ISO_TIME,
      },
    ],
    onboarding: {
      createdWorkspace: false,
      invitedTeam: false,
      uploadedDocs: false,
      ranFirstTicket: false,
    },
  };
}

/** Initial state for React state before reading `localStorage` (must match server render). */
export function initialCollabStateForSSR(): CollabState {
  return seedState();
}

function migrate(raw: unknown): CollabState {
  if (!raw || typeof raw !== "object") return seedState();
  const o = raw as Record<string, unknown>;
  if (o.version !== SCHEMA_VERSION || !Array.isArray(o.workspaces)) {
    return seedState();
  }
  const workspaces = o.workspaces as Workspace[];
  if (workspaces.length === 0) return seedState();
  return {
    version: SCHEMA_VERSION,
    currentWorkspaceId: String(o.currentWorkspaceId || workspaces[0].id),
    workspaces,
    tasks: Array.isArray(o.tasks) ? (o.tasks as WorkspaceTask[]) : [],
    activity: Array.isArray(o.activity) ? (o.activity as ActivityItem[]) : [],
    onboarding: {
      createdWorkspace: Boolean((o.onboarding as OnboardingState)?.createdWorkspace),
      invitedTeam: Boolean((o.onboarding as OnboardingState)?.invitedTeam),
      uploadedDocs: Boolean((o.onboarding as OnboardingState)?.uploadedDocs),
      ranFirstTicket: Boolean((o.onboarding as OnboardingState)?.ranFirstTicket),
    },
  };
}

export function loadCollabState(): CollabState {
  if (typeof window === "undefined") return seedState();
  try {
    const raw = window.localStorage.getItem(COLLAB_STORAGE_KEY);
    if (!raw) return seedState();
    return migrate(JSON.parse(raw));
  } catch {
    return seedState();
  }
}

export function saveCollabState(state: CollabState): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(
      COLLAB_STORAGE_KEY,
      JSON.stringify({ ...state, version: SCHEMA_VERSION }),
    );
  } catch {
    /* ignore quota */
  }
}

export function newId(prefix: string): string {
  if (typeof crypto !== "undefined" && crypto.randomUUID) {
    return `${prefix}_${crypto.randomUUID()}`;
  }
  return `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 9)}`;
}

export function createWorkspace(name: string, state: CollabState): CollabState {
  const id = defaultWorkspaceId();
  const ws: Workspace = {
    id,
    name: name.trim() || "Untitled workspace",
    createdAt: new Date().toISOString(),
    members: DEFAULT_MEMBERS.map((m) => ({ ...m })),
  };
  const activity: ActivityItem = {
    id: newId("act"),
    workspaceId: id,
    kind: "workspace_created",
    message: `Created workspace “${ws.name}”.`,
    at: new Date().toISOString(),
  };
  return {
    ...state,
    workspaces: [...state.workspaces, ws],
    currentWorkspaceId: id,
    activity: [activity, ...state.activity].slice(0, 200),
    onboarding: { ...state.onboarding, createdWorkspace: true },
  };
}

export function renameWorkspace(
  workspaceId: string,
  name: string,
  state: CollabState,
): CollabState {
  return {
    ...state,
    workspaces: state.workspaces.map((w) =>
      w.id === workspaceId ? { ...w, name: name.trim() || w.name } : w,
    ),
  };
}

export function setCurrentWorkspace(
  workspaceId: string,
  state: CollabState,
): CollabState {
  if (!state.workspaces.some((w) => w.id === workspaceId)) return state;
  return { ...state, currentWorkspaceId: workspaceId };
}

export function addTask(
  state: CollabState,
  input: {
    workspaceId: string;
    title: string;
    assigneeId: string;
    dueDate: string | null;
  },
): CollabState {
  const task: WorkspaceTask = {
    id: newId("task"),
    workspaceId: input.workspaceId,
    title: input.title.trim() || "Untitled task",
    assigneeId: input.assigneeId,
    dueDate: input.dueDate,
    status: "open",
    createdAt: new Date().toISOString(),
  };
  const activity: ActivityItem = {
    id: newId("act"),
    workspaceId: input.workspaceId,
    kind: "task_created",
    message: `Task delegated: “${task.title}”.`,
    at: new Date().toISOString(),
  };
  return {
    ...state,
    tasks: [task, ...state.tasks],
    activity: [activity, ...state.activity].slice(0, 200),
  };
}

export function updateTask(
  state: CollabState,
  taskId: string,
  patch: Partial<Pick<WorkspaceTask, "title" | "assigneeId" | "dueDate" | "status">>,
): CollabState {
  const tasks = state.tasks.map((t) => {
    if (t.id !== taskId) return t;
    return { ...t, ...patch };
  });
  const prev = state.tasks.find((t) => t.id === taskId);
  const next = tasks.find((t) => t.id === taskId);
  let activity = state.activity;
  if (prev && next && (patch.status || patch.assigneeId)) {
    const act: ActivityItem = {
      id: newId("act"),
      workspaceId: next.workspaceId,
      kind: "task_updated",
      message:
        patch.status === "done"
          ? `Completed: “${next.title}”.`
          : `Updated task: “${next.title}”.`,
      at: new Date().toISOString(),
    };
    activity = [act, ...activity].slice(0, 200);
  }
  return { ...state, tasks, activity };
}

export function deleteTask(state: CollabState, taskId: string): CollabState {
  return { ...state, tasks: state.tasks.filter((t) => t.id !== taskId) };
}

export function setOnboarding(
  state: CollabState,
  patch: Partial<OnboardingState>,
): CollabState {
  return {
    ...state,
    onboarding: { ...state.onboarding, ...patch },
  };
}
