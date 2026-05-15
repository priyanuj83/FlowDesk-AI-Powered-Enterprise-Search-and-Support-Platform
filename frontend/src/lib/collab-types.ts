/** Client-side collaboration demo types (localStorage). */

export type TaskStatus = "open" | "in_progress" | "done";

export interface MockMember {
  id: string;
  name: string;
  role: string;
  /** Single letter or two for avatar */
  initial: string;
}

export interface Workspace {
  id: string;
  name: string;
  createdAt: string;
  members: MockMember[];
}

export interface WorkspaceTask {
  id: string;
  workspaceId: string;
  title: string;
  assigneeId: string;
  dueDate: string | null;
  status: TaskStatus;
  createdAt: string;
}

export type ActivityKind =
  | "task_created"
  | "task_updated"
  | "workspace_created"
  | "member_note";

export interface ActivityItem {
  id: string;
  workspaceId: string;
  kind: ActivityKind;
  message: string;
  at: string;
}

export interface OnboardingState {
  createdWorkspace: boolean;
  invitedTeam: boolean;
  uploadedDocs: boolean;
  ranFirstTicket: boolean;
}

export interface CollabState {
  version: number;
  currentWorkspaceId: string;
  workspaces: Workspace[];
  tasks: WorkspaceTask[];
  activity: ActivityItem[];
  onboarding: OnboardingState;
}
