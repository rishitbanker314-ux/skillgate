"use client";

import { useState, useTransition } from "react";
import {
  ChevronDown,
  ChevronUp,
  Database,
  RefreshCw,
  Trash2,
} from "lucide-react";
import { fetchRecentAuditLogsAction } from "@/app/actions/auth";
import { useSqlInspector } from "@/components/inspector/SqlInspectorProvider";
import type { AuditLogRow } from "@/types/database";
import type { DbArtifactKind } from "@/types/inspector";

const KIND_BADGE_CLASSES: Record<DbArtifactKind, string> = {
  VIEW: "bg-[#dce5eb] text-[#455b6c] border-[#c1d0db]",
  RPC: "bg-[#d9ddc2] text-[#535931] border-[#c2c8a3]",
  TRIGGER: "bg-[#f4dfd5] text-[#93401f] border-[#e0beb0]",
  TABLE: "bg-[#eee6d7] text-[#2c241f] border-[#ded3c2]",
  AUTH: "bg-[#e9dcc8] text-[#5e5043] border-[#d6c5ab]",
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
      className="fixed inset-x-0 bottom-0 z-40 border-t border-[#ded3c2] bg-[#fbf8f2]/95 text-[#2c241f] shadow-sm backdrop-blur-sm lg:left-60"
    >
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-2 sm:px-8">
        <button
          type="button"
          onClick={toggleOpen}
          className="flex min-w-0 flex-1 cursor-pointer items-center gap-2.5 text-left"
        >
          <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-[#c2c8a3] bg-[#d9ddc2] text-[#535931]">
            <Database className="h-3.5 w-3.5" />
          </span>
          <span className="truncate text-xs font-semibold tracking-wide text-[#2c241f] sm:text-sm">
            SQL <span className="hidden sm:inline">&amp; Trigger </span>
            Inspector
          </span>
          <span className="shrink-0 rounded-full border border-[#ded3c2] bg-[#eee6d7] px-2 py-0.5 font-mono text-[11px] text-[#756b60]">
            {events.length} {events.length === 1 ? "event" : "events"}
          </span>
          {latestEvent && (
            <span className="hidden truncate font-mono text-xs text-[#756b60] md:inline">
              • [{latestEvent.kind}] {latestEvent.artifact} —{" "}
              {latestEvent.summary}
            </span>
          )}
        </button>

        <div className="flex shrink-0 items-center gap-2">
          {isOpen && (
            <button
              type="button"
              onClick={clearEvents}
              className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-[#ded3c2] bg-[#eee6d7] px-2.5 py-1 text-xs text-[#756b60] transition hover:text-[#2c241f]"
            >
              <Trash2 className="h-3 w-3" />
              <span className="hidden sm:inline">Clear</span>
            </button>
          )}
          <button
            type="button"
            onClick={toggleOpen}
            className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-[#ded3c2] bg-[#fbf8f2] px-2.5 py-1 text-xs font-medium text-[#2c241f] transition hover:bg-[#eee6d7]"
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
        <div className="border-t border-[#ded3c2] bg-[#f7f1e8]">
          <div className="mx-auto max-w-6xl px-4 py-3 sm:px-8">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setActiveTab("trace")}
                  className={`cursor-pointer rounded-lg px-3 py-1.5 text-xs font-medium transition ${
                    activeTab === "trace"
                      ? "bg-[#b9572d] text-[#fbf8f2]"
                      : "text-[#756b60] hover:bg-[#eee6d7] hover:text-[#2c241f]"
                  }`}
                >
                  Action Trace ({events.length})
                </button>
                <button
                  type="button"
                  onClick={handleLoadAuditLogs}
                  className={`inline-flex cursor-pointer items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition ${
                    activeTab === "audit_logs"
                      ? "bg-[#b9572d] text-[#fbf8f2]"
                      : "text-[#756b60] hover:bg-[#eee6d7] hover:text-[#2c241f]"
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
                  className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-[#ded3c2] bg-[#fbf8f2] px-2.5 py-1 text-xs text-[#2c241f] transition hover:bg-[#eee6d7] disabled:opacity-50"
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
                  <p className="py-6 text-center text-[#756b60]">
                    No database trace events recorded yet. Trigger a role switch,
                    login, or action to inspect executed SQL artifacts.
                  </p>
                ) : (
                  events.map((event) => (
                    <div
                      key={event.id}
                      className="flex flex-col gap-1 rounded-xl border border-[#ded3c2] bg-[#fbf8f2] px-3 py-2 sm:flex-row sm:items-center sm:justify-between"
                    >
                      <div className="flex min-w-0 flex-wrap items-center gap-2">
                        <span
                          className={`inline-flex shrink-0 items-center rounded border px-1.5 py-0.5 text-[10px] font-semibold ${
                            KIND_BADGE_CLASSES[event.kind]
                          }`}
                        >
                          {event.kind}
                        </span>
                        <span className="font-semibold text-[#687343]">
                          {event.artifact}
                        </span>
                        <span className="rounded bg-[#eee6d7] px-1.5 py-0.5 text-[10px] text-[#756b60]">
                          {event.action}
                        </span>
                        <span className="font-sans text-[#2c241f]">
                          {event.summary}
                        </span>
                      </div>
                      <div className="flex shrink-0 items-center gap-2 text-[11px] text-[#756b60]">
                        {event.meta && (
                          <span className="rounded bg-[#eee6d7] px-1.5 py-0.5 text-[#756b60]">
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
              <div className="max-h-56 overflow-y-auto font-mono text-xs">
                {auditError ? (
                  <p className="py-4 text-center text-[#93401f]">
                    {auditError}
                  </p>
                ) : auditLogs.length === 0 ? (
                  <p className="py-6 text-center text-[#756b60]">
                    {isLoadingLogs
                      ? "Querying PostgreSQL audit_logs..."
                      : "No rows returned from audit_logs yet."}
                  </p>
                ) : (
                  <table className="w-full border-collapse text-left">
                    <thead>
                      <tr className="border-b border-[#ded3c2] text-[11px] text-[#756b60]">
                        <th className="py-1.5 pr-3">ID</th>
                        <th className="py-1.5 pr-3">Table</th>
                        <th className="py-1.5 pr-3">Action</th>
                        <th className="py-1.5 pr-3">Status</th>
                        <th className="py-1.5 pr-3">Notes</th>
                        <th className="py-1.5 text-right">Time</th>
                      </tr>
                    </thead>
                    <tbody>
                      {auditLogs.map((row) => (
                        <tr
                          key={row.log_id}
                          className="border-b border-[#ded3c2]/60 text-[#2c241f]"
                        >
                          <td className="py-1.5 pr-3 text-[#756b60]">
                            #{row.log_id}
                          </td>
                          <td className="py-1.5 pr-3 font-semibold text-[#687343]">
                            {row.table_name}
                          </td>
                          <td className="py-1.5 pr-3">{row.action}</td>
                          <td className="py-1.5 pr-3">
                            {row.old_status ?? "—"} → {row.new_status ?? "—"}
                          </td>
                          <td className="max-w-xs truncate py-1.5 pr-3 font-sans text-[#756b60]">
                            {row.notes ?? "—"}
                          </td>
                          <td className="py-1.5 text-right text-[#756b60]">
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
