export type DbArtifactKind = "VIEW" | "RPC" | "TRIGGER" | "TABLE" | "AUTH";

export interface DbTraceEvent {
  id: string;
  timestamp: string;
  kind: DbArtifactKind;
  artifact: string;
  action: string;
  summary: string;
  meta?: string;
}
