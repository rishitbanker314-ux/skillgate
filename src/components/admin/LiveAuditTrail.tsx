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
    <section className="flex flex-col gap-4 rounded-2xl border border-[#ded3c2] bg-[#fbf8f2] p-6 shadow-2xs">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <span className="flex size-10 items-center justify-center rounded-xl bg-[#dce5eb] text-[#455b6c]">
            <Database className="size-5" />
          </span>
          <div>
            <h2 className="font-serif text-xl font-medium text-[#2c241f]">
              Live Audit Trail
            </h2>
            <p className="text-xs text-[#756b60]">
              Read-only stream from <code className="font-mono">audit_logs</code>{" "}
              written automatically by PostgreSQL triggers.
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={handleRefresh}
          disabled={isRefreshing}
          className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-[#ded3c2] bg-[#eee6d7]/70 px-3 py-1.5 text-xs font-semibold text-[#2c241f] transition hover:bg-[#e9dcc8] disabled:opacity-50"
        >
          <RefreshCw
            className={`size-3.5 ${isRefreshing ? "animate-spin" : ""}`}
          />
          <span>Refresh</span>
        </button>
      </div>

      {auditLogs.length === 0 ? (
        <div className="rounded-xl border border-dashed border-[#ded3c2] px-4 py-8 text-center text-xs text-[#756b60]">
          No trigger audit rows recorded yet. Approve a certificate, apply to an
          internship, or accept an offer to see live trigger logs.
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-[#ded3c2] text-[11px] tracking-wider text-[#756b60] uppercase">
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
                  className="border-b border-[#ded3c2]/60 text-[#2c241f]"
                >
                  <td className="py-2.5 pr-4 font-mono text-[#756b60]">
                    #{row.log_id}
                  </td>
                  <td className="py-2.5 pr-4 font-mono font-semibold text-[#737843]">
                    {row.table_name}
                  </td>
                  <td className="max-w-[140px] truncate py-2.5 pr-4 font-mono text-[11px]">
                    {row.record_id}
                  </td>
                  <td className="py-2.5 pr-4 font-medium">{row.action}</td>
                  <td className="py-2.5 pr-4 font-mono text-[11px]">
                    {row.old_status ?? "—"} → {row.new_status ?? "—"}
                  </td>
                  <td className="py-2.5 pr-4 text-[#756b60]">
                    {row.notes ?? "—"}
                  </td>
                  <td className="py-2.5 text-right font-mono text-[11px] text-[#756b60]">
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
