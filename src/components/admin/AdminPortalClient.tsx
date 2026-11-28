"use client";

import { ShieldCheck } from "lucide-react";
import { CampusAnalyticsCharts } from "@/components/admin/CampusAnalyticsCharts";
import { CertificateQueue } from "@/components/admin/CertificateQueue";
import { LiveAuditTrail } from "@/components/admin/LiveAuditTrail";
import { SqlInspectorHydrator } from "@/components/inspector/SqlInspectorHydrator";
import type { AdminPortalData } from "@/lib/admin/data";

export function AdminPortalClient({ data }: { data: AdminPortalData }) {
  return (
    <main className="mx-auto flex w-full max-w-6xl flex-1 flex-col gap-6 px-4 py-8 sm:px-8">
      <SqlInspectorHydrator
        events={data.initialTrace}
        traceKey={`admin-${data.pendingCertifications.length}-${data.skillGapData.length}-${data.auditLogs.length}`}
      />

      <header className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-[#ded3c2] bg-[#fbf8f2] p-6 shadow-2xs">
        <div>
          <div className="flex items-center gap-2 text-xs font-semibold text-[#b9572d]">
            <ShieldCheck className="size-3.5" />
            <span>Placement Admin Portal</span>
          </div>
          <h1 className="mt-1 font-serif text-3xl font-medium tracking-tight text-[#2c241f]">
            Campus Verification &amp; Placement Analytics
          </h1>
          <p className="mt-1 text-sm text-[#756b60]">
            Review student credentials, monitor{" "}
            <code className="rounded bg-[#eee6d7] px-1.5 py-0.5 font-mono text-xs text-[#2c241f]">
              v_campus_skill_gap
            </code>
            , and audit live PostgreSQL triggers.
          </p>
        </div>

        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          <div className="rounded-xl border border-[#ded3c2] bg-[#eee6d7]/65 px-3 py-2 text-center">
            <p className="text-[10px] font-medium text-[#756b60] uppercase">
              Pending Certs
            </p>
            <p className="font-mono text-lg font-bold text-[#b9572d]">
              {data.pendingCertifications.length}
            </p>
          </div>
          <div className="rounded-xl border border-[#ded3c2] bg-[#eee6d7]/65 px-3 py-2 text-center">
            <p className="text-[10px] font-medium text-[#756b60] uppercase">
              Applications
            </p>
            <p className="font-mono text-lg font-bold text-[#2c241f]">
              {data.applicationSummary.total}
            </p>
          </div>
          <div className="rounded-xl border border-[#ded3c2] bg-[#eee6d7]/65 px-3 py-2 text-center">
            <p className="text-[10px] font-medium text-[#756b60] uppercase">
              Auto-Rejected
            </p>
            <p className="font-mono text-lg font-bold text-[#93401f]">
              {data.applicationSummary.rejected}
            </p>
          </div>
          <div className="rounded-xl border border-[#ded3c2] bg-[#eee6d7]/65 px-3 py-2 text-center">
            <p className="text-[10px] font-medium text-[#756b60] uppercase">
              Audit Logs
            </p>
            <p className="font-mono text-lg font-bold text-[#455b6c]">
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
