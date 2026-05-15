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
  IntegrationHealth,
  IntegrationItem,
  ProductMember,
  ProductTask,
  ProductWorkspace,
  TaskPriority,
  TaskStatus,
} from "@/lib/product-demo-data";
import { PRODUCT_DEMO_STORAGE_KEY } from "@/lib/product-demo-data";
import {
  createTaskAction,
  createWorkspaceAction,
  disconnectIntegrationAction,
  initialProductDemoStateForSSR,
  loadProductDemoState,
  reconnectIntegrationAction,
  resetProductDemoAction,
  saveProductDemoState,
  setCurrentWorkspaceIdAction,
  setIntegrationHealthAction,
  updateTaskStatusAction,
} from "@/lib/product-demo-store";
import type { ProductDemoState } from "@/lib/product-demo-store";

type ProductDemoContextValue = {
  hydrated: boolean;
  state: ProductDemoState;
  currentWorkspace: ProductWorkspace | null;
  workspaces: ProductWorkspace[];
  tasks: ProductTask[];
  integrations: IntegrationItem[];
  setCurrentWorkspaceId: (id: string) => void;
  createWorkspace: (input: {
    name: string;
    teamProjectLabel?: string;
    inviteEmailsRaw: string;
    defaultRole: ProductMember["role"];
  }) => void;
  createTask: (input: {
    workspaceId: string;
    title: string;
    assigneeMemberId: string;
    dueDate: string | null;
    priority: TaskPriority;
    status: TaskStatus;
  }) => void;
  updateTaskStatus: (taskId: string, status: TaskStatus) => void;
  reconnectIntegration: (integrationId: string) => void;
  disconnectIntegration: (integrationId: string) => void;
  setIntegrationHealth: (
    integrationId: string,
    health: IntegrationHealth,
  ) => void;
  resetProductDemo: () => void;
};

const ProductDemoContext = createContext<ProductDemoContextValue | null>(null);

export function ProductDemoProvider({ children }: { children: React.ReactNode }) {
  const [hydrated, setHydrated] = useState(false);
  const [state, setState] = useState<ProductDemoState>(() =>
    initialProductDemoStateForSSR(),
  );

  useEffect(() => {
    const id = requestAnimationFrame(() => {
      setState(loadProductDemoState());
      queueMicrotask(() => {
        setHydrated(true);
      });
    });
    return () => cancelAnimationFrame(id);
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    saveProductDemoState(state);
  }, [hydrated, state]);

  const currentWorkspace = useMemo(() => {
    return (
      state.workspaces.find((w) => w.id === state.currentWorkspaceId) ?? null
    );
  }, [state.workspaces, state.currentWorkspaceId]);

  const setCurrentWorkspaceId = useCallback((id: string) => {
    setState((s) => setCurrentWorkspaceIdAction(s, id));
  }, []);

  const createWorkspace = useCallback(
    (input: {
      name: string;
      teamProjectLabel?: string;
      inviteEmailsRaw: string;
      defaultRole: ProductMember["role"];
    }) => {
      setState((s) => createWorkspaceAction(s, input));
    },
    [],
  );

  const createTask = useCallback(
    (input: {
      workspaceId: string;
      title: string;
      assigneeMemberId: string;
      dueDate: string | null;
      priority: TaskPriority;
      status: TaskStatus;
    }) => {
      setState((s) => createTaskAction(s, input));
    },
    [],
  );

  const updateTaskStatus = useCallback((taskId: string, status: TaskStatus) => {
    setState((s) => updateTaskStatusAction(s, taskId, status));
  }, []);

  const reconnectIntegration = useCallback((integrationId: string) => {
    setState((s) => reconnectIntegrationAction(s, integrationId));
  }, []);

  const disconnectIntegration = useCallback((integrationId: string) => {
    setState((s) => disconnectIntegrationAction(s, integrationId));
  }, []);

  const setIntegrationHealth = useCallback(
    (integrationId: string, health: IntegrationHealth) => {
      setState((s) => setIntegrationHealthAction(s, integrationId, health));
    },
    [],
  );

  const resetProductDemo = useCallback(() => {
    const next = resetProductDemoAction();
    try {
      window.localStorage.removeItem(PRODUCT_DEMO_STORAGE_KEY);
    } catch {
      /* ignore */
    }
    setState(next);
    saveProductDemoState(next);
  }, []);

  const value = useMemo<ProductDemoContextValue>(
    () => ({
      hydrated,
      state,
      currentWorkspace,
      workspaces: state.workspaces,
      tasks: state.tasks,
      integrations: state.integrations,
      setCurrentWorkspaceId,
      createWorkspace,
      createTask,
      updateTaskStatus,
      reconnectIntegration,
      disconnectIntegration,
      setIntegrationHealth,
      resetProductDemo,
    }),
    [
      hydrated,
      state,
      currentWorkspace,
      setCurrentWorkspaceId,
      createWorkspace,
      createTask,
      updateTaskStatus,
      reconnectIntegration,
      disconnectIntegration,
      setIntegrationHealth,
      resetProductDemo,
    ],
  );

  return (
    <ProductDemoContext.Provider value={value}>
      {children}
    </ProductDemoContext.Provider>
  );
}

export function useProductDemo() {
  const ctx = useContext(ProductDemoContext);
  if (!ctx) {
    throw new Error("useProductDemo must be used within ProductDemoProvider");
  }
  return ctx;
}
