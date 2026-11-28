"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import {
  Award,
  BadgeCheck,
  ExternalLink,
  Loader2,
  Mic,
  ShieldCheck,
  XCircle,
} from "lucide-react";
import { updateApplicationStatusAction } from "@/app/actions/recruiter";
import { useSqlInspector } from "@/components/inspector/SqlInspectorProvider";
import {
  getApplicationStatusBadge,
  getResumeIntegrityBadge,
  StatusPill,
} from "@/components/student/StatusBadge";
import type { InternshipWithSkills } from "@/lib/recruiter/data";
import type { RecruiterLeaderboardRow } from "@/types/database";

type LeaderboardTab =
  | "shortlisted"
  | "assessments"
  | "ready"
  | "waitlisted"
  | "rejected";

function getBucket(row: RecruiterLeaderboardRow): LeaderboardTab {
  switch (row.status) {
    case "Auto_Rejected":
    case "Rejected":
    case "Rejected_Quant":
    case "Rejected_Coding":
    case "Rejected_Mock":
      return "rejected";
    case "Waitlisted":
      return "waitlisted";
    case "Quant_Round":
    case "Coding_Round":
    case "Mock_Interview":
      return "assessments";
    case "Recruiter_Ready":
    case "Offered":
    case "Accepted":
      return "ready";
    case "Shortlisted":
    default:
      return "shortlisted";
  }
}

