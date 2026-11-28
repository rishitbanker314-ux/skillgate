"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Building2,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  Loader2,
  Send,
  ShieldCheck,
  XCircle,
} from "lucide-react";
import { useSqlInspector } from "@/components/inspector/SqlInspectorProvider";
import {
  getApplicationStatusBadge,
  StatusPill,
} from "@/components/student/StatusBadge";
import type { QuantAssessmentContext } from "@/lib/assessments/quant";
import {
  QUANT_DURATION_SECONDS,
  type QuantResultSummary,
} from "@/lib/validations/quant";
import type { DbTraceEvent } from "@/types/inspector";

function formatClock(totalSeconds: number): string {
  const clamped = Math.max(0, totalSeconds);
  const mins = Math.floor(clamped / 60);
  const secs = clamped % 60;
  return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
}

function getNextRoundAction(
  applicationId: string,
  status: string
): { href: string; label: string; description: string } | null {
  switch (status) {
    case "Coding_Round":
      return {
        href: `/assessments/${applicationId}/coding`,
        label: "Proceed to Coding Round",
        description:
          "PostgreSQL trigger trg_advance_assessment_pipeline unlocked the Coding Round.",
      };
    case "Mock_Interview":
      return {
        href: `/assessments/${applicationId}/interview`,
        label: "Proceed to AI Mock Interview",
        description:
          "PostgreSQL trigger trg_advance_assessment_pipeline unlocked the AI Interview Round.",
      };
    default:
      return null;
  }
}

