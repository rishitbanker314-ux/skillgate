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
    <div className="flex h-[400px] items-center justify-center bg-[#fbf8f2] text-xs text-[#756b60]">
      <Loader2 className="mr-2 h-4 w-4 animate-spin" />
      Loading Code Workspace...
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
    <div className="space-y-3 rounded-2xl border border-[#ded3c2] bg-[#fbf8f2] p-5 shadow-2xs">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#ded3c2] pb-3">
        <div className="flex items-center gap-2">
          <Terminal className="h-4 w-4 text-[#737843]" />
          <h3 className="text-xs font-semibold tracking-wider text-[#756b60] uppercase">
            {title}
          </h3>
        </div>
        <span
          className={`rounded-full px-2.5 py-0.5 font-mono text-[11px] font-semibold ${
            passedCount === totalCount
              ? "bg-[#d9ddc2] text-[#535931]"
              : "bg-[#f3ead8] text-[#8c6223]"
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
                ? "border-[#c2c8a3] bg-[#d9ddc2]/35"
                : "border-[#dfc0b2] bg-[#f6e4dc]/70"
            }`}
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                {tc.passed ? (
                  <CheckCircle2 className="h-4 w-4 text-[#687343]" />
                ) : (
                  <XCircle className="h-4 w-4 text-[#93401f]" />
                )}
                <span className="font-mono font-semibold text-[#2c241f]">
                  {tc.visibility === "sample"
                    ? `Sample Case #${tc.index}`
                    : `Hidden Case #${tc.index}`}
                </span>
                {tc.visibility === "hidden" && (
                  <span className="inline-flex items-center gap-1 rounded bg-[#eee6d7] px-1.5 py-0.5 text-[10px] font-medium text-[#756b60]">
                    <Lock className="h-2.5 w-2.5" />
                    Server-Only
                  </span>
                )}
              </div>

              <div className="flex items-center gap-2 font-mono text-[11px] text-[#756b60]">
                {tc.runtimeMs !== null && <span>{tc.runtimeMs}ms</span>}
                {tc.exitCode !== null && <span>exit {tc.exitCode}</span>}
              </div>
            </div>

            {tc.visibility === "sample" && (
              <div className="mt-2.5 grid gap-2 sm:grid-cols-3">
                <div className="rounded-lg border border-[#ded3c2] bg-[#fbf8f2] p-2 font-mono text-[11px]">
                  <p className="text-[10px] font-semibold text-[#756b60] uppercase">
                    Stdin
                  </p>
                  <pre className="mt-0.5 whitespace-pre-wrap text-[#2c241f]">
                    {tc.stdin || "(empty)"}
                  </pre>
                </div>
                <div className="rounded-lg border border-[#ded3c2] bg-[#fbf8f2] p-2 font-mono text-[11px]">
                  <p className="text-[10px] font-semibold text-[#756b60] uppercase">
                    Expected
                  </p>
                  <pre className="mt-0.5 whitespace-pre-wrap text-[#535931]">
                    {tc.expected}
                  </pre>
                </div>
                <div className="rounded-lg border border-[#ded3c2] bg-[#fbf8f2] p-2 font-mono text-[11px]">
                  <p className="text-[10px] font-semibold text-[#756b60] uppercase">
                    Your Stdout
                  </p>
                  <pre
                    className={`mt-0.5 whitespace-pre-wrap ${
                      tc.passed ? "text-[#535931]" : "text-[#93401f]"
                    }`}
                  >
                    {tc.actual || "(empty)"}
                  </pre>
                </div>
              </div>
            )}

            {(tc.compileError || tc.stderr) && (
              <pre className="mt-2 overflow-x-auto rounded-lg border border-[#dfc0b2] bg-[#fbf8f2] p-2.5 font-mono text-[11px] text-[#93401f]">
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
      <main className="mx-auto w-full max-w-4xl flex-1 space-y-4 px-4 py-10 sm:px-8">
        <div className="rounded-2xl border border-[#dfc0b2] bg-[#f6e4dc] p-6 text-sm text-[#93401f]">
          <h1 className="font-serif text-xl font-medium">
            Unable to Load Coding Round
          </h1>
          <p className="mt-1 text-xs">
            {context.error ?? "Application context could not be resolved."}
          </p>
          <Link
            href="/student"
            className="mt-4 inline-flex items-center gap-1.5 rounded-xl bg-[#b9572d] px-3.5 py-2 text-xs font-semibold text-[#fbf8f2] transition hover:bg-[#93401f]"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Return to Student Portal
          </Link>
        </div>
      </main>
    );
  }

  if (submitResult) {
    const statusBadge = getApplicationStatusBadge(submitResult.updatedStatus);
    const nextMockHref =
      submitResult.updatedStatus === "Mock_Interview"
        ? `/assessments/${application.application_id}/interview`
        : null;

    return (
      <main className="mx-auto w-full max-w-4xl flex-1 space-y-6 px-4 py-8 pb-24 sm:px-8">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <Link
            href="/student"
            className="inline-flex items-center gap-1.5 text-xs font-medium text-[#756b60] transition hover:text-[#2c241f]"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Back to My Applications
          </Link>
          <StatusPill label={statusBadge.label} tone={statusBadge.tone} />
        </div>

        <section
          className={`rounded-2xl border p-6 shadow-2xs ${
            submitResult.passed
              ? "border-[#c2c8a3] bg-[#d9ddc2]/50"
              : "border-[#dfc0b2] bg-[#f6e4dc]"
          }`}
        >
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="flex items-start gap-3">
              {submitResult.passed ? (
                <CheckCircle2 className="mt-0.5 h-7 w-7 shrink-0 text-[#687343]" />
              ) : (
                <XCircle className="mt-0.5 h-7 w-7 shrink-0 text-[#93401f]" />
              )}
              <div>
                <p className="text-[11px] font-semibold tracking-wider text-[#756b60] uppercase">
                  Coding Round Result • {application.company_name}
                </p>
                <h1 className="mt-0.5 font-serif text-2xl font-medium text-[#2c241f]">
                  {submitResult.passed
                    ? "Coding Round Passed"
                    : "Coding Cutoff Not Met"}
                </h1>
                <p className="mt-1 text-xs text-[#756b60]">
                  Role:{" "}
                  <span className="font-semibold text-[#2c241f]">
                    {application.internship_title}
                  </span>{" "}
                  • Language:{" "}
                  <span className="font-mono font-semibold text-[#2c241f]">
                    {CODING_LANGUAGE_META[submitResult.language].label}
                  </span>
                </p>
              </div>
            </div>

            <div className="rounded-xl border border-[#ded3c2] bg-[#fbf8f2] px-4 py-3 text-right">
              <p className="text-[11px] font-medium text-[#756b60]">
                Test Suite Score
              </p>
              <p className="font-mono text-2xl font-bold text-[#2c241f]">
                {submitResult.scorePct}%
              </p>
              <p className="font-mono text-[11px] text-[#756b60]">
                {submitResult.passedCount}/{submitResult.totalCount} cases •
                Cutoff {submitResult.cutoffPct}%
              </p>
            </div>
          </div>

          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            <div className="rounded-xl border border-[#ded3c2] bg-[#fbf8f2] px-4 py-2.5 text-xs">
              <span className="text-[#756b60]">Sample Cases Passed: </span>
              <span className="font-mono font-semibold text-[#2c241f]">
                {submitResult.samplePassedCount}/{submitResult.sampleTotalCount}
              </span>
            </div>
            <div className="rounded-xl border border-[#ded3c2] bg-[#fbf8f2] px-4 py-2.5 text-xs">
              <span className="text-[#756b60]">Hidden Cases Passed: </span>
              <span className="font-mono font-semibold text-[#2c241f]">
                {submitResult.hiddenPassedCount}/{submitResult.hiddenTotalCount}
              </span>
            </div>
          </div>

          <div className="mt-4 rounded-xl border border-[#ded3c2] bg-[#fbf8f2] px-4 py-3 text-xs">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <ShieldCheck className="h-4 w-4 text-[#737843]" />
                <span className="font-medium text-[#2c241f]">
                  PostgreSQL Trigger Outcome (
                  <code className="font-mono text-[11px]">
                    trg_advance_assessment_pipeline
                  </code>
                  ):
                </span>
              </div>
              <StatusPill label={statusBadge.label} tone={statusBadge.tone} />
            </div>
            <p className="mt-1.5 text-[#756b60]">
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
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#ded3c2] bg-[#fbf8f2] px-4 py-2 text-xs font-semibold text-[#2c241f] transition hover:bg-[#eee6d7]"
            >
              View My Applications
            </Link>
            {nextMockHref && (
              <Link
                href={nextMockHref}
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#b9572d] px-4 py-2 text-xs font-semibold text-[#fbf8f2] transition hover:bg-[#93401f]"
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
      <main className="mx-auto w-full max-w-3xl flex-1 space-y-4 px-4 py-10 sm:px-8">
        <div className="rounded-2xl border border-[#dfd0b3] bg-[#f3ead8] p-6 text-sm text-[#2c241f]">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h1 className="font-serif text-xl font-medium">
              Coding Round Unavailable
            </h1>
            <StatusPill label={statusBadge.label} tone={statusBadge.tone} />
          </div>
          <p className="mt-2 text-xs text-[#756b60]">
            {!problem && context.canStartCoding
              ? "No Coding problems are configured in question_bank yet."
              : `This application (${application.internship_title}) is currently '${application.status}'. Coding Round opens once prior rounds pass (status = Coding_Round).`}
          </p>
          <Link
            href="/student"
            className="mt-4 inline-flex items-center gap-1.5 rounded-xl bg-[#b9572d] px-3.5 py-2 text-xs font-semibold text-[#fbf8f2] transition hover:bg-[#93401f]"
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
    <main className="mx-auto w-full max-w-6xl flex-1 space-y-5 px-4 py-7 pb-24 sm:px-8">
      <header className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-[#ded3c2] bg-[#fbf8f2] p-5 shadow-2xs">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <Link
              href="/student"
              className="inline-flex items-center gap-1 text-xs font-medium text-[#756b60] transition hover:text-[#2c241f]"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Back
            </Link>
            <span className="text-[#ded3c2]">/</span>
            <span className="inline-flex items-center gap-1 text-xs font-medium text-[#756b60]">
              <Building2 className="h-3.5 w-3.5" />
              {application.company_name}
            </span>
          </div>
          <h1 className="mt-1 flex items-center gap-2 font-serif text-2xl font-medium text-[#2c241f]">
            <Code2 className="h-5 w-5 text-[#b9572d]" />
            <span>Coding Round — {application.internship_title}</span>
          </h1>
          <p className="mt-0.5 text-xs text-[#756b60]">
            Problem #{problem.question_id} • Passing threshold:{" "}
            <span className="font-mono font-semibold text-[#2c241f]">
              {application.min_coding_pct}%
            </span>{" "}
            • Sandbox executed via OnlineCompiler Piston API
          </p>
        </div>

        <span className="rounded-xl border border-[#ded3c2] bg-[#eee6d7]/70 px-3 py-1.5 font-mono text-xs text-[#2c241f]">
          {problem.sampleCases.length} Sample + {problem.hiddenCount} Hidden
          Cases
        </span>
      </header>

      {errorMessage && (
        <div className="flex items-center gap-2 rounded-xl border border-[#dfc0b2] bg-[#f6e4dc] px-4 py-3 text-xs font-medium text-[#93401f]">
          <AlertTriangle className="h-4 w-4 shrink-0" />
          <span>{errorMessage}</span>
        </div>
      )}

      <div className="grid gap-5 lg:grid-cols-12">
        <section className="min-w-0 space-y-4 rounded-2xl border border-[#ded3c2] bg-[#fbf8f2] p-5 shadow-2xs lg:col-span-5">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#ded3c2] pb-3">
            <span className="font-mono text-xs font-semibold text-[#b9572d]">
              Problem #{problem.question_id}
            </span>
            <div className="flex items-center gap-2 text-[11px] font-medium">
              <span className="rounded-md bg-[#eee6d7] px-2 py-0.5 text-[#2c241f]">
                {problem.topic}
              </span>
              <span className="rounded-md bg-[#f3ead8] px-2 py-0.5 text-[#8c6223]">
                {problem.difficulty}
              </span>
            </div>
          </div>

          <div className="space-y-2">
            <h2 className="text-xs font-semibold tracking-wider text-[#756b60] uppercase">
              Problem Statement
            </h2>
            <p className="text-sm leading-relaxed text-[#2c241f]">
              {problem.prompt}
            </p>
          </div>

          <div className="space-y-2 rounded-xl border border-[#ded3c2] bg-[#eee6d7]/55 p-3.5 text-xs">
            <h3 className="font-semibold text-[#2c241f]">
              Execution &amp; Grading Constraints
            </h3>
            <ul className="list-disc space-y-1 pl-4 text-[#756b60]">
              <li>
                Read input strictly from standard input (
                <code className="font-mono">stdin</code>).
              </li>
              <li>
                Print only the final answer to standard output (
                <code className="font-mono">stdout</code>).
              </li>
              <li>
                Outputs are trimmed (<code className="font-mono">.trim()</code>)
                before comparison.
              </li>
              <li>
                Final submission runs {problem.sampleCases.length} sample +{" "}
                {problem.hiddenCount} hidden server-side test cases.
              </li>
            </ul>
          </div>

          <div className="space-y-3">
            <h3 className="text-xs font-semibold tracking-wider text-[#756b60] uppercase">
              Sample Input / Output
            </h3>
            {problem.sampleCases.map((sample) => (
              <div
                key={sample.index}
                className="space-y-2 rounded-xl border border-[#ded3c2] bg-[#f7f1e8]/60 p-3 text-xs"
              >
                <span className="font-mono text-[11px] font-semibold text-[#756b60]">
                  Sample #{sample.index}
                </span>
                <div className="grid gap-2 sm:grid-cols-2">
                  <div className="rounded-lg border border-[#ded3c2] bg-[#fbf8f2] p-2 font-mono text-[11px]">
                    <span className="block text-[10px] font-semibold text-[#756b60] uppercase">
                      Input (stdin)
                    </span>
                    <pre className="mt-1 whitespace-pre-wrap text-[#2c241f]">
                      {sample.stdin}
                    </pre>
                  </div>
                  <div className="rounded-lg border border-[#ded3c2] bg-[#fbf8f2] p-2 font-mono text-[11px]">
                    <span className="block text-[10px] font-semibold text-[#756b60] uppercase">
                      Expected Output
                    </span>
                    <pre className="mt-1 whitespace-pre-wrap text-[#535931]">
                      {sample.expected}
                    </pre>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </section>

        <section className="min-w-0 space-y-4 lg:col-span-7">
          <div className="overflow-hidden rounded-2xl border border-[#ded3c2] bg-[#fbf8f2] shadow-2xs">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#ded3c2] bg-[#eee6d7]/75 px-4 py-2.5">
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
                      className={`cursor-pointer rounded-xl px-3 py-1.5 text-xs font-semibold transition ${
                        active
                          ? "bg-[#b9572d] text-[#fbf8f2]"
                          : "border border-[#ded3c2] bg-[#fbf8f2] text-[#756b60] hover:text-[#2c241f]"
                      }`}
                    >
                      {meta.label}
                    </button>
                  );
                })}
              </div>

              <div className="flex items-center gap-2">
                <span className="hidden font-mono text-[11px] text-[#756b60] sm:inline">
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
                  className="inline-flex cursor-pointer items-center gap-1 rounded-xl border border-[#ded3c2] bg-[#fbf8f2] px-2.5 py-1.5 text-[11px] font-medium text-[#2c241f] transition hover:bg-[#e9dcc8] disabled:opacity-50"
                >
                  <RotateCcw className="h-3 w-3" />
                  Reset
                </button>
              </div>
            </div>

            <div className="h-[400px] w-full bg-white">
              <MonacoEditor
                height="400px"
                language={activeMeta.monacoLang}
                theme="vs"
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

            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#ded3c2] bg-[#eee6d7]/70 px-4 py-3">
              <p className="text-[11px] text-[#756b60]">
                Sample runs do not record an attempt. Final submit executes all{" "}
                {problem.sampleCases.length + problem.hiddenCount} test cases.
              </p>

              <div className="flex flex-wrap items-center gap-2.5">
                <button
                  type="button"
                  disabled={isBusy}
                  onClick={() => void executeCode("sample")}
                  className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-[#ded3c2] bg-[#fbf8f2] px-3.5 py-2 text-xs font-semibold text-[#2c241f] transition hover:bg-[#e9dcc8] disabled:opacity-50"
                >
                  {isRunningSample ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Play className="h-3.5 w-3.5 text-[#737843]" />
                  )}
                  <span>Run Sample Tests</span>
                </button>

                <button
                  type="button"
                  disabled={isBusy}
                  onClick={() => void executeCode("submit")}
                  className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-[#737843] px-4 py-2 text-xs font-semibold text-[#fbf8f2] transition hover:bg-[#5e6335] disabled:opacity-50"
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
