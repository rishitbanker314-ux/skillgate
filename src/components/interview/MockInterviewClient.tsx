"use client";

import Link from "next/link";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import {
  AlertTriangle,
  ArrowLeft,
  Award,
  Bot,
  Briefcase,
  CheckCircle2,
  History,
  Loader2,
  MessageSquare,
  Mic,
  MicOff,
  Play,
  RotateCcw,
  Send,
  ShieldCheck,
  Sparkles,
  User,
  XCircle,
} from "lucide-react";
import { useSqlInspector } from "@/components/inspector/SqlInspectorProvider";
import {
  getApplicationStatusBadge,
  StatusPill,
} from "@/components/student/StatusBadge";
import type {
  OfficialInterviewContext,
  PracticeInterviewContext,
} from "@/lib/assessments/interview";
import {
  INTERVIEW_TOTAL_QUESTIONS,
  PRACTICE_CUSTOM_ROLES,
  type CompletedInterviewResult,
  type TranscriptMessage,
} from "@/lib/validations/interview";
import type { DbTraceEvent } from "@/types/inspector";

interface SpeechRecognitionAlternativeLike {
  transcript: string;
}

interface SpeechRecognitionResultLike {
  isFinal: boolean;
  0: SpeechRecognitionAlternativeLike;
}

interface SpeechRecognitionEventLike {
  resultIndex: number;
  results: ArrayLike<SpeechRecognitionResultLike>;
}

