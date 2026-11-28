import type { DbArtifactKind, DbTraceEvent } from "@/types/inspector";

/**
 * Creates a structured trace event for the SQL & Trigger Inspector drawer.
 */
export function createTraceEvent(
  kind: DbArtifactKind,
  artifact: string,
  action: string,
  summary: string,
  meta?: string
): DbTraceEvent {
  return {
    id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    timestamp: new Date().toISOString(),
    kind,
    artifact,
    action,
    summary,
    meta,
  };
}