export function QuantRunnerClient({
  context,
}: {
  context: QuantAssessmentContext;
}) {
  const { logEvents } = useSqlInspector();
  const application = context.application;
  const questions = context.questions;

  const [currentIdx, setCurrentIdx] = useState(0);
  const [answers, setAnswers] = useState<Record<string, number>>({});
  const [secondsLeft, setSecondsLeft] = useState(QUANT_DURATION_SECONDS);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [result, setResult] = useState<QuantResultSummary | null>(
    context.existingResult
  );

  const submittedRef = useRef(Boolean(context.existingResult));
  const answersRef = useRef(answers);
  const secondsLeftRef = useRef(secondsLeft);

  useEffect(() => {
    answersRef.current = answers;
  }, [answers]);

  useEffect(() => {
    secondsLeftRef.current = secondsLeft;
  }, [secondsLeft]);

  const submitAssessment = useCallback(
    async (timedOut: boolean) => {
      if (!application || submittedRef.current) return;
      submittedRef.current = true;
      setIsSubmitting(true);
      setSubmitError(null);

      try {
        const res = await fetch("/api/assessments/quant", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            applicationId: application.application_id,
            answers: answersRef.current,
            timedOut,
            elapsedSeconds: QUANT_DURATION_SECONDS - secondsLeftRef.current,
          }),
        });

        const payload = (await res.json()) as {
          ok?: boolean;
          error?: string;
          result?: QuantResultSummary;
          dbTrace?: DbTraceEvent[];
        };

        if (Array.isArray(payload.dbTrace) && payload.dbTrace.length > 0) {
          logEvents(payload.dbTrace);
        }

        if (!res.ok || !payload.ok || !payload.result) {
          submittedRef.current = false;
          setIsSubmitting(false);
          setSubmitError(
            payload.error ?? "Failed to submit Quant assessment answers."
          );
          return;
        }

        setResult(payload.result);
        setIsSubmitting(false);
      } catch (err) {
        submittedRef.current = false;
        setIsSubmitting(false);
        setSubmitError(
          err instanceof Error
            ? err.message
            : "Network error while submitting Quant assessment."
        );
      }
    },
    [application, logEvents]
  );

  useEffect(() => {
    if (
      !application ||
      !context.canStartQuant ||
      questions.length === 0 ||
      result !== null
    ) {
      return;
    }

    const timer = window.setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          window.clearInterval(timer);
          void submitAssessment(true);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    return () => window.clearInterval(timer);
  }, [
    application,
    context.canStartQuant,
    questions.length,
    result,
    submitAssessment,
  ]);

  if (!application || context.error) {
    return (
      <main className="mx-auto w-full max-w-4xl flex-1 space-y-4 px-4 py-10 sm:px-6">
        <div className="rounded-2xl border border-red-300 bg-red-50 p-6 text-sm text-red-800 dark:border-red-900/60 dark:bg-red-950/40 dark:text-red-200">
          <h1 className="text-base font-semibold">Unable to Load Quant Round</h1>
          <p className="mt-1 text-xs opacity-90">
            {context.error ?? "Application context could not be resolved."}
          </p>
          <Link
            href="/student"
            className="mt-4 inline-flex items-center gap-1.5 rounded-lg bg-zinc-900 px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-zinc-800 dark:bg-zinc-100 dark:text-zinc-900"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Return to Student Portal
          </Link>
        </div>
      </main>
    );
  }

  // Result view (either newly graded or previously completed)
  if (result) {
    const statusBadge = getApplicationStatusBadge(result.updatedStatus);
    const nextRound = getNextRoundAction(
      application.application_id,
      result.updatedStatus
    );

    return (
      <main className="mx-auto w-full max-w-4xl flex-1 space-y-6 px-4 py-8 pb-24 sm:px-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <Link
            href="/student"
            className="inline-flex items-center gap-1.5 text-xs font-medium text-zinc-600 transition hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-100"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Back to My Applications
          </Link>
          <StatusPill label={statusBadge.label} tone={statusBadge.tone} />
        </div>

        <section
          className={`rounded-2xl border p-6 shadow-sm ${
            result.passed
              ? "border-emerald-300 bg-emerald-50/70 dark:border-emerald-900/60 dark:bg-emerald-950/30"
              : "border-red-300 bg-red-50/70 dark:border-red-900/60 dark:bg-red-950/30"
          }`}
        >
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="flex items-start gap-3">
              {result.passed ? (
                <CheckCircle2 className="mt-0.5 h-7 w-7 shrink-0 text-emerald-600 dark:text-emerald-400" />
              ) : (
                <XCircle className="mt-0.5 h-7 w-7 shrink-0 text-red-600 dark:text-red-400" />
              )}
              <div>
                <p className="text-[11px] font-semibold tracking-wider text-zinc-600 uppercase dark:text-zinc-400">
                  Quant Aptitude Result • {application.company_name}
                </p>
                <h1 className="mt-0.5 text-xl font-bold text-zinc-900 dark:text-zinc-50">
                  {result.passed
                    ? "Quant Round Passed"
                    : "Quant Cutoff Not Met"}
                </h1>
                <p className="mt-1 text-xs text-zinc-700 dark:text-zinc-300">
                  Role: <span className="font-semibold">{application.internship_title}</span>
                  {result.timedOut ? " • Auto-submitted at 10:00 timer expiry" : ""}
                </p>
              </div>
            </div>

            <div className="rounded-xl border border-zinc-200 bg-white px-4 py-3 text-right dark:border-zinc-800 dark:bg-zinc-950">
              <p className="text-[11px] font-medium text-zinc-500 dark:text-zinc-400">
                Server-Graded Score
              </p>
              <p className="font-mono text-2xl font-bold text-zinc-900 dark:text-zinc-100">
                {result.scorePct}%
              </p>
              <p className="font-mono text-[11px] text-zinc-500 dark:text-zinc-400">
                {result.correctCount}/{result.totalQuestions} correct • Cutoff{" "}
                {result.cutoffPct}%
              </p>
            </div>
          </div>

          <div className="mt-5 rounded-xl border border-zinc-200/80 bg-white/90 px-4 py-3 text-xs dark:border-zinc-800 dark:bg-zinc-900/70">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <ShieldCheck className="h-4 w-4 text-sky-600 dark:text-sky-400" />
                <span className="font-medium text-zinc-800 dark:text-zinc-200">
                  PostgreSQL Trigger Outcome (
                  <code className="font-mono text-[11px]">
                    trg_advance_assessment_pipeline
                  </code>
                  ):
                </span>
              </div>
              <StatusPill label={statusBadge.label} tone={statusBadge.tone} />
            </div>
            <p className="mt-1.5 text-zinc-600 dark:text-zinc-400">
              {nextRound
                ? nextRound.description
                : result.updatedStatus === "Recruiter_Ready"
                  ? "All required assessment rounds cleared. Your profile is now Recruiter Ready."
                  : result.rejectionReason ??
                    "Application status updated inside PostgreSQL on attempt insert."}
            </p>
          </div>

          <div className="mt-5 flex flex-wrap items-center justify-end gap-3">
            <Link
              href="/student"
              className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-300 bg-white px-4 py-2 text-xs font-semibold text-zinc-800 transition hover:bg-zinc-50 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200 dark:hover:bg-zinc-800"
            >
              View My Applications
            </Link>
            {nextRound && (
              <Link
                href={nextRound.href}
                className="inline-flex items-center gap-1.5 rounded-lg bg-sky-600 px-4 py-2 text-xs font-semibold text-white transition hover:bg-sky-700"
              >
                <span>{nextRound.label}</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            )}
          </div>
        </section>

        {result.feedback.length > 0 && (
          <section className="space-y-3 rounded-2xl border border-zinc-200 bg-white p-6 shadow-sm dark:border-zinc-800 dark:bg-zinc-900/60">
            <h2 className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
              Answer Breakdown
            </h2>
            <div className="space-y-3">
              {result.feedback.map((item, idx) => (
                <div
                  key={item.question_id}
                  className="rounded-xl border border-zinc-200 p-4 dark:border-zinc-800"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-mono text-[11px] font-semibold text-zinc-500 dark:text-zinc-400">
                      Q{idx + 1} • {item.topic} ({item.difficulty})
                    </span>
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                        item.is_correct
                          ? "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300"
                          : "bg-red-500/15 text-red-700 dark:text-red-300"
                      }`}
                    >
                      {item.is_correct ? "Correct" : "Incorrect"}
                    </span>
                  </div>
                  <p className="mt-2 text-sm font-medium text-zinc-900 dark:text-zinc-100">
                    {item.prompt}
                  </p>
                  <div className="mt-2 space-y-1 text-xs">
                    <p className="text-zinc-600 dark:text-zinc-400">
                      Your answer:{" "}
                      <span className="font-medium text-zinc-900 dark:text-zinc-200">
                        {item.selected_index !== null
                          ? item.options[item.selected_index] ?? "Unanswered"
                          : "Not answered"}
                      </span>
                    </p>
                    <p className="text-emerald-700 dark:text-emerald-300">
                      Correct answer:{" "}
                      <span className="font-semibold">
                        {item.options[item.correct_index]}
                      </span>
                    </p>
                    {item.explanation && (
                      <p className="pt-1 text-zinc-500 dark:text-zinc-400">
                        {item.explanation}
                      </p>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </section>
        )}
      </main>
    );
  }

  if (!context.canStartQuant || questions.length === 0) {
    const statusBadge = getApplicationStatusBadge(application.status);
    return (
      <main className="mx-auto w-full max-w-3xl flex-1 space-y-4 px-4 py-10 sm:px-6">
        <div className="rounded-2xl border border-amber-300 bg-amber-50 p-6 text-sm text-amber-900 dark:border-amber-900/60 dark:bg-amber-950/40 dark:text-amber-200">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h1 className="text-base font-semibold">Quant Round Unavailable</h1>
            <StatusPill label={statusBadge.label} tone={statusBadge.tone} />
          </div>
          <p className="mt-2 text-xs opacity-90">
            {questions.length === 0 && context.canStartQuant
              ? "No Quant questions are configured in question_bank yet."
              : `This application (${application.internship_title}) is currently '${application.status}'. Quant Aptitude can only be taken when status is Quant_Round or Shortlisted (with require_quant enabled).`}
          </p>
          <Link
            href="/student"
            className="mt-4 inline-flex items-center gap-1.5 rounded-lg bg-zinc-900 px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-zinc-800 dark:bg-zinc-100 dark:text-zinc-900"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Return to Student Portal
          </Link>
        </div>
      </main>
    );
  }

  const activeQuestion = questions[currentIdx];
  const answeredCount = Object.keys(answers).length;
  const isUrgent = secondsLeft <= 60;
  const selectedOption = answers[String(activeQuestion.question_id)] ?? null;

  return (
    <main className="mx-auto w-full max-w-5xl flex-1 space-y-6 px-4 py-8 pb-24 sm:px-6">
      {/* Header & Countdown Timer */}
      <header className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-zinc-200 bg-white p-5 shadow-sm dark:border-zinc-800 dark:bg-zinc-900/70">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <Link
              href="/student"
              className="inline-flex items-center gap-1 text-xs font-medium text-zinc-500 transition hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-100"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Exit
            </Link>
            <span className="text-zinc-300 dark:text-zinc-700">/</span>
            <span className="inline-flex items-center gap-1 text-xs font-medium text-zinc-600 dark:text-zinc-400">
              <Building2 className="h-3.5 w-3.5" />
              {application.company_name}
            </span>
          </div>
          <h1 className="mt-1 text-lg font-bold text-zinc-900 dark:text-zinc-50">
            Quant Aptitude Round — {application.internship_title}
          </h1>
          <p className="mt-0.5 text-xs text-zinc-500 dark:text-zinc-400">
            {questions.length} MCQs • Passing threshold:{" "}
            <span className="font-mono font-semibold text-zinc-700 dark:text-zinc-300">
              {application.min_quant_pct}%
            </span>{" "}
            • Server-graded into{" "}
            <code className="font-mono">assessment_attempts</code>
          </p>
        </div>

        <div className="flex items-center gap-3">
          <div
            className={`flex items-center gap-2 rounded-xl border px-4 py-2.5 font-mono text-base font-bold ${
              isUrgent
                ? "border-red-400 bg-red-50 text-red-700 dark:border-red-800 dark:bg-red-950/60 dark:text-red-300"
                : "border-sky-300 bg-sky-50 text-sky-800 dark:border-sky-800 dark:bg-sky-950/50 dark:text-sky-200"
            }`}
            aria-live="polite"
          >
            <Clock className="h-4 w-4" />
            <span>{formatClock(secondsLeft)}</span>
          </div>
        </div>
      </header>

      {submitError && (
        <div className="flex items-center gap-2 rounded-xl border border-red-300 bg-red-50 px-4 py-3 text-xs font-medium text-red-700 dark:border-red-900/60 dark:bg-red-950/40 dark:text-red-300">
          <AlertTriangle className="h-4 w-4 shrink-0" />
          <span>{submitError}</span>
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-12">
        {/* Main Question Card */}
        <section className="space-y-5 rounded-2xl border border-zinc-200 bg-white p-6 shadow-sm lg:col-span-8 dark:border-zinc-800 dark:bg-zinc-900/60">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-zinc-200 pb-3 dark:border-zinc-800">
            <span className="font-mono text-xs font-semibold text-sky-700 dark:text-sky-300">
              Question {currentIdx + 1} of {questions.length}
            </span>
            <div className="flex items-center gap-2 text-[11px] font-medium">
              <span className="rounded-md bg-zinc-100 px-2 py-0.5 text-zinc-700 dark:bg-zinc-800 dark:text-zinc-300">
                {activeQuestion.topic}
              </span>
              <span className="rounded-md bg-amber-500/10 px-2 py-0.5 text-amber-700 dark:text-amber-300">
                {activeQuestion.difficulty}
              </span>
            </div>
          </div>

          <p className="text-base leading-relaxed font-medium text-zinc-900 dark:text-zinc-100">
            {activeQuestion.prompt}
          </p>

          <div className="space-y-2.5" role="radiogroup" aria-label="Answer options">
            {activeQuestion.options.map((optionText, optionIdx) => {
              const isSelected = selectedOption === optionIdx;
              const letter = String.fromCharCode(65 + optionIdx);
              return (
                <button
                  key={`${activeQuestion.question_id}-${optionIdx}`}
                  type="button"
                  disabled={isSubmitting}
                  onClick={() =>
                    setAnswers((prev) => ({
                      ...prev,
                      [String(activeQuestion.question_id)]: optionIdx,
                    }))
                  }
                  className={`flex w-full cursor-pointer items-center gap-3 rounded-xl border px-4 py-3.5 text-left text-sm transition ${
                    isSelected
                      ? "border-sky-600 bg-sky-50 text-sky-950 ring-1 ring-sky-600 dark:border-sky-400 dark:bg-sky-950/40 dark:text-sky-100 dark:ring-sky-400"
                      : "border-zinc-200 bg-white text-zinc-800 hover:border-zinc-300 hover:bg-zinc-50 dark:border-zinc-800 dark:bg-zinc-950/40 dark:text-zinc-200 dark:hover:border-zinc-700 dark:hover:bg-zinc-800/50"
                  }`}
                >
                  <span
                    className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-lg font-mono text-xs font-bold ${
                      isSelected
                        ? "bg-sky-600 text-white dark:bg-sky-500 dark:text-zinc-950"
                        : "bg-zinc-100 text-zinc-600 dark:bg-zinc-800 dark:text-zinc-300"
                    }`}
                  >
                    {letter}
                  </span>
                  <span className="flex-1">{optionText}</span>
                </button>
              );
            })}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-zinc-200 pt-4 dark:border-zinc-800">
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={currentIdx === 0 || isSubmitting}
                onClick={() => setCurrentIdx((i) => Math.max(0, i - 1))}
                className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-zinc-300 px-3 py-2 text-xs font-semibold text-zinc-700 transition hover:bg-zinc-50 disabled:cursor-not-allowed disabled:opacity-40 dark:border-zinc-700 dark:text-zinc-300 dark:hover:bg-zinc-800"
              >
                <ChevronLeft className="h-3.5 w-3.5" />
                Previous
              </button>
              {selectedOption !== null && (
                <button
                  type="button"
                  disabled={isSubmitting}
                  onClick={() =>
                    setAnswers((prev) => {
                      const next = { ...prev };
                      delete next[String(activeQuestion.question_id)];
                      return next;
                    })
                  }
                  className="cursor-pointer rounded-lg px-2.5 py-2 text-xs font-medium text-zinc-500 transition hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-200"
                >
                  Clear choice
                </button>
              )}
            </div>

            {currentIdx < questions.length - 1 ? (
              <button
                type="button"
                disabled={isSubmitting}
                onClick={() =>
                  setCurrentIdx((i) => Math.min(questions.length - 1, i + 1))
                }
                className="inline-flex cursor-pointer items-center gap-1 rounded-lg bg-zinc-900 px-4 py-2 text-xs font-semibold text-white transition hover:bg-zinc-800 dark:bg-zinc-100 dark:text-zinc-900 dark:hover:bg-zinc-200"
              >
                Next
                <ChevronRight className="h-3.5 w-3.5" />
              </button>
            ) : (
              <button
                type="button"
                disabled={isSubmitting}
                onClick={() => void submitAssessment(false)}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-emerald-600 px-4 py-2 text-xs font-semibold text-white transition hover:bg-emerald-700 disabled:opacity-50"
              >
                {isSubmitting ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Send className="h-3.5 w-3.5" />
                )}
                <span>Submit Quant Round</span>
              </button>
            )}
          </div>
        </section>

        {/* Navigator Sidebar */}
        <aside className="space-y-4 rounded-2xl border border-zinc-200 bg-white p-5 shadow-sm lg:col-span-4 dark:border-zinc-800 dark:bg-zinc-900/60">
          <div className="flex items-center justify-between">
            <h2 className="text-xs font-semibold tracking-wider text-zinc-500 uppercase dark:text-zinc-400">
              Question Palette
            </h2>
            <span className="font-mono text-xs font-semibold text-zinc-700 dark:text-zinc-300">
              {answeredCount}/{questions.length} answered
            </span>
          </div>

          <div className="grid grid-cols-5 gap-2">
            {questions.map((q, idx) => {
              const isCurrent = idx === currentIdx;
              const isAnswered = answers[String(q.question_id)] !== undefined;
              return (
                <button
                  key={q.question_id}
                  type="button"
                  disabled={isSubmitting}
                  onClick={() => setCurrentIdx(idx)}
                  className={`cursor-pointer rounded-lg border py-2 font-mono text-xs font-semibold transition ${
                    isCurrent
                      ? "border-sky-600 bg-sky-600 text-white dark:border-sky-400 dark:bg-sky-500 dark:text-zinc-950"
                      : isAnswered
                        ? "border-emerald-500/40 bg-emerald-500/15 text-emerald-700 dark:text-emerald-300"
                        : "border-zinc-200 bg-zinc-50 text-zinc-600 hover:border-zinc-300 dark:border-zinc-800 dark:bg-zinc-950/60 dark:text-zinc-400"
                  }`}
                >
                  {idx + 1}
                </button>
              );
            })}
          </div>

          <div className="space-y-2 border-t border-zinc-200 pt-4 text-[11px] text-zinc-500 dark:border-zinc-800 dark:text-zinc-400">
            <p>
              Answers are verified strictly on the server against{" "}
              <code className="font-mono">question_bank</code>. Passing advances{" "}
              <code className="font-mono">applications.status</code> via{" "}
              <code className="font-mono">trg_advance_assessment_pipeline</code>.
            </p>
          </div>

          <button
            type="button"
            disabled={isSubmitting}
            onClick={() => void submitAssessment(false)}
            className="flex w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-emerald-600 px-4 py-2.5 text-xs font-semibold text-white transition hover:bg-emerald-700 disabled:opacity-50"
          >
            {isSubmitting ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Send className="h-4 w-4" />
            )}
            <span>Finish & Submit Test</span>
          </button>
        </aside>
      </div>
    </main>
  );
}
