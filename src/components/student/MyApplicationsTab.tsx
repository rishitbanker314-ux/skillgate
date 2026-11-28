"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import {
  ArrowRight,
  Award,
  Building2,
  CheckCircle2,
  Loader2,
} from "lucide-react";
import { acceptOfferAction } from "@/app/actions/student";
import { useSqlInspector } from "@/components/inspector/SqlInspectorProvider";
import {
  getApplicationStatusBadge,
  StatusPill,
} from "@/components/student/StatusBadge";
import type { StudentApplicationDetail } from "@/lib/student/data";

function getRoundHref(
  app: StudentApplicationDetail
): { href: string; label: string } | null {
  const { application_id: applicationId, status } = app;
  switch (status) {
    case "Quant_Round":
      return {
        href: `/assessments/${applicationId}/quant`,
        label: "Start Quant Round",
      };
    case "Shortlisted":
      if (app.require_quant) {
        return {
          href: `/assessments/${applicationId}/quant`,
          label: "Start Quant Round",
        };
      }
      if (app.require_coding) {
        return {
          href: `/assessments/${applicationId}/coding`,
          label: "Start Coding Round",
        };
      }
      if (app.require_mock) {
        return {
          href: `/assessments/${applicationId}/interview`,
          label: "Start AI Interview",
        };
      }
      return null;
    case "Coding_Round":
      return {
        href: `/assessments/${applicationId}/coding`,
        label: "Start Coding Round",
      };
    case "Mock_Interview":
      return {
        href: `/assessments/${applicationId}/interview`,
        label: "Start AI Interview",
      };
    default:
      return null;
  }
}

export function MyApplicationsTab({
  applications,
  isPlaced,
}: {
  applications: StudentApplicationDetail[];
  isPlaced: boolean;
}) {
  const router = useRouter();
  const { logEvents } = useSqlInspector();
  const [acceptingId, setAcceptingId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{
    type: "ok" | "err";
    text: string;
  } | null>(null);
  const [isAccepting, startAccepting] = useTransition();

  const handleAcceptOffer = (applicationId: string, title: string) => {
    setFeedback(null);
    setAcceptingId(applicationId);

    startAccepting(async () => {
      const res = await acceptOfferAction(applicationId);
      logEvents(res.dbTrace);
      setAcceptingId(null);

      if (!res.ok) {
        setFeedback({
          type: "err",
          text: res.error ?? "Failed to accept offer via RPC.",
        });
        return;
      }

      setFeedback({
        type: "ok",
        text: `Offer accepted for "${title}" via atomic PostgreSQL RPC accept_internship_offer.`,
      });
      router.refresh();
    });
  };

  return (
    <div className="space-y-4">
      {feedback && (
        <div
          className={`rounded-xl border px-4 py-3 text-xs font-medium ${
            feedback.type === "err"
              ? "border-red-300 bg-red-50 text-red-700 dark:border-red-900/60 dark:bg-red-950/40 dark:text-red-300"
              : "border-emerald-300 bg-emerald-50 text-emerald-700 dark:border-emerald-900/60 dark:bg-emerald-950/40 dark:text-emerald-300"
          }`}
        >
          {feedback.text}
        </div>
      )}

      {applications.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-zinc-300 bg-white p-10 text-center dark:border-zinc-800 dark:bg-zinc-900/40">
          <p className="text-sm font-medium text-zinc-700 dark:text-zinc-300">
            You haven&apos;t applied to any internships yet.
          </p>
          <p className="mt-1 text-xs text-zinc-500 dark:text-zinc-400">
            Switch to the Live Internship Feed tab and click Apply to see the
            PostgreSQL trigger verdict in real time.
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {applications.map((app) => {
            const badge = getApplicationStatusBadge(app.status);
            const roundLink = getRoundHref(app);
            const isAcceptingRow =
              isAccepting && acceptingId === app.application_id;

            return (
              <article
                key={app.application_id}
                className="rounded-2xl border border-zinc-200 bg-white p-5 shadow-sm dark:border-zinc-800 dark:bg-zinc-900/60"
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="text-base font-semibold text-zinc-900 dark:text-zinc-100">
                        {app.internship_title}
                      </h3>
                      <StatusPill label={badge.label} tone={badge.tone} />
                    </div>
                    <p className="mt-1 flex flex-wrap items-center gap-2 text-xs text-zinc-600 dark:text-zinc-400">
                      <span className="inline-flex items-center gap-1 font-medium text-zinc-800 dark:text-zinc-200">
                        <Building2 className="h-3.5 w-3.5" />
                        {app.company_name}
                      </span>
                      <span>• {app.location}</span>
                      <span>• {app.mode}</span>
                      <span className="font-mono">
                        • Match {app.match_score}% ({app.match_tier})
                      </span>
                    </p>
                  </div>

                  <span className="font-mono text-[11px] text-zinc-500 dark:text-zinc-400">
                    {new Date(app.applied_at).toLocaleDateString()}
                  </span>
                </div>

                {app.rejection_reason && (
                  <p className="mt-3 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs font-medium text-red-700 dark:border-red-900/60 dark:bg-red-950/40 dark:text-red-300">
                    Trigger Verdict: {app.rejection_reason}
                  </p>
                )}

                {app.attempts.length > 0 && (
                  <div className="mt-3 flex flex-wrap gap-2">
                    {app.attempts.map((attempt) => (
                      <span
                        key={attempt.attempt_id}
                        className={`inline-flex items-center gap-1 rounded-md border px-2.5 py-1 font-mono text-[11px] ${
                          attempt.passed
                            ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300"
                            : "border-red-500/30 bg-red-500/10 text-red-700 dark:text-red-300"
                        }`}
                      >
                        {attempt.round_type}: {attempt.score_pct}% (
                        {attempt.passed ? "Pass" : "Fail"})
                      </span>
                    ))}
                  </div>
                )}

                <div className="mt-4 flex flex-wrap items-center justify-end gap-2 border-t border-zinc-200 pt-3 dark:border-zinc-800">
                  {roundLink && (
                    <Link
                      href={roundLink.href}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-sky-600 px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-sky-700"
                    >
                      <span>{roundLink.label}</span>
                      <ArrowRight className="h-3.5 w-3.5" />
                    </Link>
                  )}

                  {app.status === "Offered" && !isPlaced && (
                    <button
                      type="button"
                      disabled={isAccepting}
                      onClick={() =>
                        handleAcceptOffer(
                          app.application_id,
                          app.internship_title
                        )
                      }
                      className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-emerald-600 px-4 py-2 text-xs font-semibold text-white transition hover:bg-emerald-700 disabled:opacity-50"
                    >
                      {isAcceptingRow ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : (
                        <Award className="h-3.5 w-3.5" />
                      )}
                      <span>Accept Offer</span>
                    </button>
                  )}

                  {app.status === "Accepted" && (
                    <span className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-3 py-1.5 text-xs font-semibold text-emerald-700 dark:text-emerald-300">
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      Offer Accepted (Placement Locked)
                    </span>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
