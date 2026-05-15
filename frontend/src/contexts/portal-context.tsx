"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";

const STORAGE_KEY = "flowdesk_portal_customer_id";
export const DEFAULT_PORTAL_CUSTOMER_ID = "demo-customer";

type PortalContextValue = {
  hydrated: boolean;
  /** Simulated customer identity for portal demo; production should map from JWT. */
  portalCustomerId: string;
  setPortalCustomerId: (id: string) => void;
};

const PortalContext = createContext<PortalContextValue | null>(null);

function readStoredId(): string {
  if (typeof window === "undefined") return DEFAULT_PORTAL_CUSTOMER_ID;
  try {
    const v = localStorage.getItem(STORAGE_KEY);
    if (v && v.trim()) return v.trim();
  } catch {
    /* ignore */
  }
  return DEFAULT_PORTAL_CUSTOMER_ID;
}

export function PortalProvider({ children }: { children: React.ReactNode }) {
  const [hydrated, setHydrated] = useState(false);
  const [portalCustomerId, setPortalCustomerIdState] = useState(
    DEFAULT_PORTAL_CUSTOMER_ID,
  );

  useEffect(() => {
    queueMicrotask(() => {
      setPortalCustomerIdState(readStoredId());
      setHydrated(true);
    });
  }, []);

  const setPortalCustomerId = useCallback((id: string) => {
    const next = id.trim() || DEFAULT_PORTAL_CUSTOMER_ID;
    setPortalCustomerIdState(next);
    try {
      localStorage.setItem(STORAGE_KEY, next);
    } catch {
      /* ignore */
    }
  }, []);

  const value = useMemo<PortalContextValue>(
    () => ({
      hydrated,
      portalCustomerId,
      setPortalCustomerId,
    }),
    [hydrated, portalCustomerId, setPortalCustomerId],
  );

  return (
    <PortalContext.Provider value={value}>{children}</PortalContext.Provider>
  );
}

export function usePortal() {
  const ctx = useContext(PortalContext);
  if (!ctx) {
    throw new Error("usePortal must be used within PortalProvider");
  }
  return ctx;
}
