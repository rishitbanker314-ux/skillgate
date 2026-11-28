"use client";

import { useEffect, useRef } from "react";
import { useSqlInspector } from "@/components/inspector/SqlInspectorProvider";
import type { DbTraceEvent } from "@/types/inspector";

/**
 * Logs initial server-rendered database read traces into the SQL Inspector
 * once per page load key.
 */
export function SqlInspectorHydrator({
  events,
  traceKey,
}: {
  events: DbTraceEvent[];
  traceKey: string;
}) {
  const { logEvents } = useSqlInspector();
  const loggedKeyRef = useRef<string | null>(null);

  useEffect(() => {
    if (events.length > 0 && loggedKeyRef.current !== traceKey) {
      loggedKeyRef.current = traceKey;
      logEvents(events);
    }
  }, [events, traceKey, logEvents]);

  return null;
}