export function ApplicantLeaderboard({
  leaderboard,
  internships,
}: {
  leaderboard: RecruiterLeaderboardRow[];
  internships: InternshipWithSkills[];
}) {
  const router = useRouter();
  const { logEvents } = useSqlInspector();
  const [selectedInternshipId, setSelectedInternshipId] =
    useState<string>("all");
  const [activeTab, setActiveTab] = useState<LeaderboardTab>("shortlisted");
  const [busyAppId, setBusyAppId] = useState<string | null>(null);
  const [actionMsg, setActionMsg] = useState<{
    type: "ok" | "err";
    text: string;
  } | null>(null);
  const [isUpdating, startUpdating] = useTransition();

  const filteredByInternship =
    selectedInternshipId === "all"
      ? leaderboard
      : leaderboard.filter((r) => r.internship_id === selectedInternshipId);

  const counts: Record<LeaderboardTab, number> = {
    shortlisted: 0,
    assessments: 0,
    ready: 0,
    waitlisted: 0,
    rejected: 0,
  };

  for (const row of filteredByInternship) {
    counts[getBucket(row)] += 1;
  }

  const visibleRows = filteredByInternship.filter(
    (r) => getBucket(r) === activeTab
  );

  const handleTransition = (
    applicationId: string,
    studentName: string,
    nextStatus: "Mock_Interview" | "Offered" | "Rejected"
  ) => {
    setActionMsg(null);
    setBusyAppId(applicationId);

    startUpdating(async () => {
      const res = await updateApplicationStatusAction(applicationId, nextStatus);
      logEvents(res.dbTrace);
      setBusyAppId(null);

      if (!res.ok) {
        setActionMsg({
          type: "err",
          text: res.error ?? "Failed to update candidate status.",
        });
        return;
      }

      setActionMsg({
        type: "ok",
        text: `Moved ${studentName} to ${nextStatus.replaceAll("_", " ")}.`,
      });
      router.refresh();
    });
  };

  const tabs: { key: LeaderboardTab; label: string }[] = [
    {
      key: "shortlisted",
      label: `Priority / Shortlisted (${counts.shortlisted})`,
    },
    { key: "assessments", label: `In Assessments (${counts.assessments})` },
    { key: "ready", label: `Recruiter Ready (${counts.ready})` },
    { key: "waitlisted", label: `Waitlisted (${counts.waitlisted})` },
    { key: "rejected", label: `Auto-Rejected (${counts.rejected})` },
  ];

  return (
    <section className="flex flex-col gap-4 rounded-2xl border border-[#ded3c2] bg-[#fbf8f2] p-6 shadow-2xs">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-serif text-xl font-medium text-[#2c241f]">
            Applicant Leaderboard
          </h2>
          <p className="text-xs text-[#756b60]">
            Queried directly from{" "}
            <code className="font-mono">v_recruiter_leaderboard</code> sorted by{" "}
            <code className="font-mono">match_score DESC</code>.
          </p>
        </div>

        <select
          aria-label="Filter leaderboard by internship"
          value={selectedInternshipId}
          onChange={(e) => setSelectedInternshipId(e.target.value)}
          className="rounded-xl border border-[#ded3c2] bg-[#f7f1e8] px-3 py-2 text-xs font-medium text-[#2c241f]"
        >
          <option value="all">
            All Internships ({leaderboard.length} applicants)
          </option>
          {internships.map((i) => (
            <option key={i.internship_id} value={i.internship_id}>
              {i.title}
            </option>
          ))}
        </select>
      </div>

      <div
        role="tablist"
        aria-label="Candidate Buckets"
        className="flex flex-wrap gap-1 rounded-xl border border-[#ded3c2] bg-[#eee6d7]/60 p-1"
      >
        {tabs.map((tab) => (
          <button
            key={tab.key}
            type="button"
            role="tab"
            aria-selected={activeTab === tab.key}
            onClick={() => setActiveTab(tab.key)}
            className={`cursor-pointer rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
              activeTab === tab.key
                ? "bg-[#b9572d] text-[#fbf8f2]"
                : "text-[#756b60] hover:text-[#2c241f]"
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {actionMsg && (
        <p
          className={`rounded-xl border px-3 py-2 text-xs ${
            actionMsg.type === "err"
              ? "border-[#dfc0b2] bg-[#f6e4dc] text-[#93401f]"
              : "border-[#c2c8a3] bg-[#d9ddc2]/60 text-[#535931]"
          }`}
        >
          {actionMsg.text}
        </p>
      )}

      {visibleRows.length === 0 ? (
        <div className="rounded-xl border border-dashed border-[#ded3c2] px-4 py-10 text-center text-xs text-[#756b60]">
          No applicants in this bucket yet.
        </div>
      ) : (
        <div className="flex flex-col gap-3">
          {visibleRows.map((row) => {
            const appId = row.application_id ?? "";
            const statusBadge = row.status
              ? getApplicationStatusBadge(row.status)
              : null;
            const aiBadge = row.resume_integrity_flag
              ? getResumeIntegrityBadge(row.resume_integrity_flag)
              : null;
            const isPriority =
              row.match_tier === "Priority" || Number(row.match_score ?? 0) >= 80;
            const isRowBusy = isUpdating && busyAppId === appId;
            const isTerminalOffer =
              row.status === "Offered" || row.status === "Accepted";

            return (
              <article
                key={appId || `${row.student_id}-${row.internship_id}`}
                className="flex flex-col gap-3 rounded-xl border border-[#ded3c2] bg-[#f7f1e8]/70 p-4"
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="flex flex-col gap-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="text-sm font-semibold text-[#2c241f]">
                        {row.full_name}
                      </h3>
                      {isPriority && (
                        <StatusPill label="Priority Candidate" tone="green" />
                      )}
                      {statusBadge && (
                        <StatusPill
                          label={statusBadge.label}
                          tone={statusBadge.tone}
                        />
                      )}
                    </div>

                    <p className="text-xs text-[#756b60]">
                      <span className="font-mono">{row.enrollment_no}</span> •{" "}
                      {row.department} Sem {row.semester} • CGPA{" "}
                      <span className="font-mono font-semibold text-[#2c241f]">
                        {row.cgpa}
                      </span>
                      {row.is_cgpa_verified && (
                        <BadgeCheck className="ml-1 inline h-3.5 w-3.5 text-[#737843]" />
                      )}{" "}
                      • Backlogs: {row.active_backlogs} • Role:{" "}
                      <span className="font-medium text-[#2c241f]">
                        {row.internship_title}
                      </span>
                    </p>
                  </div>

                  <div className="flex items-center gap-2 rounded-xl border border-[#ded3c2] bg-[#fbf8f2] px-3 py-1.5">
                    <span className="text-[11px] text-[#756b60]">Match</span>
                    <span className="font-mono text-base font-bold text-[#2c241f]">
                      {Number(row.match_score ?? 0)}%
                    </span>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2 text-xs">
                  <span className="inline-flex items-center gap-1 rounded-full border border-[#c2c8a3] bg-[#d9ddc2]/60 px-2.5 py-0.5 text-[11px] font-semibold text-[#535931]">
                    <ShieldCheck className="h-3 w-3" />
                    {Number(row.verified_skill_count ?? 0)} Verified Skill(s)
                  </span>

                  {aiBadge && row.resume_ai_probability !== null ? (
                    <span className="inline-flex items-center gap-1.5">
                      <StatusPill
                        label={`Resume AI: ${row.resume_ai_probability}% (${aiBadge.label})`}
                        tone={aiBadge.tone}
                      />
                    </span>
                  ) : (
                    <StatusPill label="Resume AI: Not Scanned" tone="neutral" />
                  )}

                  {row.resume_url && (
                    <a
                      href={row.resume_url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 rounded-full border border-[#ded3c2] bg-[#fbf8f2] px-2.5 py-0.5 text-[11px] font-medium text-[#2c241f] hover:bg-[#e9dcc8]"
                    >
                      <span>Resume PDF</span>
                      <ExternalLink className="h-3 w-3" />
                    </a>
                  )}

                  {row.quant_score !== null && (
                    <span className="rounded-md bg-[#dce5eb] px-2 py-0.5 font-mono text-[11px] text-[#455b6c]">
                      Quant: {row.quant_score}%
                    </span>
                  )}
                  {row.coding_score !== null && (
                    <span className="rounded-md bg-[#dce5eb] px-2 py-0.5 font-mono text-[11px] text-[#455b6c]">
                      Coding: {row.coding_score}%
                    </span>
                  )}
                  {row.mock_score !== null && (
                    <span className="rounded-md bg-[#dce5eb] px-2 py-0.5 font-mono text-[11px] text-[#455b6c]">
                      Mock: {row.mock_score}%
                    </span>
                  )}
                </div>

                {row.rejection_reason && (
                  <p className="rounded-xl border border-[#dfc0b2] bg-[#f6e4dc] px-3 py-1.5 text-xs font-medium text-[#93401f]">
                    Reason: {row.rejection_reason}
                  </p>
                )}

                {appId && !isTerminalOffer && row.status !== "Auto_Rejected" && (
                  <div className="flex flex-wrap items-center justify-end gap-2 border-t border-[#ded3c2] pt-3">
                    {row.status !== "Mock_Interview" && (
                      <button
                        type="button"
                        disabled={isUpdating}
                        onClick={() =>
                          handleTransition(
                            appId,
                            row.full_name ?? "Candidate",
                            "Mock_Interview"
                          )
                        }
                        className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-[#c1d0db] bg-[#dce5eb] px-3 py-1.5 text-xs font-semibold text-[#455b6c] transition hover:bg-[#cedbe3] disabled:opacity-50"
                      >
                        {isRowBusy ? (
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        ) : (
                          <Mic className="h-3.5 w-3.5" />
                        )}
                        <span>Move to Interview</span>
                      </button>
                    )}

                    <button
                      type="button"
                      disabled={isUpdating}
                      onClick={() =>
                        handleTransition(
                          appId,
                          row.full_name ?? "Candidate",
                          "Offered"
                        )
                      }
                      className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-[#737843] px-3.5 py-1.5 text-xs font-semibold text-[#fbf8f2] transition hover:bg-[#5e6335] disabled:opacity-50"
                    >
                      {isRowBusy ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : (
                        <Award className="h-3.5 w-3.5" />
                      )}
                      <span>Send Offer</span>
                    </button>

                    {row.status !== "Rejected" && (
                      <button
                        type="button"
                        disabled={isUpdating}
                        onClick={() =>
                          handleTransition(
                            appId,
                            row.full_name ?? "Candidate",
                            "Rejected"
                          )
                        }
                        className="inline-flex cursor-pointer items-center gap-1 rounded-xl border border-[#dfc0b2] bg-[#fbf8f2] px-3 py-1.5 text-xs font-medium text-[#93401f] transition hover:bg-[#f6e4dc] disabled:opacity-50"
                      >
                        <XCircle className="h-3.5 w-3.5" />
                        <span>Reject</span>
                      </button>
                    )}
                  </div>
                )}
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}
