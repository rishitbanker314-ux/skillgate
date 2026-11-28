"use client";

import dynamic from "next/dynamic";
import Link from "next/link";
import { useState } from "react";
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Building2,
  CheckCircle2,
  Code2,
  Loader2,
  Lock,
  Play,
  RotateCcw,
  Send,
  ShieldCheck,
  Terminal,
  XCircle,
} from "lucide-react";
import { useSqlInspector } from "@/components/inspector/SqlInspectorProvider";
import {
  getApplicationStatusBadge,
  StatusPill,
} from "@/components/student/StatusBadge";
import type { CodingAssessmentContext } from "@/lib/assessments/coding";
import {
  CODING_LANGUAGE_META,
  type CodingLanguage,
  type CodingSampleRunResult,
  type CodingSubmitResult,
  type TestCaseExecutionResult,
} from "@/lib/validations/coding";
import type { DbTraceEvent } from "@/types/inspector";

const MonacoEditor = dynamic(() => import("@monaco-editor/react"), {
  ssr: false,
  loading: () => (
    <div className="flex h-[400px] items-center justify-center rounded-xl border border-zinc-800 bg-zinc-950 text-xs text-zinc-400">
      <Loader2 className="mr-2 h-4 w-4 animate-spin" />
      Loading Monaco Code Editor...
    </div>
  ),
});

const LANGUAGES: CodingLanguage[] = ["python", "javascript", "cpp"];

