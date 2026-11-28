"use client";

import { ShieldCheck } from "lucide-react";
import { CampusAnalyticsCharts } from "@/components/admin/CampusAnalyticsCharts";
import { CertificateQueue } from "@/components/admin/CertificateQueue";
import { LiveAuditTrail } from "@/components/admin/LiveAuditTrail";
import { SqlInspectorHydrator } from "@/components/inspector/SqlInspectorHydrator";
import type { AdminPortalData } from "@/lib/admin/data";

export function AdminPortalClient({ data }: { data: AdminPortalData }) {
  return (
    <main className="mx-auto flex w-full max-w-7xl flex-1 flex-col gap-6 px-4 py-8 sm:px-6">
      <SqlInspectorHydrator
        events={data.initialTrace}
        traceKey={`admin-${data.pendingCertifications.length}-${data.skillGapData.length}-${data.auditLogs.length}`}
      />

      <header className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-zinc-200 bg-white p-6 shadow-sm dark:border-zinc-800 dark:bg-zinc-900/60">
        <div>
          <div className="flex items-center gap-2 text-xs font-medium text-amber-600 dark:text-amber-400">
            <ShieldCheck className="size-3.5" />
            <span>Placement Admin Portal</span>
          </div>
          <h1 className="mt-1 text-2xl font-bold tracking-tight text-zinc-900 dark:text-zinc-50">
            Campus Verification &amp; Placement Analytics
          </h1>
          <p className="mt-1 text-sm text-zinc-600 dark:text-zinc-400">
            Review student credentials, monitor{" "}
            <code className="rounded bg-zinc-100 px-1.5 py-0.5 font-mono text-xs dark:bg-zinc-800">
              v_campus_skill_gap
            </code>
            , and audit live PostgreSQL triggers.
          </p>
        </div>

        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          <div className="rounded-xl border border-zinc-200 bg-zinc-50 px-3 py-2 text-center dark:border-zinc-800 dark:bg-zinc-950">
            <p className="text-[10px] font-medium uppercase text-zinc-500">
              Pending Certs
            </p>
            <p className="font-mono text-lg font-bold text-amber-600 dark:text-amber-400">
              {data.pendingCertifications.length}
            </p>
          </div>
          <div className="rounded-xl border border-zinc-200 bg-zinc-50 px-3 py-2 text-center dark:border-zinc-800 dark:bg-zinc-950">
            <p className="text-[10px] font-medium uppercase text-zinc-500">
              Applications
            </p>
            <p className="font-mono text-lg font-bold text-zinc-900 dark:text-zinc-100">
              {data.applicationSummary.total}
            </p>
          </div>
          <div className="rounded-xl border border-zinc-200 bg-zinc-50 px-3 py-2 text-center dark:border-zinc-800 dark:bg-zinc-950">
            <p className="text-[10px] font-medium uppercase text-zinc-500">
              Auto-Rejected
            </p>
            <p className="font-mono text-lg font-bold text-red-600 dark:text-red-400">
              {data.applicationSummary.rejected}
            </p>
          </div>
          <div className="rounded-xl border border-zinc-200 bg-zinc-50 px-3 py-2 text-center dark:border-zinc-800 dark:bg-zinc-950">
            <p className="text-[10px] font-medium uppercase text-zinc-500">
              Audit Logs
            </p>
            <p className="font-mono text-lg font-bold text-sky-600 dark:text-sky-400">
              {data.auditLogs.length}
            </p>
          </div>
        </div>
      </header>

      <CertificateQueue
        pendingCertifications={data.pendingCertifications}
        reviewedCount={data.recentReviewedCount}
      />

      <CampusAnalyticsCharts
        skillGapData={data.skillGapData}
        rejectionBreakdown={data.rejectionBreakdown}
        applicationSummary={data.applicationSummary}
      />

      <LiveAuditTrail auditLogs={data.auditLogs} />
    </main>
  );
}
