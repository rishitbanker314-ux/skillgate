"use client";

import { useState, useTransition } from "react";
import {
  ChevronDown,
  ChevronUp,
  Database,
  RefreshCw,
  Terminal,
  Trash2,
} from "lucide-react";
import { fetchRecentAuditLogsAction } from "@/app/actions/auth";
import { useSqlInspector } from "@/components/inspector/SqlInspectorProvider";
import type { AuditLogRow } from "@/types/database";
import type { DbArtifactKind } from "@/types/inspector";

const KIND_BADGE_CLASSES: Record<DbArtifactKind, string> = {
  VIEW: "bg-sky-500/15 text-sky-300 border-sky-500/30",
  RPC: "bg-emerald-500/15 text-emerald-300 border-emerald-500/30",
  TRIGGER: "bg-amber-500/15 text-amber-300 border-amber-500/30",
  TABLE: "bg-zinc-500/20 text-zinc-200 border-zinc-500/30",
  AUTH: "bg-indigo-500/15 text-indigo-300 border-indigo-500/30",
};

function formatTime(iso: string): string {
  try {
    return new Date(iso).toLocaleTimeString([], {
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
    });
  } catch {
    return iso;
  }
}

export function SqlInspectorDrawer() {
  const { events, isOpen, toggleOpen, clearEvents, logEvents } =
    useSqlInspector();
  const [activeTab, setActiveTab] = useState<"trace" | "audit_logs">("trace");
  const [auditLogs, setAuditLogs] = useState<AuditLogRow[]>([]);
  const [auditError, setAuditError] = useState<string | null>(null);
  const [isLoadingLogs, startLoadingLogs] = useTransition();

  const latestEvent = events[0];

  const handleLoadAuditLogs = () => {
    setActiveTab("audit_logs");
    startLoadingLogs(async () => {
      const res = await fetchRecentAuditLogsAction();
      logEvents(res.dbTrace);
      if (res.ok) {
        setAuditLogs(res.logs);
        setAuditError(null);
      } else {
        setAuditError(res.error ?? "Unable to query audit_logs.");
      }
    });
  };

  return (
    <aside
      aria-label="SQL and Trigger Inspector"
      className="fixed inset-x-0 bottom-0 z-50 border-t border-zinc-800 bg-zinc-950/95 text-zinc-100 shadow-2xl backdrop-blur-md"
    >
      <div className="mx-auto flex max-w-7xl items-center justify-between gap-3 px-4 py-2.5 sm:px-6">
        <button
          type="button"
          onClick={toggleOpen}
          className="flex min-w-0 flex-1 items-center gap-2.5 text-left"
        >
          <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md border border-emerald-500/30 bg-emerald-500/10 text-emerald-400">
            <Terminal className="h-3.5 w-3.5" />
          </span>
          <span className="text-xs font-semibold tracking-wide text-zinc-100 sm:text-sm">
            SQL &amp; Trigger Inspector
          </span>
          <span className="rounded-full border border-zinc-700 bg-zinc-900 px-2 py-0.5 font-mono text-[11px] text-zinc-300">
            {events.length} {events.length === 1 ? "event" : "events"}
          </span>
          {latestEvent && (
            <span className="hidden truncate font-mono text-xs text-zinc-400 md:inline">
              • [{latestEvent.kind}] {latestEvent.artifact} — {latestEvent.summary}
            </span>
          )}
        </button>

        <div className="flex shrink-0 items-center gap-2">
          {isOpen && (
            <button
              type="button"
              onClick={clearEvents}
              className="inline-flex items-center gap-1 rounded-md border border-zinc-800 bg-zinc-900 px-2.5 py-1 text-xs text-zinc-300 transition hover:border-zinc-700 hover:text-white"
            >
              <Trash2 className="h-3 w-3" />
              <span className="hidden sm:inline">Clear</span>
            </button>
          )}
          <button
            type="button"
            onClick={toggleOpen}
            className="inline-flex items-center gap-1 rounded-md border border-zinc-700 bg-zinc-900 px-2.5 py-1 text-xs font-medium text-zinc-200 transition hover:border-zinc-500 hover:bg-zinc-800"
          >
            {isOpen ? (
              <>
                <span>Collapse</span>
                <ChevronDown className="h-3.5 w-3.5" />
              </>
            ) : (
              <>
                <span>Inspect DB</span>
                <ChevronUp className="h-3.5 w-3.5" />
              </>
            )}
          </button>
        </div>
      </div>

      {isOpen && (
        <div className="border-t border-zinc-800 bg-zinc-950">
          <div className="mx-auto max-w-7xl px-4 py-3 sm:px-6">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setActiveTab("trace")}
                  className={`rounded-md px-3 py-1.5 text-xs font-medium transition ${
                    activeTab === "trace"
                      ? "bg-zinc-800 text-white"
                      : "text-zinc-400 hover:bg-zinc-900 hover:text-zinc-200"
                  }`}
                >
                  Action Trace ({events.length})
                </button>
                <button
                  type="button"
                  onClick={handleLoadAuditLogs}
                  className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition ${
                    activeTab === "audit_logs"
                      ? "bg-zinc-800 text-white"
                      : "text-zinc-400 hover:bg-zinc-900 hover:text-zinc-200"
                  }`}
                >
                  <Database className="h-3 w-3" />
                  Live audit_logs
                </button>
              </div>

              {activeTab === "audit_logs" && (
                <button
                  type="button"
                  onClick={handleLoadAuditLogs}
                  disabled={isLoadingLogs}
                  className="inline-flex items-center gap-1.5 rounded-md border border-zinc-800 bg-zinc-900 px-2.5 py-1 text-xs text-zinc-300 transition hover:border-zinc-700 hover:text-white disabled:opacity-50"
                >
                  <RefreshCw
                    className={`h-3 w-3 ${isLoadingLogs ? "animate-spin" : ""}`}
                  />
                  Refresh audit_logs
                </button>
              )}
            </div>

            {activeTab === "trace" ? (
              <div className="max-h-56 space-y-1.5 overflow-y-auto pr-1 font-mono text-xs">
                {events.length === 0 ? (
                  <p className="py-6 text-center text-zinc-500">
                    No database trace events recorded yet. Trigger a role switch,
                    login, or action to inspect executed SQL artifacts.
                  </p>
                ) : (
                  events.map((event) => (
                    <div
                      key={event.id}
                      className="flex flex-col gap-1 rounded-md border border-zinc-800/90 bg-zinc-900/70 px-3 py-2 sm:flex-row sm:items-center sm:justify-between"
                    >
                      <div className="flex min-w-0 flex-wrap items-center gap-2">
                        <span
                          className={`inline-flex shrink-0 items-center rounded border px-1.5 py-0.5 text-[10px] font-semibold ${
                            KIND_BADGE_CLASSES[event.kind]
                          }`}
                        >
                          {event.kind}
                        </span>
                        <span className="font-semibold text-emerald-300">
                          {event.artifact}
                        </span>
                        <span className="rounded bg-zinc-800 px-1.5 py-0.5 text-[10px] text-zinc-300">
                          {event.action}
                        </span>
                        <span className="text-zinc-200">{event.summary}</span>
                      </div>
                      <div className="flex shrink-0 items-center gap-2 text-[11px] text-zinc-400">
                        {event.meta && (
                          <span className="rounded bg-zinc-950 px-1.5 py-0.5 text-zinc-400">
                            {event.meta}
                          </span>
                        )}
                        <span>{formatTime(event.timestamp)}</span>
                      </div>
                    </div>
                  ))
                )}
              </div>
            ) : (
              <div className="max-h-56 overflow-y-auto pr-1 font-mono text-xs">
                {auditError ? (
                  <p className="rounded-md border border-red-500/30 bg-red-500/10 px-3 py-2 text-red-300">
                    {auditError}
                  </p>
                ) : auditLogs.length === 0 ? (
                  <p className="py-6 text-center text-zinc-500">
                    {isLoadingLogs
                      ? "Querying public.audit_logs..."
                      : "No rows in audit_logs yet. Trigger-driven actions (applications, certifications, offers) will populate this table automatically."}
                  </p>
                ) : (
                  <table className="w-full border-collapse text-left">
                    <thead>
                      <tr className="border-b border-zinc-800 text-[11px] text-zinc-400">
                        <th className="py-1.5 pr-3">Table</th>
                        <th className="py-1.5 pr-3">Action</th>
                        <th className="py-1.5 pr-3">Transition</th>
                        <th className="py-1.5 pr-3">Notes</th>
                        <th className="py-1.5 text-right">Time</th>
                      </tr>
                    </thead>
                    <tbody>
                      {auditLogs.map((row) => (
                        <tr
                          key={row.log_id}
                          className="border-b border-zinc-900 text-zinc-200"
                        >
                          <td className="py-1.5 pr-3 text-amber-300">
                            {row.table_name}
                          </td>
                          <td className="py-1.5 pr-3">{row.action}</td>
                          <td className="py-1.5 pr-3 text-zinc-400">
                            {row.old_status ?? "—"} → {row.new_status ?? "—"}
                          </td>
                          <td className="py-1.5 pr-3 text-zinc-300">
                            {row.notes ?? "—"}
                          </td>
                          <td className="py-1.5 text-right text-zinc-400">
                            {formatTime(row.changed_at)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                )}
              </div>
            )}
          </div>
        </div>
      )}
    </aside>
  );
}
