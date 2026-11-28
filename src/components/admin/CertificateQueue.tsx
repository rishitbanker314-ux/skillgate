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
    <section className="flex flex-col gap-4 rounded-2xl border border-[#ded3c2] bg-[#fbf8f2] p-6 shadow-2xs">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <span className="flex size-10 items-center justify-center rounded-xl bg-[#f3ead8] text-[#8c6223]">
            <ShieldCheck className="size-5" />
          </span>
          <div>
            <h2 className="font-serif text-xl font-medium text-[#2c241f]">
              Certificate Verification Queue
            </h2>
            <p className="text-xs text-[#756b60]">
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
              ? "border-[#dfc0b2] bg-[#f6e4dc] text-[#93401f]"
              : "border-[#c2c8a3] bg-[#d9ddc2]/60 text-[#535931]"
          }`}
        >
          {feedback.text}
        </div>
      )}

      {pendingCertifications.length === 0 ? (
        <div className="rounded-xl border border-dashed border-[#ded3c2] px-4 py-8 text-center text-xs text-[#756b60]">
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
                className="flex flex-col justify-between gap-3 rounded-xl border border-[#ded3c2] bg-[#f7f1e8]/70 p-4 sm:flex-row sm:items-center"
              >
                <div className="flex min-w-0 flex-col gap-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="text-sm font-semibold text-[#2c241f]">
                      {cert.title}
                    </h3>
                    <StatusPill label={cert.skill_name} tone="blue" />
                    <StatusPill label="Pending" tone="amber" />
                  </div>
                  <p className="text-xs text-[#756b60]">
                    Student:{" "}
                    <span className="font-medium text-[#2c241f]">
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
                      className="inline-flex items-center gap-1 rounded-xl border border-[#ded3c2] bg-[#fbf8f2] px-2.5 py-1 font-medium text-[#2c241f] hover:bg-[#e9dcc8]"
                    >
                      <span>Preview File</span>
                      <ExternalLink className="size-3" />
                    </a>
                    {cert.credential_url && (
                      <a
                        href={cert.credential_url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 rounded-xl border border-[#ded3c2] bg-[#fbf8f2] px-2.5 py-1 font-medium text-[#2c241f] hover:bg-[#e9dcc8]"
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
                    className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-[#737843] px-3.5 py-2 text-xs font-semibold text-[#fbf8f2] transition hover:bg-[#5e6335] disabled:opacity-50"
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
                    className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-[#dfc0b2] bg-[#fbf8f2] px-3.5 py-2 text-xs font-semibold text-[#93401f] transition hover:bg-[#f6e4dc] disabled:opacity-50"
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
