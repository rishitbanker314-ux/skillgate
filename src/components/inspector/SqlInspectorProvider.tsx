"use client";

import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import type { DbTraceEvent } from "@/types/inspector";

interface SqlInspectorContextValue {
  events: DbTraceEvent[];
  isOpen: boolean;
  setIsOpen: (open: boolean) => void;
  toggleOpen: () => void;
  logEvents: (newEvents: DbTraceEvent[]) => void;
  clearEvents: () => void;
}

const SqlInspectorContext = createContext<SqlInspectorContextValue | null>(
  null
);

const INITIAL_BOOT_EVENT: DbTraceEvent = {
  id: "boot-ready",
  timestamp: "2026-11-28T00:00:00.000Z",
  kind: "VIEW",
  artifact: "v_student_internship_feed / v_recruiter_leaderboard / v_campus_skill_gap",
  action: "READY",
  summary:
    "SQL & Trigger Inspector active. Server Actions will stream executed Views, RPCs, and Triggers here.",
};

export function SqlInspectorProvider({ children }: { children: ReactNode }) {
  const [events, setEvents] = useState<DbTraceEvent[]>([INITIAL_BOOT_EVENT]);
  const [isOpen, setIsOpen] = useState(false);

  const logEvents = useCallback((newEvents: DbTraceEvent[]) => {
    if (!newEvents || newEvents.length === 0) return;
    setEvents((prev) => [...newEvents.slice().reverse(), ...prev].slice(0, 60));
  }, []);

  const clearEvents = useCallback(() => {
    setEvents([]);
  }, []);

  const toggleOpen = useCallback(() => {
    setIsOpen((prev) => !prev);
  }, []);

  const value = useMemo(
    () => ({
      events,
      isOpen,
      setIsOpen,
      toggleOpen,
      logEvents,
      clearEvents,
    }),
    [events, isOpen, toggleOpen, logEvents, clearEvents]
  );

  return (
    <SqlInspectorContext.Provider value={value}>
      {children}
    </SqlInspectorContext.Provider>
  );
}

export function useSqlInspector(): SqlInspectorContextValue {
  const ctx = useContext(SqlInspectorContext);
  if (!ctx) {
    throw new Error(
      "useSqlInspector must be used within a SqlInspectorProvider."
    );
  }
  return ctx;
}
