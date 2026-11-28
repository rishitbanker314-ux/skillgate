"use client";

import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { Database, RefreshCw } from "lucide-react";
import type { AuditLogRow } from "@/types/database";

export function LiveAuditTrail({ auditLogs }: { auditLogs: AuditLogRow[] }) {
  const router = useRouter();
  const [isRefreshing, startRefreshing] = useTransition();

  const handleRefresh = () => {
    startRefreshing(() => {
      router.refresh();
    });
  };

  return (
    <section className="flex flex-col gap-4 rounded-2xl border border-zinc-200 bg-white p-6 shadow-sm dark:border-zinc-800 dark:bg-zinc-900/60">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <span className="flex size-10 items-center justify-center rounded-xl bg-sky-500/10 text-sky-600 dark:text-sky-400">
            <Database className="size-5" />
          </span>
          <div>
            <h2 className="text-base font-semibold text-zinc-900 dark:text-zinc-100">
              Live Audit Trail
            </h2>
            <p className="text-xs text-zinc-500 dark:text-zinc-400">
              Read-only stream from <code className="font-mono">audit_logs</code>{" "}
              written automatically by PostgreSQL triggers.
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={handleRefresh}
          disabled={isRefreshing}
          className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-zinc-300 bg-zinc-50 px-3 py-1.5 text-xs font-semibold text-zinc-700 transition hover:bg-zinc-100 disabled:opacity-50 dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-300 dark:hover:bg-zinc-800"
        >
          <RefreshCw
            className={`size-3.5 ${isRefreshing ? "animate-spin" : ""}`}
          />
          <span>Refresh</span>
        </button>
      </div>

      {auditLogs.length === 0 ? (
        <div className="rounded-xl border border-dashed border-zinc-300 px-4 py-8 text-center text-xs text-zinc-500 dark:border-zinc-700 dark:text-zinc-400">
          No trigger audit rows recorded yet. Approve a certificate, apply to an
          internship, or accept an offer to see live trigger logs.
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-zinc-200 text-[11px] uppercase tracking-wider text-zinc-500 dark:border-zinc-800 dark:text-zinc-400">
                <th className="py-2 pr-4">Log ID</th>
                <th className="py-2 pr-4">Table</th>
                <th className="py-2 pr-4">Record ID</th>
                <th className="py-2 pr-4">Action</th>
                <th className="py-2 pr-4">Status Transition</th>
                <th className="py-2 pr-4">Notes</th>
                <th className="py-2 text-right">Changed At</th>
              </tr>
            </thead>
            <tbody>
              {auditLogs.map((row) => (
                <tr
                  key={row.log_id}
                  className="border-b border-zinc-100 text-zinc-700 dark:border-zinc-800/80 dark:text-zinc-300"
                >
                  <td className="py-2.5 pr-4 font-mono text-zinc-500">
                    #{row.log_id}
                  </td>
                  <td className="py-2.5 pr-4 font-mono font-semibold text-amber-700 dark:text-amber-300">
                    {row.table_name}
                  </td>
                  <td className="max-w-[140px] truncate py-2.5 pr-4 font-mono text-[11px]">
                    {row.record_id}
                  </td>
                  <td className="py-2.5 pr-4 font-medium">{row.action}</td>
                  <td className="py-2.5 pr-4 font-mono text-[11px]">
                    {row.old_status ?? "—"} → {row.new_status ?? "—"}
                  </td>
                  <td className="py-2.5 pr-4 text-zinc-600 dark:text-zinc-400">
                    {row.notes ?? "—"}
                  </td>
                  <td className="py-2.5 text-right font-mono text-[11px] text-zinc-500">
                    {new Date(row.changed_at).toLocaleString()}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
