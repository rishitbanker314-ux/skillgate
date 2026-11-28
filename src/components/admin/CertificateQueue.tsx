"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import {
  CheckCircle2,
  ExternalLink,
  Loader2,
  ShieldCheck,
  XCircle,
} from "lucide-react";
import { reviewCertificationAction } from "@/app/actions/admin";
import { useSqlInspector } from "@/components/inspector/SqlInspectorProvider";
import { StatusPill } from "@/components/student/StatusBadge";
import type { PendingCertificationItem } from "@/lib/admin/data";

export function CertificateQueue({
  pendingCertifications,
  reviewedCount,
}: {
  pendingCertifications: PendingCertificationItem[];
  reviewedCount: number;
}) {
  const router = useRouter();
  const { logEvents } = useSqlInspector();
  const [busyCertId, setBusyCertId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{
    type: "ok" | "err";
    text: string;
  } | null>(null);
  const [isReviewing, startReviewing] = useTransition();

  const handleReview = (certId: string, decision: "Verified" | "Rejected") => {
    setFeedback(null);
    setBusyCertId(certId);

    startReviewing(async () => {
      const res = await reviewCertificationAction(certId, decision);
      logEvents(res.dbTrace);
      setBusyCertId(null);

      if (!res.ok) {
        setFeedback({
          type: "err",
          text: res.error ?? "Failed to update certification.",
        });
        return;
      }

      setFeedback({
        type: "ok",
        text:
          res.triggerSummary ??
          `Certification updated to ${decision} in PostgreSQL.`,
      });
      router.refresh();
    });
  };

  return (
    <section className="flex flex-col gap-4 rounded-2xl border border-zinc-200 bg-white p-6 shadow-sm dark:border-zinc-800 dark:bg-zinc-900/60">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <span className="flex size-10 items-center justify-center rounded-xl bg-amber-500/10 text-amber-600 dark:text-amber-400">
            <ShieldCheck className="size-5" />
          </span>
          <div>
            <h2 className="text-base font-semibold text-zinc-900 dark:text-zinc-100">
              Certificate Verification Queue
            </h2>
            <p className="text-xs text-zinc-500 dark:text-zinc-400">
              Approving sets{" "}
              <code className="font-mono">
                certifications.verification_status = &apos;Verified&apos;
              </code>{" "}
              and fires <code className="font-mono">trg_cert_verify_skill</code>
              .
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <StatusPill
            label={`${pendingCertifications.length} Pending`}
            tone={pendingCertifications.length > 0 ? "amber" : "green"}
          />
          <StatusPill label={`${reviewedCount} Reviewed`} tone="neutral" />
        </div>
      </div>

      {feedback && (
        <div
          className={`rounded-xl border px-4 py-2.5 text-xs font-medium ${
            feedback.type === "err"
              ? "border-red-300 bg-red-50 text-red-700 dark:border-red-900/60 dark:bg-red-950/40 dark:text-red-300"
              : "border-emerald-300 bg-emerald-50 text-emerald-700 dark:border-emerald-900/60 dark:bg-emerald-950/40 dark:text-emerald-300"
          }`}
        >
          {feedback.text}
        </div>
      )}

      {pendingCertifications.length === 0 ? (
        <div className="rounded-xl border border-dashed border-zinc-300 px-4 py-8 text-center text-xs text-zinc-500 dark:border-zinc-700 dark:text-zinc-400">
          All student certificates have been reviewed. New student uploads will
          appear here with status <code className="font-mono">Pending</code>.
        </div>
      ) : (
        <div className="flex flex-col gap-3">
          {pendingCertifications.map((cert) => {
            const isBusy = isReviewing && busyCertId === cert.cert_id;
            return (
              <article
                key={cert.cert_id}
                className="flex flex-col justify-between gap-3 rounded-xl border border-zinc-200 bg-zinc-50/70 p-4 sm:flex-row sm:items-center dark:border-zinc-800 dark:bg-zinc-950/60"
              >
                <div className="flex min-w-0 flex-col gap-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
                      {cert.title}
                    </h3>
                    <StatusPill label={cert.skill_name} tone="blue" />
                    <StatusPill label="Pending" tone="amber" />
                  </div>
                  <p className="text-xs text-zinc-600 dark:text-zinc-400">
                    Student:{" "}
                    <span className="font-medium text-zinc-900 dark:text-zinc-100">
                      {cert.student_name}
                    </span>{" "}
                    (<span className="font-mono">{cert.enrollment_no}</span>,{" "}
                    {cert.department}) • Issuer: {cert.issuer}
                  </p>
                  <div className="mt-1 flex flex-wrap items-center gap-2 text-xs">
                    <a
                      href={cert.file_url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 rounded-md border border-zinc-300 bg-white px-2.5 py-1 font-medium text-zinc-700 hover:bg-zinc-100 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-300"
                    >
                      <span>Preview File</span>
                      <ExternalLink className="size-3" />
                    </a>
                    {cert.credential_url && (
                      <a
                        href={cert.credential_url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 rounded-md border border-zinc-300 bg-white px-2.5 py-1 font-medium text-zinc-700 hover:bg-zinc-100 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-300"
                      >
                        <span>Credential URL</span>
                        <ExternalLink className="size-3" />
                      </a>
                    )}
                  </div>
                </div>

                <div className="flex shrink-0 items-center gap-2">
                  <button
                    type="button"
                    disabled={isReviewing}
                    onClick={() => handleReview(cert.cert_id, "Verified")}
                    className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-emerald-600 px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-emerald-700 disabled:opacity-50"
                  >
                    {isBusy ? (
                      <Loader2 className="size-3.5 animate-spin" />
                    ) : (
                      <CheckCircle2 className="size-3.5" />
                    )}
                    <span>Approve</span>
                  </button>

                  <button
                    type="button"
                    disabled={isReviewing}
                    onClick={() => handleReview(cert.cert_id, "Rejected")}
                    className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-red-300 bg-white px-3.5 py-2 text-xs font-semibold text-red-700 transition hover:bg-red-50 disabled:opacity-50 dark:border-red-900/60 dark:bg-zinc-900 dark:text-red-300"
                  >
                    <XCircle className="size-3.5" />
                    <span>Reject</span>
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}
