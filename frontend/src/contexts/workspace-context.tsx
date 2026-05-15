"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import type {
  ActivityItem,
  CollabState,
  MockMember,
  OnboardingState,
  TaskStatus,
  Workspace,
  WorkspaceTask,
} from "@/lib/collab-types";
import {
  addTask as storeAddTask,
  createWorkspace as storeCreateWorkspace,
  deleteTask as storeDeleteTask,
  initialCollabStateForSSR,
  loadCollabState,
  renameWorkspace as storeRenameWorkspace,
  saveCollabState,
  setCurrentWorkspace as storeSetCurrent,
  setOnboarding as storeSetOnboarding,
  updateTask as storeUpdateTask,
} from "@/lib/collab-store";

type WorkspaceContextValue = {
  hydrated: boolean;
  state: CollabState;
  currentWorkspace: Workspace | null;
  workspaces: Workspace[];
  tasksForCurrent: WorkspaceTask[];
  activityForCurrent: ActivityItem[];
  membersForCurrent: MockMember[];
  setCurrentWorkspaceId: (id: string) => void;
  createWorkspace: (name: string) => void;
  renameWorkspace: (workspaceId: string, name: string) => void;
  addTask: (input: {
    title: string;
    assigneeId: string;
    dueDate: string | null;
  }) => void;
  updateTask: (
    taskId: string,
    patch: Partial<{
      title: string;
      assigneeId: string;
      dueDate: string | null;
      status: TaskStatus;
    }>,
  ) => void;
  deleteTask: (taskId: string) => void;
  setOnboarding: (patch: Partial<OnboardingState>) => void;
};

const WorkspaceContext = createContext<WorkspaceContextValue | null>(null);

export function WorkspaceProvider({ children }: { children: React.ReactNode }) {
  const [hydrated, setHydrated] = useState(false);
  /** Same snapshot on server and client first paint; localStorage applied after mount. */
  const [state, setState] = useState<CollabState>(() => initialCollabStateForSSR());

  useEffect(() => {
    const id = requestAnimationFrame(() => {
      setState(loadCollabState());
      setHydrated(true);
    });
    return () => cancelAnimationFrame(id);
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    saveCollabState(state);
  }, [hydrated, state]);

  const currentWorkspace = useMemo(() => {
    return (
      state.workspaces.find((w) => w.id === state.currentWorkspaceId) ?? null
    );
  }, [state.workspaces, state.currentWorkspaceId]);

  const tasksForCurrent = useMemo(() => {
    if (!currentWorkspace) return [];
    return state.tasks.filter((t) => t.workspaceId === currentWorkspace.id);
  }, [state.tasks, currentWorkspace]);

  const activityForCurrent = useMemo(() => {
    if (!currentWorkspace) return [];
    return state.activity
      .filter((a) => a.workspaceId === currentWorkspace.id)
      .slice(0, 50);
  }, [state.activity, currentWorkspace]);

  const membersForCurrent = useMemo(
    () => currentWorkspace?.members ?? [],
    [currentWorkspace],
  );

  const setCurrentWorkspaceId = useCallback((id: string) => {
    setState((s) => storeSetCurrent(id, s));
  }, []);

  const createWorkspace = useCallback((name: string) => {
    setState((s) => storeCreateWorkspace(name, s));
  }, []);

  const renameWorkspace = useCallback((workspaceId: string, name: string) => {
    setState((s) => storeRenameWorkspace(workspaceId, name, s));
  }, []);

  const addTask = useCallback(
    (input: { title: string; assigneeId: string; dueDate: string | null }) => {
      setState((s) => {
        const wid = s.currentWorkspaceId;
        return storeAddTask(s, {
          workspaceId: wid,
          title: input.title,
          assigneeId: input.assigneeId,
          dueDate: input.dueDate,
        });
      });
    },
    [],
  );

  const updateTask = useCallback(
    (
      taskId: string,
      patch: Partial<{
        title: string;
        assigneeId: string;
        dueDate: string | null;
        status: TaskStatus;
      }>,
    ) => {
      setState((s) => storeUpdateTask(s, taskId, patch));
    },
    [],
  );

  const deleteTaskCb = useCallback((taskId: string) => {
    setState((s) => storeDeleteTask(s, taskId));
  }, []);

  const setOnboarding = useCallback((patch: Partial<OnboardingState>) => {
    setState((s) => storeSetOnboarding(s, patch));
  }, []);

  const value = useMemo<WorkspaceContextValue>(
    () => ({
      hydrated,
      state,
      currentWorkspace,
      workspaces: state.workspaces,
      tasksForCurrent,
      activityForCurrent,
      membersForCurrent,
      setCurrentWorkspaceId,
      createWorkspace,
      renameWorkspace,
      addTask,
      updateTask,
      deleteTask: deleteTaskCb,
      setOnboarding,
    }),
    [
      hydrated,
      state,
      currentWorkspace,
      tasksForCurrent,
      activityForCurrent,
      membersForCurrent,
      setCurrentWorkspaceId,
      createWorkspace,
      renameWorkspace,
      addTask,
      updateTask,
      deleteTaskCb,
      setOnboarding,
    ],
  );

  return (
    <WorkspaceContext.Provider value={value}>
      {children}
    </WorkspaceContext.Provider>
  );
}

export function useWorkspace() {
  const ctx = useContext(WorkspaceContext);
  if (!ctx) {
    throw new Error("useWorkspace must be used within WorkspaceProvider");
  }
  return ctx;
}
