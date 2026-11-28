"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import {
  AlertOctagon,
  Building2,
  Calendar,
  CheckCircle2,
  Loader2,
  MapPin,
  Send,
  SlidersHorizontal,
  Sparkles,
} from "lucide-react";
import { applyToInternshipAction } from "@/app/actions/student";
import { useSqlInspector } from "@/components/inspector/SqlInspectorProvider";
import {
  getApplicationStatusBadge,
  getFeedTierBadge,
  StatusPill,
} from "@/components/student/StatusBadge";
import {
  parseMissingSkills,
  WhatIfSimulatorModal,
} from "@/components/student/WhatIfSimulatorModal";
import type {
  ApplicationRow,
  StudentInternshipFeedRow,
} from "@/types/database";

interface VerdictBannerState {
  internshipTitle: string;
  application: ApplicationRow;
}

export function InternshipFeedList({
  feed,
}: {
  feed: StudentInternshipFeedRow[];
}) {
  const router = useRouter();
  const { logEvents } = useSqlInspector();
  const [simulatingItem, setSimulatingItem] =
    useState<StudentInternshipFeedRow | null>(null);
  const [applyingId, setApplyingId] = useState<string | null>(null);
  const [verdictBanner, setVerdictBanner] = useState<VerdictBannerState | null>(
    null
  );
  const [applyError, setApplyError] = useState<string | null>(null);
  const [isApplying, startApplying] = useTransition();

  const handleApply = (row: StudentInternshipFeedRow) => {
    if (!row.internship_id) return;
    setApplyError(null);
    setApplyingId(row.internship_id);

    startApplying(async () => {
      const res = await applyToInternshipAction(row.internship_id!);
      logEvents(res.dbTrace);
      setApplyingId(null);

      if (!res.ok || !res.data) {
        setApplyError(res.error ?? "Failed to submit application.");
        return;
      }

      setVerdictBanner({
        internshipTitle: row.title ?? "Internship",
        application: res.data,
      });
      router.refresh();
    });
  };

  return (
    <div className="space-y-4">
      {verdictBanner && (
        <div
          role="status"
          className={`rounded-2xl border p-4 shadow-sm ${
            verdictBanner.application.status === "Auto_Rejected" ||
            verdictBanner.application.status === "Rejected"
              ? "border-red-300 bg-red-50 dark:border-red-900/60 dark:bg-red-950/40"
              : verdictBanner.application.status === "Waitlisted"
                ? "border-amber-300 bg-amber-50 dark:border-amber-900/60 dark:bg-amber-950/40"
                : "border-emerald-300 bg-emerald-50 dark:border-emerald-900/60 dark:bg-emerald-950/40"
          }`}
        >
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="space-y-1">
              <div className="flex items-center gap-2">
                <CheckCircle2 className="h-4 w-4 text-zinc-900 dark:text-zinc-100" />
                <p className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
                  PostgreSQL Trigger Verdict — {verdictBanner.internshipTitle}
                </p>
              </div>
              <p className="text-xs text-zinc-700 dark:text-zinc-300">
                Inserted <code className="font-mono">(student_id, internship_id)</code>{" "}
                only. Trigger computed:{" "}
                <span className="font-mono font-semibold">
                  match_score={verdictBanner.application.match_score}%
                </span>
                ,{" "}
                <span className="font-mono font-semibold">
                  match_tier={verdictBanner.application.match_tier}
                </span>
                ,{" "}
                <span className="font-mono font-semibold">
                  status={verdictBanner.application.status}
                </span>
                .
              </p>
              {verdictBanner.application.rejection_reason && (
                <p className="text-xs font-medium text-red-700 dark:text-red-300">
                  Trigger Reason: {verdictBanner.application.rejection_reason}
                </p>
              )}
            </div>

            <div className="flex items-center gap-2">
              <StatusPill
                {...getApplicationStatusBadge(verdictBanner.application.status)}
              />
              <button
                type="button"
                onClick={() => setVerdictBanner(null)}
                className="cursor-pointer text-xs font-medium text-zinc-500 hover:text-zinc-900 dark:hover:text-zinc-100"
              >
                Dismiss
              </button>
            </div>
          </div>
        </div>
      )}

      {applyError && (
        <div className="rounded-xl border border-red-300 bg-red-50 px-4 py-3 text-xs text-red-700 dark:border-red-900/60 dark:bg-red-950/40 dark:text-red-300">
          {applyError}
        </div>
      )}

      {feed.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-zinc-300 bg-white p-10 text-center dark:border-zinc-800 dark:bg-zinc-900/40">
          <p className="text-sm font-medium text-zinc-700 dark:text-zinc-300">
            No internships returned from{" "}
            <code className="font-mono">v_student_internship_feed</code>.
          </p>
        </div>
      ) : (
        <div className="grid gap-4">
          {feed.map((row) => {
            const tierBadge = getFeedTierBadge(
              row.match_score,
              row.hard_cutoff_failure
            );
            const missingSkills = parseMissingSkills(row.missing_skills);
            const appStatusBadge = row.application_status
              ? getApplicationStatusBadge(row.application_status)
              : null;
            const isRowApplying =
              isApplying && applyingId === row.internship_id;

            return (
              <article
                key={row.internship_id ?? row.title}
                className="rounded-2xl border border-zinc-200 bg-white p-5 shadow-sm transition hover:border-zinc-300 dark:border-zinc-800 dark:bg-zinc-900/60 dark:hover:border-zinc-700"
              >
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="text-base font-semibold text-zinc-900 dark:text-zinc-100">
                        {row.title}
                      </h3>
                      <StatusPill
                        label={tierBadge.label}
                        tone={tierBadge.tone}
                      />
                    </div>

                    <div className="flex flex-wrap items-center gap-3 text-xs text-zinc-600 dark:text-zinc-400">
                      <span className="inline-flex items-center gap-1 font-medium text-zinc-800 dark:text-zinc-200">
                        <Building2 className="h-3.5 w-3.5" />
                        {row.company_name}
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <MapPin className="h-3.5 w-3.5" />
                        {row.location} • {row.mode}
                      </span>
                      <span className="font-mono font-medium text-zinc-800 dark:text-zinc-200">
                        ₹{Number(row.stipend ?? 0).toLocaleString()}/mo
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <Calendar className="h-3.5 w-3.5" />
                        Due {row.deadline}
                      </span>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 rounded-xl border border-zinc-200 bg-zinc-50 px-3 py-2 dark:border-zinc-800 dark:bg-zinc-950">
                    <div className="text-right">
                      <p className="text-[10px] font-medium uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
                        DB Match
                      </p>
                      <p className="font-mono text-lg font-bold text-zinc-900 dark:text-zinc-100">
                        {Number(row.match_score ?? 0)}%
                      </p>
                    </div>
                  </div>
                </div>

                {row.description && (
                  <p className="mt-3 text-sm leading-6 text-zinc-600 dark:text-zinc-400">
                    {row.description}
                  </p>
                )}

                {row.hard_cutoff_failure && (
                  <div className="mt-3 flex items-center gap-2 rounded-xl border border-red-300 bg-red-50 px-3.5 py-2.5 text-xs font-medium text-red-700 dark:border-red-900/60 dark:bg-red-950/40 dark:text-red-300">
                    <AlertOctagon className="h-4 w-4 shrink-0" />
                    <span>Broken Rule: {row.hard_cutoff_failure}</span>
                  </div>
                )}

                <div className="mt-4 flex flex-wrap items-center gap-2 text-[11px] text-zinc-600 dark:text-zinc-400">
                  <span className="rounded-md border border-zinc-200 bg-zinc-50 px-2 py-1 dark:border-zinc-800 dark:bg-zinc-950">
                    Min CGPA: {row.min_cgpa}
                  </span>
                  <span className="rounded-md border border-zinc-200 bg-zinc-50 px-2 py-1 dark:border-zinc-800 dark:bg-zinc-950">
                    Max Backlogs: {row.max_backlogs}
                  </span>
                  <span className="rounded-md border border-zinc-200 bg-zinc-50 px-2 py-1 dark:border-zinc-800 dark:bg-zinc-950">
                    Depts: {(row.allowed_departments ?? []).join(", ")}
                  </span>
                  {row.require_quant && (
                    <span className="rounded-md border border-sky-500/20 bg-sky-500/10 px-2 py-1 text-sky-700 dark:text-sky-300">
                      Quant
                    </span>
                  )}
                  {row.require_coding && (
                    <span className="rounded-md border border-sky-500/20 bg-sky-500/10 px-2 py-1 text-sky-700 dark:text-sky-300">
                      Coding
                    </span>
                  )}
                  {row.require_mock && (
                    <span className="rounded-md border border-sky-500/20 bg-sky-500/10 px-2 py-1 text-sky-700 dark:text-sky-300">
                      AI Interview
                    </span>
                  )}
                </div>

                {missingSkills.length > 0 && (
                  <div className="mt-3 flex flex-wrap items-center gap-1.5">
                    <span className="text-[11px] font-medium text-zinc-500 dark:text-zinc-400">
                      Missing skills:
                    </span>
                    {missingSkills.map((ms) => (
                      <span
                        key={ms.skill_id}
                        className={`rounded-full border px-2 py-0.5 text-[11px] font-medium ${
                          ms.is_mandatory
                            ? "border-red-300 bg-red-50 text-red-700 dark:border-red-900/60 dark:bg-red-950/40 dark:text-red-300"
                            : "border-zinc-200 bg-zinc-100 text-zinc-700 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-300"
                        }`}
                      >
                        {ms.skill_name}
                        {ms.is_mandatory ? " (Mandatory)" : ` (w:${ms.weight})`}
                      </span>
                    ))}
                  </div>
                )}

                <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-zinc-200 pt-4 dark:border-zinc-800">
                  <button
                    type="button"
                    onClick={() => setSimulatingItem(row)}
                    className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-zinc-300 bg-white px-3 py-2 text-xs font-semibold text-zinc-800 transition hover:bg-zinc-100 dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-200 dark:hover:bg-zinc-800"
                  >
                    <SlidersHorizontal className="h-3.5 w-3.5 text-sky-600 dark:text-sky-400" />
                    <span>What-If Skill Simulator</span>
                  </button>

                  {row.application_id && appStatusBadge ? (
                    <div className="flex items-center gap-2">
                      <span className="text-xs text-zinc-500 dark:text-zinc-400">
                        Applied:
                      </span>
                      <StatusPill
                        label={appStatusBadge.label}
                        tone={appStatusBadge.tone}
                      />
                    </div>
                  ) : (
                    <button
                      type="button"
                      disabled={isApplying || !row.internship_id}
                      onClick={() => handleApply(row)}
                      className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-zinc-900 px-4 py-2 text-xs font-semibold text-white transition hover:bg-zinc-800 disabled:opacity-50 dark:bg-zinc-100 dark:text-zinc-900 dark:hover:bg-zinc-200"
                    >
                      {isRowApplying ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : row.hard_cutoff_failure ? (
                        <Sparkles className="h-3.5 w-3.5" />
                      ) : (
                        <Send className="h-3.5 w-3.5" />
                      )}
                      <span>
                        {row.hard_cutoff_failure
                          ? "Test Apply (Trigger Check)"
                          : "Apply Now"}
                      </span>
                    </button>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}

      {simulatingItem && (
        <WhatIfSimulatorModal
          internship={simulatingItem}
          onClose={() => setSimulatingItem(null)}
        />
      )}
    </div>
  );
}