function TestResultsPanel({
  results,
  title,
  passedCount,
  totalCount,
}: {
  results: TestCaseExecutionResult[];
  title: string;
  passedCount: number;
  totalCount: number;
}) {
  return (
    <div className="space-y-3 rounded-2xl border border-zinc-200 bg-white p-5 shadow-sm dark:border-zinc-800 dark:bg-zinc-900/60">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-zinc-200 pb-3 dark:border-zinc-800">
        <div className="flex items-center gap-2">
          <Terminal className="h-4 w-4 text-sky-600 dark:text-sky-400" />
          <h3 className="text-xs font-semibold tracking-wider text-zinc-700 uppercase dark:text-zinc-300">
            {title}
          </h3>
        </div>
        <span
          className={`rounded-full px-2.5 py-0.5 font-mono text-[11px] font-semibold ${
            passedCount === totalCount
              ? "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300"
              : "bg-amber-500/15 text-amber-700 dark:text-amber-300"
          }`}
        >
          {passedCount}/{totalCount} Passed
        </span>
      </div>

      <div className="space-y-2.5">
        {results.map((tc) => (
          <div
            key={`${tc.visibility}-${tc.index}`}
            className={`rounded-xl border p-3.5 text-xs ${
              tc.passed
                ? "border-emerald-200 bg-emerald-50/50 dark:border-emerald-900/50 dark:bg-emerald-950/20"
                : "border-red-200 bg-red-50/50 dark:border-red-900/50 dark:bg-red-950/20"
            }`}
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                {tc.passed ? (
                  <CheckCircle2 className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
                ) : (
                  <XCircle className="h-4 w-4 text-red-600 dark:text-red-400" />
                )}
                <span className="font-mono font-semibold text-zinc-900 dark:text-zinc-100">
                  {tc.visibility === "sample"
                    ? `Sample Case #${tc.index}`
                    : `Hidden Case #${tc.index}`}
                </span>
                {tc.visibility === "hidden" && (
                  <span className="inline-flex items-center gap-1 rounded bg-zinc-200/70 px-1.5 py-0.5 text-[10px] font-medium text-zinc-600 dark:bg-zinc-800 dark:text-zinc-400">
                    <Lock className="h-2.5 w-2.5" />
                    Server-Only
                  </span>
                )}
              </div>

              <div className="flex items-center gap-2 font-mono text-[11px] text-zinc-500 dark:text-zinc-400">
                {tc.runtimeMs !== null && <span>{tc.runtimeMs}ms</span>}
                {tc.exitCode !== null && <span>exit {tc.exitCode}</span>}
              </div>
            </div>

            {tc.visibility === "sample" && (
              <div className="mt-2.5 grid gap-2 sm:grid-cols-3">
                <div className="rounded-lg bg-zinc-900/5 p-2 font-mono text-[11px] dark:bg-zinc-950/60">
                  <p className="text-[10px] font-semibold text-zinc-500 uppercase">
                    Stdin
                  </p>
                  <pre className="mt-0.5 whitespace-pre-wrap text-zinc-800 dark:text-zinc-200">
                    {tc.stdin || "(empty)"}
                  </pre>
                </div>
                <div className="rounded-lg bg-zinc-900/5 p-2 font-mono text-[11px] dark:bg-zinc-950/60">
                  <p className="text-[10px] font-semibold text-zinc-500 uppercase">
                    Expected
                  </p>
                  <pre className="mt-0.5 whitespace-pre-wrap text-emerald-700 dark:text-emerald-300">
                    {tc.expected}
                  </pre>
                </div>
                <div className="rounded-lg bg-zinc-900/5 p-2 font-mono text-[11px] dark:bg-zinc-950/60">
                  <p className="text-[10px] font-semibold text-zinc-500 uppercase">
                    Your Stdout
                  </p>
                  <pre
                    className={`mt-0.5 whitespace-pre-wrap ${
                      tc.passed
                        ? "text-emerald-700 dark:text-emerald-300"
                        : "text-red-700 dark:text-red-300"
                    }`}
                  >
                    {tc.actual || "(empty)"}
                  </pre>
                </div>
              </div>
            )}

            {(tc.compileError || tc.stderr) && (
              <pre className="mt-2 overflow-x-auto rounded-lg bg-zinc-950 p-2.5 font-mono text-[11px] text-red-300">
                {tc.compileError || tc.stderr}
              </pre>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}

export function CodingRunnerClient({
  context,
}: {
  context: CodingAssessmentContext;
}) {
  const { logEvents } = useSqlInspector();
  const application = context.application;
  const problem = context.problem;

  const [language, setLanguage] = useState<CodingLanguage>("python");
  const [codeByLang, setCodeByLang] = useState<Record<CodingLanguage, string>>(
    () =>
      problem?.starterCode ?? {
        python: "",
        javascript: "",
        cpp: "",
      }
  );
  const [isRunningSample, setIsRunningSample] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [sampleRun, setSampleRun] = useState<CodingSampleRunResult | null>(null);
  const [submitResult, setSubmitResult] = useState<CodingSubmitResult | null>(
    context.existingResult
  );

  if (!application || context.error) {
    return (
      <main className="mx-auto w-full max-w-4xl flex-1 space-y-4 px-4 py-10 sm:px-6">
        <div className="rounded-2xl border border-red-300 bg-red-50 p-6 text-sm text-red-800 dark:border-red-900/60 dark:bg-red-950/40 dark:text-red-200">
          <h1 className="text-base font-semibold">Unable to Load Coding Round</h1>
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

  // Final Submit Result Screen
  if (submitResult) {
    const statusBadge = getApplicationStatusBadge(submitResult.updatedStatus);
    const nextMockHref =
      submitResult.updatedStatus === "Mock_Interview"
        ? `/assessments/${application.application_id}/interview`
        : null;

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
            submitResult.passed
              ? "border-emerald-300 bg-emerald-50/70 dark:border-emerald-900/60 dark:bg-emerald-950/30"
              : "border-red-300 bg-red-50/70 dark:border-red-900/60 dark:bg-red-950/30"
          }`}
        >
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="flex items-start gap-3">
              {submitResult.passed ? (
                <CheckCircle2 className="mt-0.5 h-7 w-7 shrink-0 text-emerald-600 dark:text-emerald-400" />
              ) : (
                <XCircle className="mt-0.5 h-7 w-7 shrink-0 text-red-600 dark:text-red-400" />
              )}
              <div>
                <p className="text-[11px] font-semibold tracking-wider text-zinc-600 uppercase dark:text-zinc-400">
                  Coding Round Result • {application.company_name}
                </p>
                <h1 className="mt-0.5 text-xl font-bold text-zinc-900 dark:text-zinc-50">
                  {submitResult.passed
                    ? "Coding Round Passed"
                    : "Coding Cutoff Not Met"}
                </h1>
                <p className="mt-1 text-xs text-zinc-700 dark:text-zinc-300">
                  Role:{" "}
                  <span className="font-semibold">
                    {application.internship_title}
                  </span>{" "}
                  • Language:{" "}
                  <span className="font-mono font-semibold">
                    {CODING_LANGUAGE_META[submitResult.language].label}
                  </span>
                </p>
              </div>
            </div>

            <div className="rounded-xl border border-zinc-200 bg-white px-4 py-3 text-right dark:border-zinc-800 dark:bg-zinc-950">
              <p className="text-[11px] font-medium text-zinc-500 dark:text-zinc-400">
                Test Suite Score
              </p>
              <p className="font-mono text-2xl font-bold text-zinc-900 dark:text-zinc-100">
                {submitResult.scorePct}%
              </p>
              <p className="font-mono text-[11px] text-zinc-500 dark:text-zinc-400">
                {submitResult.passedCount}/{submitResult.totalCount} cases • Cutoff{" "}
                {submitResult.cutoffPct}%
              </p>
            </div>
          </div>

          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            <div className="rounded-xl border border-zinc-200/80 bg-white/90 px-4 py-2.5 text-xs dark:border-zinc-800 dark:bg-zinc-900/70">
              <span className="text-zinc-500 dark:text-zinc-400">
                Sample Cases Passed:{" "}
              </span>
              <span className="font-mono font-semibold text-zinc-900 dark:text-zinc-100">
                {submitResult.samplePassedCount}/{submitResult.sampleTotalCount}
              </span>
            </div>
            <div className="rounded-xl border border-zinc-200/80 bg-white/90 px-4 py-2.5 text-xs dark:border-zinc-800 dark:bg-zinc-900/70">
              <span className="text-zinc-500 dark:text-zinc-400">
                Hidden Cases Passed:{" "}
              </span>
              <span className="font-mono font-semibold text-zinc-900 dark:text-zinc-100">
                {submitResult.hiddenPassedCount}/{submitResult.hiddenTotalCount}
              </span>
            </div>
          </div>

          <div className="mt-4 rounded-xl border border-zinc-200/80 bg-white/90 px-4 py-3 text-xs dark:border-zinc-800 dark:bg-zinc-900/70">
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
              {nextMockHref
                ? "PostgreSQL trigger trg_advance_assessment_pipeline verified your Coding score and advanced this application to the AI Mock Interview round."
                : submitResult.updatedStatus === "Recruiter_Ready"
                  ? "All required assessment rounds cleared. Your application is now Recruiter Ready."
                  : submitResult.rejectionReason ??
                    "Application status updated automatically inside PostgreSQL on attempt insert."}
            </p>
          </div>

          <div className="mt-5 flex flex-wrap items-center justify-end gap-3">
            <Link
              href="/student"
              className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-300 bg-white px-4 py-2 text-xs font-semibold text-zinc-800 transition hover:bg-zinc-50 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200 dark:hover:bg-zinc-800"
            >
              View My Applications
            </Link>
            {nextMockHref && (
              <Link
                href={nextMockHref}
                className="inline-flex items-center gap-1.5 rounded-lg bg-sky-600 px-4 py-2 text-xs font-semibold text-white transition hover:bg-sky-700"
              >
                <span>Proceed to AI Mock Interview</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            )}
          </div>
        </section>

        {submitResult.results.length > 0 && (
          <TestResultsPanel
            results={submitResult.results}
            title="Final Submission Test Breakdown"
            passedCount={submitResult.passedCount}
            totalCount={submitResult.totalCount}
          />
        )}
      </main>
    );
  }

  if (!context.canStartCoding || !problem) {
    const statusBadge = getApplicationStatusBadge(application.status);
    return (
      <main className="mx-auto w-full max-w-3xl flex-1 space-y-4 px-4 py-10 sm:px-6">
        <div className="rounded-2xl border border-amber-300 bg-amber-50 p-6 text-sm text-amber-900 dark:border-amber-900/60 dark:bg-amber-950/40 dark:text-amber-200">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h1 className="text-base font-semibold">Coding Round Unavailable</h1>
            <StatusPill label={statusBadge.label} tone={statusBadge.tone} />
          </div>
          <p className="mt-2 text-xs opacity-90">
            {!problem && context.canStartCoding
              ? "No Coding problems are configured in question_bank yet."
              : `This application (${application.internship_title}) is currently '${application.status}'. Coding Round opens once prior rounds pass (status = Coding_Round).`}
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

  const executeCode = async (mode: "sample" | "submit") => {
    setErrorMessage(null);
    if (mode === "sample") {
      setIsRunningSample(true);
    } else {
      setIsSubmitting(true);
    }

    try {
      const res = await fetch("/api/assessments/coding", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          applicationId: application.application_id,
          questionId: problem.question_id,
          language,
          code: codeByLang[language],
          mode,
        }),
      });

      const payload = (await res.json()) as {
        ok?: boolean;
        error?: string;
        result?: CodingSampleRunResult | CodingSubmitResult;
        dbTrace?: DbTraceEvent[];
      };

      if (Array.isArray(payload.dbTrace) && payload.dbTrace.length > 0) {
        logEvents(payload.dbTrace);
      }

      if (!res.ok || !payload.ok || !payload.result) {
        setErrorMessage(
          payload.error ?? "Execution failed. Please review your code."
        );
        return;
      }

      if (payload.result.mode === "sample") {
        setSampleRun(payload.result);
      } else {
        setSubmitResult(payload.result);
      }
    } catch (err) {
      setErrorMessage(
        err instanceof Error
          ? err.message
          : "Network error communicating with coding judge."
      );
    } finally {
      setIsRunningSample(false);
      setIsSubmitting(false);
    }
  };

  const isBusy = isRunningSample || isSubmitting;
  const activeMeta = CODING_LANGUAGE_META[language];

  return (
    <main className="mx-auto w-full max-w-7xl flex-1 space-y-5 px-4 py-7 pb-24 sm:px-6">
      {/* Header */}
      <header className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-zinc-200 bg-white p-5 shadow-sm dark:border-zinc-800 dark:bg-zinc-900/70">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <Link
              href="/student"
              className="inline-flex items-center gap-1 text-xs font-medium text-zinc-500 transition hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-100"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Back
            </Link>
            <span className="text-zinc-300 dark:text-zinc-700">/</span>
            <span className="inline-flex items-center gap-1 text-xs font-medium text-zinc-600 dark:text-zinc-400">
              <Building2 className="h-3.5 w-3.5" />
              {application.company_name}
            </span>
          </div>
          <h1 className="mt-1 flex items-center gap-2 text-lg font-bold text-zinc-900 dark:text-zinc-50">
            <Code2 className="h-5 w-5 text-sky-600 dark:text-sky-400" />
            <span>Coding Round — {application.internship_title}</span>
          </h1>
          <p className="mt-0.5 text-xs text-zinc-500 dark:text-zinc-400">
            Problem #{problem.question_id} • Passing threshold:{" "}
            <span className="font-mono font-semibold text-zinc-700 dark:text-zinc-300">
              {application.min_coding_pct}%
            </span>{" "}
            • Sandbox executed via OnlineCompiler Piston API
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 text-xs">
          <span className="rounded-lg border border-zinc-200 bg-zinc-50 px-3 py-1.5 font-mono text-zinc-700 dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-300">
            {problem.sampleCases.length} Sample + {problem.hiddenCount} Hidden Cases
          </span>
        </div>
      </header>

      {errorMessage && (
        <div className="flex items-center gap-2 rounded-xl border border-red-300 bg-red-50 px-4 py-3 text-xs font-medium text-red-700 dark:border-red-900/60 dark:bg-red-950/40 dark:text-red-300">
          <AlertTriangle className="h-4 w-4 shrink-0" />
          <span>{errorMessage}</span>
        </div>
      )}

      {/* Split-Screen IDE Layout */}
      <div className="grid gap-5 lg:grid-cols-12">
        {/* Left Pane: Problem Description & Sample I/O */}
        <section className="space-y-4 rounded-2xl border border-zinc-200 bg-white p-5 shadow-sm lg:col-span-5 dark:border-zinc-800 dark:bg-zinc-900/60">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-zinc-200 pb-3 dark:border-zinc-800">
            <span className="font-mono text-xs font-semibold text-sky-700 dark:text-sky-300">
              Problem #{problem.question_id}
            </span>
            <div className="flex items-center gap-2 text-[11px] font-medium">
              <span className="rounded-md bg-zinc-100 px-2 py-0.5 text-zinc-700 dark:bg-zinc-800 dark:text-zinc-300">
                {problem.topic}
              </span>
              <span className="rounded-md bg-amber-500/10 px-2 py-0.5 text-amber-700 dark:text-amber-300">
                {problem.difficulty}
              </span>
            </div>
          </div>

          <div className="space-y-2">
            <h2 className="text-xs font-semibold tracking-wider text-zinc-500 uppercase dark:text-zinc-400">
              Problem Statement
            </h2>
            <p className="text-sm leading-relaxed text-zinc-900 dark:text-zinc-100">
              {problem.prompt}
            </p>
          </div>

          <div className="space-y-2 rounded-xl border border-zinc-200 bg-zinc-50 p-3.5 text-xs dark:border-zinc-800 dark:bg-zinc-950/60">
            <h3 className="font-semibold text-zinc-800 dark:text-zinc-200">
              Execution & Grading Constraints
            </h3>
            <ul className="list-disc space-y-1 pl-4 text-zinc-600 dark:text-zinc-400">
              <li>Read input strictly from standard input (<code className="font-mono">stdin</code>).</li>
              <li>Print only the final answer to standard output (<code className="font-mono">stdout</code>).</li>
              <li>Outputs are trimmed (<code className="font-mono">.trim()</code>) before comparison.</li>
              <li>
                Final submission runs {problem.sampleCases.length} sample +{" "}
                {problem.hiddenCount} hidden server-side test cases.
              </li>
            </ul>
          </div>

          <div className="space-y-3">
            <h3 className="text-xs font-semibold tracking-wider text-zinc-500 uppercase dark:text-zinc-400">
              Sample Input / Output
            </h3>
            {problem.sampleCases.map((sample) => (
              <div
                key={sample.index}
                className="space-y-2 rounded-xl border border-zinc-200 p-3 text-xs dark:border-zinc-800"
              >
                <span className="font-mono text-[11px] font-semibold text-zinc-500 dark:text-zinc-400">
                  Sample #{sample.index}
                </span>
                <div className="grid gap-2 sm:grid-cols-2">
                  <div className="rounded-lg bg-zinc-100 p-2 font-mono text-[11px] dark:bg-zinc-950">
                    <span className="block text-[10px] font-semibold text-zinc-500 uppercase">
                      Input (stdin)
                    </span>
                    <pre className="mt-1 whitespace-pre-wrap text-zinc-900 dark:text-zinc-100">
                      {sample.stdin}
                    </pre>
                  </div>
                  <div className="rounded-lg bg-zinc-100 p-2 font-mono text-[11px] dark:bg-zinc-950">
                    <span className="block text-[10px] font-semibold text-zinc-500 uppercase">
                      Expected Output
                    </span>
                    <pre className="mt-1 whitespace-pre-wrap text-emerald-700 dark:text-emerald-300">
                      {sample.expected}
                    </pre>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* Right Pane: Monaco Editor + Action Bar + Output Panel */}
        <section className="space-y-4 lg:col-span-7">
          <div className="overflow-hidden rounded-2xl border border-zinc-200 bg-zinc-950 shadow-sm dark:border-zinc-800">
            {/* Toolbar */}
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-zinc-800 bg-zinc-900 px-4 py-2.5">
              <div className="flex items-center gap-1.5">
                {LANGUAGES.map((lang) => {
                  const meta = CODING_LANGUAGE_META[lang];
                  const active = language === lang;
                  return (
                    <button
                      key={lang}
                      type="button"
                      disabled={isBusy}
                      onClick={() => setLanguage(lang)}
                      className={`cursor-pointer rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                        active
                          ? "bg-sky-600 text-white"
                          : "bg-zinc-800 text-zinc-300 hover:bg-zinc-700"
                      }`}
                    >
                      {meta.label}
                    </button>
                  );
                })}
              </div>

              <div className="flex items-center gap-2">
                <span className="hidden font-mono text-[11px] text-zinc-400 sm:inline">
                  {activeMeta.badge}
                </span>
                <button
                  type="button"
                  disabled={isBusy}
                  onClick={() =>
                    setCodeByLang((prev) => ({
                      ...prev,
                      [language]: problem.starterCode[language],
                    }))
                  }
                  className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-zinc-700 bg-zinc-800 px-2.5 py-1.5 text-[11px] font-medium text-zinc-300 transition hover:bg-zinc-700 disabled:opacity-50"
                >
                  <RotateCcw className="h-3 w-3" />
                  Reset
                </button>
              </div>
            </div>

            {/* Monaco Editor */}
            <div className="h-[400px] w-full">
              <MonacoEditor
                height="400px"
                language={activeMeta.monacoLang}
                theme="vs-dark"
                value={codeByLang[language]}
                onChange={(val) =>
                  setCodeByLang((prev) => ({
                    ...prev,
                    [language]: val ?? "",
                  }))
                }
                options={{
                  minimap: { enabled: false },
                  fontSize: 14,
                  lineNumbers: "on",
                  scrollBeyondLastLine: false,
                  automaticLayout: true,
                  tabSize: 2,
                  padding: { top: 12, bottom: 12 },
                }}
              />
            </div>

            {/* Footer Action Buttons */}
            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-zinc-800 bg-zinc-900 px-4 py-3">
              <p className="text-[11px] text-zinc-400">
                Sample runs do not record an attempt. Final submit executes all{" "}
                {problem.sampleCases.length + problem.hiddenCount} test cases.
              </p>

              <div className="flex flex-wrap items-center gap-2.5">
                <button
                  type="button"
                  disabled={isBusy}
                  onClick={() => void executeCode("sample")}
                  className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-zinc-700 bg-zinc-800 px-3.5 py-2 text-xs font-semibold text-zinc-100 transition hover:bg-zinc-700 disabled:opacity-50"
                >
                  {isRunningSample ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Play className="h-3.5 w-3.5 text-sky-400" />
                  )}
                  <span>Run Sample Tests</span>
                </button>

                <button
                  type="button"
                  disabled={isBusy}
                  onClick={() => void executeCode("submit")}
                  className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-emerald-600 px-4 py-2 text-xs font-semibold text-white transition hover:bg-emerald-700 disabled:opacity-50"
                >
                  {isSubmitting ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Send className="h-3.5 w-3.5" />
                  )}
                  <span>Submit Final Solution</span>
                </button>
              </div>
            </div>
          </div>

          {sampleRun && (
            <TestResultsPanel
              results={sampleRun.results}
              title={`Sample Output (${CODING_LANGUAGE_META[sampleRun.language].label})`}
              passedCount={sampleRun.passedCount}
              totalCount={sampleRun.totalCount}
            />
          )}
        </section>
      </div>
    </main>
  );
}