interface SpeechRecognitionInstance {
  continuous: boolean;
  interimResults: boolean;
  lang: string;
  onresult: ((ev: SpeechRecognitionEventLike) => void) | null;
  onerror: (() => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

type SpeechRecognitionConstructor = new () => SpeechRecognitionInstance;

function getSpeechConstructor(): SpeechRecognitionConstructor | null {
  if (typeof window === "undefined") return null;
  const win = window as unknown as {
    SpeechRecognition?: SpeechRecognitionConstructor;
    webkitSpeechRecognition?: SpeechRecognitionConstructor;
  };
  return win.SpeechRecognition ?? win.webkitSpeechRecognition ?? null;
}

function subscribeNoop(): () => void {
  return () => {};
}

type InterviewClientProps =
  | { context: OfficialInterviewContext }
  | { context: PracticeInterviewContext };

export function MockInterviewClient({ context }: InterviewClientProps) {
  const { logEvents } = useSqlInspector();
  const isOfficial = context.mode === "official";
  const application = isOfficial ? context.application : null;

  const speechSupported = useSyncExternalStore(
    subscribeNoop,
    () => getSpeechConstructor() !== null,
    () => false
  );

  // Practice role configuration
  const practiceOptions = !isOfficial ? context.roleOptions : [];
  const [selectedInternshipId, setSelectedInternshipId] = useState<string>(
    practiceOptions[0]?.internship_id ?? "custom"
  );
  const [customRoleTitle, setCustomRoleTitle] = useState<string>(
    PRACTICE_CUSTOM_ROLES[0].title
  );

  // Live conversation state
  const [hasStarted, setHasStarted] = useState(false);
  const [transcript, setTranscript] = useState<TranscriptMessage[]>([]);
  const [questionNumber, setQuestionNumber] = useState(0);
  const [draftAnswer, setDraftAnswer] = useState("");
  const [isLoadingTurn, setIsLoadingTurn] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [completedResult, setCompletedResult] =
    useState<CompletedInterviewResult | null>(
      isOfficial ? context.existingResult : null
    );
  const [showTranscriptReview, setShowTranscriptReview] = useState(false);

  // Web Speech API state
  const [isListening, setIsListening] = useState(false);
  const recognitionRef = useRef<SpeechRecognitionInstance | null>(null);
  const chatEndRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [transcript, isLoadingTurn]);

  useEffect(() => {
    return () => {
      recognitionRef.current?.stop();
    };
  }, []);

  if (isOfficial && (!application || context.error)) {
    return (
      <main className="mx-auto w-full max-w-4xl flex-1 space-y-4 px-4 py-10 sm:px-6">
        <div className="rounded-2xl border border-red-300 bg-red-50 p-6 text-sm text-red-800 dark:border-red-900/60 dark:bg-red-950/40 dark:text-red-200">
          <h1 className="text-base font-semibold">
            Unable to Load AI Mock Interview
          </h1>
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

  const activePracticeRole =
    selectedInternshipId !== "custom"
      ? practiceOptions.find((o) => o.internship_id === selectedInternshipId) ??
        null
      : null;

  const activeTargetRole = isOfficial
    ? `${application?.internship_title ?? ""} (${application?.company_name ?? ""})`
    : activePracticeRole
      ? `${activePracticeRole.title} (${activePracticeRole.company_name})`
      : customRoleTitle.trim() || PRACTICE_CUSTOM_ROLES[0].title;

  const activeRoleSkills = isOfficial
    ? application?.required_skills ?? []
    : activePracticeRole?.required_skills ?? [];

  const toggleVoiceInput = () => {
    if (isListening) {
      recognitionRef.current?.stop();
      setIsListening(false);
      return;
    }

    const SpeechCtor = getSpeechConstructor();
    if (!SpeechCtor) return;

    const recognition = new SpeechCtor();
    recognition.continuous = true;
    recognition.interimResults = false;
    recognition.lang = "en-US";

    recognition.onresult = (event) => {
      let spoken = "";
      for (let i = event.resultIndex; i < event.results.length; i++) {
        if (event.results[i]?.isFinal) {
          spoken += `${event.results[i][0]?.transcript ?? ""} `;
        }
      }
      const trimmed = spoken.trim();
      if (trimmed) {
        setDraftAnswer((prev) => (prev ? `${prev} ${trimmed}` : trimmed));
      }
    };

    recognition.onerror = () => {
      setIsListening(false);
    };

    recognition.onend = () => {
      setIsListening(false);
    };

    recognitionRef.current = recognition;
    recognition.start();
    setIsListening(true);
  };

  const handleStartInterview = async () => {
    setErrorMessage(null);
    setIsLoadingTurn(true);

    try {
      const res = await fetch("/api/interview", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "start",
          applicationId: application?.application_id ?? null,
          internshipId: activePracticeRole?.internship_id ?? null,
          targetRole: activeTargetRole,
          transcript: [],
        }),
      });

      const payload = (await res.json()) as {
        ok?: boolean;
        error?: string;
        questionNumber?: number;
        transcript?: TranscriptMessage[];
        dbTrace?: DbTraceEvent[];
      };

      if (Array.isArray(payload.dbTrace) && payload.dbTrace.length > 0) {
        logEvents(payload.dbTrace);
      }

      if (!res.ok || !payload.ok || !payload.transcript) {
        setErrorMessage(payload.error ?? "Failed to initialize Gemini interview.");
        return;
      }

      setTranscript(payload.transcript);
      setQuestionNumber(payload.questionNumber ?? 1);
      setHasStarted(true);
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : "Network error starting interview."
      );
    } finally {
      setIsLoadingTurn(false);
    }
  };

  const handleSubmitAnswer = async () => {
    const cleaned = draftAnswer.trim();
    if (!cleaned || isLoadingTurn) return;

    if (isListening) {
      recognitionRef.current?.stop();
      setIsListening(false);
    }

    setErrorMessage(null);
    setIsLoadingTurn(true);

    try {
      const res = await fetch("/api/interview", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "answer",
          applicationId: application?.application_id ?? null,
          internshipId: activePracticeRole?.internship_id ?? null,
          targetRole: activeTargetRole,
          transcript,
          answer: cleaned,
        }),
      });

      const payload = (await res.json()) as {
        ok?: boolean;
        completed?: boolean;
        error?: string;
        questionNumber?: number;
        transcript?: TranscriptMessage[];
        result?: CompletedInterviewResult;
        dbTrace?: DbTraceEvent[];
      };

      if (Array.isArray(payload.dbTrace) && payload.dbTrace.length > 0) {
        logEvents(payload.dbTrace);
      }

      if (!res.ok || !payload.ok) {
        setErrorMessage(
          payload.error ?? "Failed to process interview response."
        );
        return;
      }

      setDraftAnswer("");

      if (payload.completed && payload.result) {
        setCompletedResult(payload.result);
      } else if (payload.transcript) {
        setTranscript(payload.transcript);
        setQuestionNumber(payload.questionNumber ?? questionNumber + 1);
      }
    } catch (err) {
      setErrorMessage(
        err instanceof Error
          ? err.message
          : "Network error submitting interview response."
      );
    } finally {
      setIsLoadingTurn(false);
    }
  };

  const resetPractice = () => {
    setHasStarted(false);
    setTranscript([]);
    setQuestionNumber(0);
    setDraftAnswer("");
    setErrorMessage(null);
    setCompletedResult(null);
    setShowTranscriptReview(false);
  };

  // Completed Result & Rubric Screen
  if (completedResult) {
    const outcome = completedResult.officialOutcome;
    const statusBadge = outcome
      ? getApplicationStatusBadge(outcome.updatedStatus)
      : null;

    return (
      <main className="mx-auto w-full max-w-4xl flex-1 space-y-6 px-4 py-8 pb-24 sm:px-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <Link
            href="/student"
            className="inline-flex items-center gap-1.5 text-xs font-medium text-zinc-600 transition hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-100"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Back to Student Portal
          </Link>
          {statusBadge && (
            <StatusPill label={statusBadge.label} tone={statusBadge.tone} />
          )}
        </div>

        {/* Top Verdict Banner */}
        <section
          className={`rounded-2xl border p-6 shadow-sm ${
            outcome
              ? outcome.passed
                ? "border-emerald-300 bg-emerald-50/70 dark:border-emerald-900/60 dark:bg-emerald-950/30"
                : "border-red-300 bg-red-50/70 dark:border-red-900/60 dark:bg-red-950/30"
              : "border-sky-200 bg-sky-50/70 dark:border-sky-900/60 dark:bg-sky-950/30"
          }`}
        >
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="flex items-start gap-3">
              {outcome ? (
                outcome.passed ? (
                  <CheckCircle2 className="mt-0.5 h-7 w-7 shrink-0 text-emerald-600 dark:text-emerald-400" />
                ) : (
                  <XCircle className="mt-0.5 h-7 w-7 shrink-0 text-red-600 dark:text-red-400" />
                )
              ) : (
                <Sparkles className="mt-0.5 h-7 w-7 shrink-0 text-sky-600 dark:text-sky-400" />
              )}
              <div>
                <p className="text-[11px] font-semibold tracking-wider text-zinc-600 uppercase dark:text-zinc-400">
                  {outcome
                    ? "Official AI Mock Interview Result"
                    : "Practice AI Mock Interview Evaluation"}
                </p>
                <h1 className="mt-0.5 text-xl font-bold text-zinc-900 dark:text-zinc-50">
                  {outcome
                    ? outcome.passed
                      ? "Interview Cleared — Promoted to Recruiter Ready"
                      : "Mock Interview Cutoff Not Met"
                    : completedResult.targetRole}
                </h1>
                <p className="mt-1 text-xs text-zinc-700 dark:text-zinc-300">
                  Role:{" "}
                  <span className="font-semibold">
                    {completedResult.targetRole}
                  </span>{" "}
                  • Saved to{" "}
                  <code className="font-mono">mock_interview_sessions</code>
                </p>
              </div>
            </div>

            <div className="rounded-xl border border-zinc-200 bg-white px-4 py-3 text-right dark:border-zinc-800 dark:bg-zinc-950">
              <p className="text-[11px] font-medium text-zinc-500 dark:text-zinc-400">
                Overall Score
              </p>
              <p className="font-mono text-2xl font-bold text-zinc-900 dark:text-zinc-100">
                {completedResult.evaluation.overall_score}/100
              </p>
              {outcome && (
                <p className="font-mono text-[11px] text-zinc-500 dark:text-zinc-400">
                  Cutoff {outcome.cutoffPct}%
                </p>
              )}
            </div>
          </div>

          {/* 3-Metric Scorecards */}
          <div className="mt-5 grid gap-3 sm:grid-cols-3">
            <div className="rounded-xl border border-zinc-200/80 bg-white/90 p-3.5 dark:border-zinc-800 dark:bg-zinc-900/70">
              <p className="text-[11px] font-medium text-zinc-500 dark:text-zinc-400">
                Technical Depth
              </p>
              <p className="mt-1 font-mono text-xl font-bold text-zinc-900 dark:text-zinc-100">
                {completedResult.evaluation.technical_score}%
              </p>
            </div>
            <div className="rounded-xl border border-zinc-200/80 bg-white/90 p-3.5 dark:border-zinc-800 dark:bg-zinc-900/70">
              <p className="text-[11px] font-medium text-zinc-500 dark:text-zinc-400">
                Communication Clarity
              </p>
              <p className="mt-1 font-mono text-xl font-bold text-zinc-900 dark:text-zinc-100">
                {completedResult.evaluation.communication_score}%
              </p>
            </div>
            <div className="rounded-xl border border-zinc-200/80 bg-white/90 p-3.5 dark:border-zinc-800 dark:bg-zinc-900/70">
              <p className="text-[11px] font-medium text-zinc-500 dark:text-zinc-400">
                Overall Readiness
              </p>
              <p className="mt-1 font-mono text-xl font-bold text-sky-700 dark:text-sky-300">
                {completedResult.evaluation.overall_score}%
              </p>
            </div>
          </div>

          {outcome && statusBadge && (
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
                {outcome.updatedStatus === "Recruiter_Ready"
                  ? "PostgreSQL trigger verified all assessments and promoted this application to Recruiter_Ready for final hiring review."
                  : outcome.rejectionReason ??
                    "Application status updated automatically inside PostgreSQL."}
              </p>
            </div>
          )}
        </section>

        {/* Strengths, Gaps, Feedback */}
        <section className="grid gap-5 md:grid-cols-2">
          <div className="rounded-2xl border border-zinc-200 bg-white p-5 shadow-sm dark:border-zinc-800 dark:bg-zinc-900/60">
            <h2 className="flex items-center gap-2 text-xs font-semibold tracking-wider text-emerald-700 uppercase dark:text-emerald-300">
              <Award className="h-4 w-4" />
              Demonstrated Strengths
            </h2>
            <ul className="mt-3 space-y-2 text-xs text-zinc-700 dark:text-zinc-300">
              {completedResult.evaluation.strengths.map((item, idx) => (
                <li key={idx} className="flex items-start gap-2">
                  <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-600 dark:text-emerald-400" />
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          </div>

          <div className="rounded-2xl border border-zinc-200 bg-white p-5 shadow-sm dark:border-zinc-800 dark:bg-zinc-900/60">
            <h2 className="flex items-center gap-2 text-xs font-semibold tracking-wider text-amber-700 uppercase dark:text-amber-300">
              <AlertTriangle className="h-4 w-4" />
              Areas & Skill Gaps to Strengthen
            </h2>
            <ul className="mt-3 space-y-2 text-xs text-zinc-700 dark:text-zinc-300">
              {completedResult.evaluation.gaps.map((item, idx) => (
                <li key={idx} className="flex items-start gap-2">
                  <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-amber-500" />
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          </div>
        </section>

        <section className="space-y-3 rounded-2xl border border-zinc-200 bg-white p-5 shadow-sm dark:border-zinc-800 dark:bg-zinc-900/60">
          <h2 className="text-xs font-semibold tracking-wider text-zinc-500 uppercase dark:text-zinc-400">
            AI Interviewer Summary
          </h2>
          <p className="text-sm leading-relaxed text-zinc-800 dark:text-zinc-200">
            {completedResult.evaluation.ai_feedback}
          </p>

          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-zinc-200 pt-3 dark:border-zinc-800">
            <button
              type="button"
              onClick={() => setShowTranscriptReview((v) => !v)}
              className="inline-flex cursor-pointer items-center gap-1.5 text-xs font-semibold text-sky-700 hover:underline dark:text-sky-300"
            >
              <MessageSquare className="h-3.5 w-3.5" />
              {showTranscriptReview
                ? "Hide 5-Question Transcript"
                : "Inspect 5-Question Transcript"}
            </button>

            <div className="flex items-center gap-2">
              {!isOfficial && (
                <button
                  type="button"
                  onClick={resetPractice}
                  className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-sky-600 px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-sky-700"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  Start New Practice Session
                </button>
              )}
              <Link
                href="/student"
                className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-300 px-3.5 py-2 text-xs font-semibold text-zinc-800 transition hover:bg-zinc-50 dark:border-zinc-700 dark:text-zinc-200 dark:hover:bg-zinc-800"
              >
                Return to My Applications
              </Link>
            </div>
          </div>

          {showTranscriptReview && completedResult.transcript.length > 0 && (
            <div className="mt-3 space-y-2.5 border-t border-zinc-200 pt-4 dark:border-zinc-800">
              {completedResult.transcript.map((msg, idx) => (
                <div
                  key={idx}
                  className={`rounded-xl border p-3 text-xs ${
                    msg.role === "interviewer"
                      ? "border-sky-200 bg-sky-50/50 dark:border-sky-900/50 dark:bg-sky-950/20"
                      : "border-zinc-200 bg-zinc-50 dark:border-zinc-800 dark:bg-zinc-950/50"
                  }`}
                >
                  <p className="font-mono text-[10px] font-semibold text-zinc-500 uppercase">
                    {msg.role === "interviewer"
                      ? `AI Interviewer${msg.questionNumber ? ` • Q${msg.questionNumber}` : ""}`
                      : `Candidate Answer${msg.questionNumber ? ` • Q${msg.questionNumber}` : ""}`}
                  </p>
                  <p className="mt-1 whitespace-pre-wrap text-zinc-800 dark:text-zinc-200">
                    {msg.content}
                  </p>
                </div>
              ))}
            </div>
          )}
        </section>
      </main>
    );
  }

  // Official ineligible gate
  if (isOfficial && application && !context.canStartInterview) {
    const statusBadge = getApplicationStatusBadge(application.status);
    return (
      <main className="mx-auto w-full max-w-3xl flex-1 space-y-4 px-4 py-10 sm:px-6">
        <div className="rounded-2xl border border-amber-300 bg-amber-50 p-6 text-sm text-amber-900 dark:border-amber-900/60 dark:bg-amber-950/40 dark:text-amber-200">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h1 className="text-base font-semibold">
              AI Interview Round Unavailable
            </h1>
            <StatusPill label={statusBadge.label} tone={statusBadge.tone} />
          </div>
          <p className="mt-2 text-xs opacity-90">
            This application ({application.internship_title}) is currently &apos;
            {application.status}&apos;. Complete earlier required rounds until
            PostgreSQL advances your status to <code className="font-mono">Mock_Interview</code>.
          </p>
          <div className="mt-4 flex flex-wrap gap-2">
            <Link
              href="/student"
              className="inline-flex items-center gap-1.5 rounded-lg bg-zinc-900 px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-zinc-800 dark:bg-zinc-100 dark:text-zinc-900"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Return to Student Portal
            </Link>
            <Link
              href="/student/practice"
              className="inline-flex items-center gap-1.5 rounded-lg border border-amber-400 bg-white px-3.5 py-2 text-xs font-semibold text-amber-900 transition hover:bg-amber-100 dark:border-amber-800 dark:bg-zinc-900 dark:text-amber-200"
            >
              Open Practice Mode Instead
            </Link>
          </div>
        </div>
      </main>
    );
  }

  return (
    <main className="mx-auto w-full max-w-5xl flex-1 space-y-6 px-4 py-8 pb-24 sm:px-6">
      {/* Header */}
      <header className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-zinc-200 bg-white p-5 shadow-sm dark:border-zinc-800 dark:bg-zinc-900/70">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <Link
              href="/student"
              className="inline-flex items-center gap-1 text-xs font-medium text-zinc-500 transition hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-100"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Back to Student Portal
            </Link>
            <span className="rounded-full bg-sky-500/15 px-2.5 py-0.5 text-[11px] font-semibold text-sky-700 dark:text-sky-300">
              {isOfficial ? "Official Assessment Round" : "Standalone Practice Mode"}
            </span>
          </div>
          <h1 className="mt-1.5 flex items-center gap-2 text-lg font-bold text-zinc-900 dark:text-zinc-50">
            <Bot className="h-5 w-5 text-sky-600 dark:text-sky-400" />
            <span>AI Mock Interview — Gemini 3.5 Flash Lite</span>
          </h1>
          <p className="mt-0.5 text-xs text-zinc-500 dark:text-zinc-400">
            5 structured technical & behavioral questions grounded in your{" "}
            <code className="font-mono">student_skills</code>
            {isOfficial && application
              ? ` • Passing threshold: ${application.min_mock_score}%`
              : " • Saved to mock_interview_sessions without affecting applications"}
          </p>
        </div>

        {hasStarted && (
          <div className="rounded-xl border border-sky-300 bg-sky-50 px-4 py-2 text-right dark:border-sky-800 dark:bg-sky-950/50">
            <p className="text-[10px] font-semibold tracking-wider text-sky-700 uppercase dark:text-sky-300">
              Progress
            </p>
            <p className="font-mono text-sm font-bold text-sky-950 dark:text-sky-100">
              Question {questionNumber} / {INTERVIEW_TOTAL_QUESTIONS}
            </p>
          </div>
        )}
      </header>

      {errorMessage && (
        <div className="flex items-center gap-2 rounded-xl border border-red-300 bg-red-50 px-4 py-3 text-xs font-medium text-red-700 dark:border-red-900/60 dark:bg-red-950/40 dark:text-red-300">
          <AlertTriangle className="h-4 w-4 shrink-0" />
          <span>{errorMessage}</span>
        </div>
      )}

      {/* Pre-Start Setup Card */}
      {!hasStarted ? (
        <div className="grid gap-6 lg:grid-cols-12">
          <section className="space-y-5 rounded-2xl border border-zinc-200 bg-white p-6 shadow-sm lg:col-span-7 dark:border-zinc-800 dark:bg-zinc-900/60">
            {!isOfficial ? (
              <div className="space-y-4">
                <div>
                  <label className="block text-xs font-semibold text-zinc-700 dark:text-zinc-300">
                    Choose Target Role (Live Internships or Custom Role)
                  </label>
                  <select
                    value={selectedInternshipId}
                    onChange={(e) => setSelectedInternshipId(e.target.value)}
                    className="mt-1.5 w-full rounded-xl border border-zinc-300 bg-white px-3.5 py-2.5 text-sm text-zinc-900 focus:border-sky-500 focus:outline-none dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100"
                  >
                    {practiceOptions.map((opt) => (
                      <option
                        key={opt.internship_id ?? opt.title}
                        value={opt.internship_id ?? "custom"}
                      >
                        {opt.title} — {opt.company_name}
                      </option>
                    ))}
                    <option value="custom">Custom / Other Target Role</option>
                  </select>
                </div>

                {selectedInternshipId === "custom" && (
                  <div className="space-y-2">
                    <label className="block text-xs font-semibold text-zinc-700 dark:text-zinc-300">
                      Custom Role Title
                    </label>
                    <input
                      type="text"
                      value={customRoleTitle}
                      onChange={(e) => setCustomRoleTitle(e.target.value)}
                      placeholder="e.g., Backend & Database Intern"
                      className="w-full rounded-xl border border-zinc-300 bg-white px-3.5 py-2 text-sm text-zinc-900 focus:border-sky-500 focus:outline-none dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100"
                    />
                    <div className="flex flex-wrap gap-1.5 pt-1">
                      {PRACTICE_CUSTOM_ROLES.map((preset) => (
                        <button
                          key={preset.title}
                          type="button"
                          onClick={() => setCustomRoleTitle(preset.title)}
                          className="cursor-pointer rounded-md border border-zinc-200 bg-zinc-50 px-2.5 py-1 text-[11px] font-medium text-zinc-700 transition hover:bg-zinc-100 dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-300"
                        >
                          {preset.title}
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            ) : (
              <div className="space-y-2">
                <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-sky-700 dark:text-sky-300">
                  <Briefcase className="h-4 w-4" />
                  Official Interview Target
                </span>
                <h2 className="text-lg font-bold text-zinc-900 dark:text-zinc-100">
                  {activeTargetRole}
                </h2>
                <p className="text-xs text-zinc-600 dark:text-zinc-400">
                  Passing score ({application?.min_mock_score}%+) automatically
                  promotes this application to <code className="font-mono">Recruiter_Ready</code> via{" "}
                  <code className="font-mono">trg_advance_assessment_pipeline</code>.
                </p>
              </div>
            )}

            <div className="space-y-3 rounded-xl border border-zinc-200 bg-zinc-50 p-4 dark:border-zinc-800 dark:bg-zinc-950/60">
              <div>
                <p className="text-[11px] font-semibold tracking-wider text-zinc-500 uppercase dark:text-zinc-400">
                  Your Verified & Profile Skills (Prompt Seeded)
                </p>
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {context.studentSkills.length === 0 ? (
                    <span className="text-xs text-zinc-500">
                      No skills added yet on /student.
                    </span>
                  ) : (
                    context.studentSkills.map((sk) => (
                      <span
                        key={sk.skill_id}
                        className={`inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-[11px] font-medium ${
                          sk.is_verified
                            ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300"
                            : "border-zinc-300 bg-white text-zinc-700 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-300"
                        }`}
                      >
                        {sk.skill_name} (L{sk.proficiency})
                        {sk.is_verified && " • Verified"}
                      </span>
                    ))
                  )}
                </div>
              </div>

              {activeRoleSkills.length > 0 && (
                <div className="border-t border-zinc-200 pt-3 dark:border-zinc-800">
                  <p className="text-[11px] font-semibold tracking-wider text-zinc-500 uppercase dark:text-zinc-400">
                    Target Role Required Skills
                  </p>
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    {activeRoleSkills.map((rs) => (
                      <span
                        key={rs.skill_name}
                        className={`rounded-md border px-2 py-0.5 text-[11px] font-medium ${
                          rs.is_mandatory
                            ? "border-amber-500/30 bg-amber-500/10 text-amber-800 dark:text-amber-300"
                            : "border-zinc-200 bg-white text-zinc-600 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-400"
                        }`}
                      >
                        {rs.skill_name} (w:{rs.weight}
                        {rs.is_mandatory ? " • Mandatory" : ""})
                      </span>
                    ))}
                  </div>
                </div>
              )}
            </div>

            <button
              type="button"
              disabled={isLoadingTurn}
              onClick={() => void handleStartInterview()}
              className="flex w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-sky-600 px-5 py-3 text-sm font-semibold text-white transition hover:bg-sky-700 disabled:opacity-50"
            >
              {isLoadingTurn ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Play className="h-4 w-4" />
              )}
              <span>Begin 5-Question AI Interview</span>
            </button>
          </section>

          {/* Right Info / Practice History */}
          <aside className="space-y-4 rounded-2xl border border-zinc-200 bg-white p-5 shadow-sm lg:col-span-5 dark:border-zinc-800 dark:bg-zinc-900/60">
            <h2 className="text-xs font-semibold tracking-wider text-zinc-500 uppercase dark:text-zinc-400">
              How It Works
            </h2>
            <ol className="list-decimal space-y-2 pl-4 text-xs text-zinc-600 dark:text-zinc-400">
              <li>
                Gemini receives your verified & self-reported skills plus the
                target role requirements.
              </li>
              <li>
                Answer <strong>5 tailored questions</strong> via keyboard or the{" "}
                <strong>Web Speech API microphone</strong>.
              </li>
              <li>
                After Question 5, Gemini returns a strict JSON rubric scoring
                technical depth, communication, strengths, and gaps.
              </li>
              <li>
                Saved to <code className="font-mono">mock_interview_sessions</code>
                {isOfficial
                  ? " and graded into assessment_attempts."
                  : " for practice review."}
              </li>
            </ol>

            {!isOfficial && context.recentSessions.length > 0 && (
              <div className="space-y-2.5 border-t border-zinc-200 pt-4 dark:border-zinc-800">
                <h3 className="flex items-center gap-1.5 text-xs font-semibold text-zinc-700 dark:text-zinc-300">
                  <History className="h-3.5 w-3.5 text-sky-600" />
                  Recent Practice Sessions
                </h3>
                <div className="space-y-2">
                  {context.recentSessions.map((item) => (
                    <div
                      key={item.session_id}
                      className="rounded-xl border border-zinc-200 p-3 text-xs dark:border-zinc-800"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-semibold text-zinc-900 dark:text-zinc-100">
                          {item.target_role}
                        </span>
                        <span className="rounded-md bg-sky-500/15 px-2 py-0.5 font-mono font-semibold text-sky-700 dark:text-sky-300">
                          {item.overall_score ?? 0}%
                        </span>
                      </div>
                      {item.ai_feedback && (
                        <p className="mt-1 line-clamp-2 text-[11px] text-zinc-500 dark:text-zinc-400">
                          {item.ai_feedback}
                        </p>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            )}
          </aside>
        </div>
      ) : (
        /* Active 5-Question Interview Interface */
        <section className="overflow-hidden rounded-2xl border border-zinc-200 bg-white shadow-sm dark:border-zinc-800 dark:bg-zinc-900/60">
          {/* Progress Bar */}
          <div className="border-b border-zinc-200 bg-zinc-50 px-5 py-3 dark:border-zinc-800 dark:bg-zinc-950/60">
            <div className="flex items-center justify-between text-xs font-medium text-zinc-600 dark:text-zinc-400">
              <span>Role: {activeTargetRole}</span>
              <span className="font-mono">
                {questionNumber} / {INTERVIEW_TOTAL_QUESTIONS}
              </span>
            </div>
            <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-zinc-200 dark:bg-zinc-800">
              <div
                className="h-full rounded-full bg-sky-600 transition-all duration-300"
                style={{
                  width: `${(questionNumber / INTERVIEW_TOTAL_QUESTIONS) * 100}%`,
                }}
              />
            </div>
          </div>

          {/* Chat Transcript */}
          <div className="max-h-[440px] space-y-4 overflow-y-auto p-5">
            {transcript.map((msg, idx) => {
              const isBot = msg.role === "interviewer";
              return (
                <div
                  key={idx}
                  className={`flex gap-3 ${isBot ? "justify-start" : "justify-end"}`}
                >
                  {isBot && (
                    <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-sky-600 text-white">
                      <Bot className="h-4 w-4" />
                    </div>
                  )}
                  <div
                    className={`max-w-[82%] rounded-2xl px-4 py-3 text-sm leading-relaxed ${
                      isBot
                        ? "border border-zinc-200 bg-zinc-50 text-zinc-900 dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-100"
                        : "bg-sky-600 text-white"
                    }`}
                  >
                    <p
                      className={`mb-1 font-mono text-[10px] font-semibold uppercase ${
                        isBot ? "text-sky-700 dark:text-sky-400" : "text-sky-100"
                      }`}
                    >
                      {isBot
                        ? `Interviewer • Question ${msg.questionNumber ?? ""}`
                        : `You • Answer ${msg.questionNumber ?? ""}`}
                    </p>
                    <p className="whitespace-pre-wrap">{msg.content}</p>
                  </div>
                  {!isBot && (
                    <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-zinc-200 text-zinc-700 dark:bg-zinc-800 dark:text-zinc-200">
                      <User className="h-4 w-4" />
                    </div>
                  )}
                </div>
              );
            })}

            {isLoadingTurn && (
              <div className="flex items-center gap-3">
                <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-sky-600 text-white">
                  <Bot className="h-4 w-4" />
                </div>
                <div className="inline-flex items-center gap-2 rounded-2xl border border-zinc-200 bg-zinc-50 px-4 py-2.5 text-xs text-zinc-600 dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-400">
                  <Loader2 className="h-3.5 w-3.5 animate-spin text-sky-600" />
                  <span>
                    {questionNumber >= INTERVIEW_TOTAL_QUESTIONS
                      ? "Generating Gemini structured evaluation rubric & saving session..."
                      : "Gemini interviewer is formulating the next question..."}
                  </span>
                </div>
              </div>
            )}

            <div ref={chatEndRef} />
          </div>

          {/* Answer Composer */}
          <div className="border-t border-zinc-200 bg-zinc-50 p-4 dark:border-zinc-800 dark:bg-zinc-950/60">
            <textarea
              rows={3}
              disabled={isLoadingTurn}
              value={draftAnswer}
              onChange={(e) => setDraftAnswer(e.target.value)}
              onKeyDown={(e) => {
                if ((e.metaKey || e.ctrlKey) && e.key === "Enter") {
                  e.preventDefault();
                  void handleSubmitAnswer();
                }
              }}
              placeholder={
                isListening
                  ? "Listening via Web Speech API... speak clearly or edit text here."
                  : "Type your answer here (Cmd/Ctrl + Enter to submit)..."
              }
              className="w-full rounded-xl border border-zinc-300 bg-white px-3.5 py-2.5 text-sm text-zinc-900 placeholder:text-zinc-400 focus:border-sky-500 focus:outline-none disabled:opacity-50 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100"
            />

            <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                {speechSupported ? (
                  <button
                    type="button"
                    disabled={isLoadingTurn}
                    onClick={toggleVoiceInput}
                    className={`inline-flex cursor-pointer items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold transition ${
                      isListening
                        ? "border-red-400 bg-red-50 text-red-700 dark:border-red-800 dark:bg-red-950/50 dark:text-red-300"
                        : "border-zinc-300 bg-white text-zinc-700 hover:bg-zinc-100 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-300"
                    }`}
                  >
                    {isListening ? (
                      <>
                        <MicOff className="h-3.5 w-3.5 animate-pulse" />
                        <span>Stop Mic</span>
                      </>
                    ) : (
                      <>
                        <Mic className="h-3.5 w-3.5 text-sky-600" />
                        <span>Voice Input</span>
                      </>
                    )}
                  </button>
                ) : (
                  <span className="text-[11px] text-zinc-500 dark:text-zinc-400">
                    Typed response mode (Web Speech API unavailable in this browser)
                  </span>
                )}
              </div>

              <button
                type="button"
                disabled={isLoadingTurn || draftAnswer.trim().length === 0}
                onClick={() => void handleSubmitAnswer()}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-emerald-600 px-4 py-2 text-xs font-semibold text-white transition hover:bg-emerald-700 disabled:cursor-not-allowed disabled:opacity-50"
              >
                {isLoadingTurn ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Send className="h-3.5 w-3.5" />
                )}
                <span>
                  {questionNumber >= INTERVIEW_TOTAL_QUESTIONS
                    ? "Submit Final Answer (5/5)"
                    : `Submit Answer (${questionNumber}/${INTERVIEW_TOTAL_QUESTIONS})`}
                </span>
              </button>
            </div>
          </div>
        </section>
      )}
    </main>
  );
}
