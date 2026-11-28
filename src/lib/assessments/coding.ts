import { getActiveSession } from "@/lib/auth/session";
import { createTraceEvent } from "@/lib/inspector/trace";
import { createAdminClient } from "@/lib/supabase/admin";
import {
  CodingLanguageSchema,
  CodingStarterSchema,
  CodingTestBundleSchema,
  type CodingSubmitResult,
  type SanitizedCodingProblem,
  type TestCaseExecutionResult,
} from "@/lib/validations/coding";
import { PostgresUuidSchema } from "@/lib/validations/quant";
import type { SkillGateSession } from "@/types/auth";
import type { ApplicationStatus, Json } from "@/types/database";
import type { DbTraceEvent } from "@/types/inspector";

export interface CodingAssessmentContext {
  session: SkillGateSession | null;
  error: string | null;
  application: {
    application_id: string;
    student_id: string;
    internship_id: string;
    status: ApplicationStatus;
    match_score: number;
    match_tier: string;
    rejection_reason: string | null;
    internship_title: string;
    company_name: string;
    location: string;
    mode: string;
    require_quant: boolean;
    require_coding: boolean;
    min_coding_pct: number;
    require_mock: boolean;
  } | null;
  canStartCoding: boolean;
  problem: SanitizedCodingProblem | null;
  existingResult: CodingSubmitResult | null;
  initialTrace: DbTraceEvent[];
}

export function selectProblemForApplication<T>(
  rows: T[],
  applicationId: string
): T | null {
  if (rows.length === 0) return null;
  let hash = 0;
  for (let i = 0; i < applicationId.length; i++) {
    hash = (hash * 31 + applicationId.charCodeAt(i)) >>> 0;
  }
  return rows[hash % rows.length] ?? rows[0];
}

function parseSavedCodingPayload(
  payload: Json,
  attempt: {
    attempt_id: string;
    score_pct: number;
    passed: boolean;
    completed_at: string;
  },
  application: {
    min_coding_pct: number;
    status: ApplicationStatus;
    rejection_reason: string | null;
  }
): CodingSubmitResult {
  const obj =
    payload && typeof payload === "object" && !Array.isArray(payload)
      ? (payload as Record<string, unknown>)
      : {};

  const parsedLang = CodingLanguageSchema.safeParse(obj.language);
  const rawResults = Array.isArray(obj.results) ? obj.results : [];
  const results: TestCaseExecutionResult[] = [];

  for (const item of rawResults) {
    if (!item || typeof item !== "object" || Array.isArray(item)) continue;
    const rec = item as Record<string, unknown>;
    if (
      typeof rec.index === "number" &&
      (rec.visibility === "sample" || rec.visibility === "hidden")
    ) {
      results.push({
        index: rec.index,
        visibility: rec.visibility,
        passed: Boolean(rec.passed),
        stdin:
          rec.visibility === "sample" && typeof rec.stdin === "string"
            ? rec.stdin
            : undefined,
        expected:
          rec.visibility === "sample" && typeof rec.expected === "string"
            ? rec.expected
            : undefined,
        actual:
          rec.visibility === "sample" && typeof rec.actual === "string"
            ? rec.actual
            : undefined,
        stderr: typeof rec.stderr === "string" ? rec.stderr : "",
        compileError:
          typeof rec.compileError === "string" ? rec.compileError : undefined,
        exitCode: typeof rec.exitCode === "number" ? rec.exitCode : null,
        runtimeMs: typeof rec.runtimeMs === "number" ? rec.runtimeMs : null,
      });
    }
  }

  return {
    mode: "submit",
    attemptId: attempt.attempt_id,
    questionId: typeof obj.question_id === "number" ? obj.question_id : 0,
    language: parsedLang.success ? parsedLang.data : "python",
    scorePct: Number(attempt.score_pct),
    passed: attempt.passed,
    cutoffPct: application.min_coding_pct,
    passedCount: typeof obj.passed_count === "number" ? obj.passed_count : 0,
    totalCount:
      typeof obj.total_count === "number" ? obj.total_count : results.length,
    samplePassedCount:
      typeof obj.sample_passed_count === "number"
        ? obj.sample_passed_count
        : 0,
    sampleTotalCount:
      typeof obj.sample_total_count === "number" ? obj.sample_total_count : 0,
    hiddenPassedCount:
      typeof obj.hidden_passed_count === "number"
        ? obj.hidden_passed_count
        : 0,
    hiddenTotalCount:
      typeof obj.hidden_total_count === "number" ? obj.hidden_total_count : 0,
    updatedStatus: application.status,
    rejectionReason: application.rejection_reason,
    completedAt: attempt.completed_at,
    results,
  };
}

export async function loadCodingAssessmentData(
  applicationId: string
): Promise<CodingAssessmentContext> {
  const session = await getActiveSession();
  const initialTrace: DbTraceEvent[] = [];

  if (!session || session.role !== "student") {
    return {
      session,
      error: "Student session required to access the Coding Round.",
      application: null,
      canStartCoding: false,
      problem: null,
      existingResult: null,
      initialTrace,
    };
  }

  const parsedId = PostgresUuidSchema.safeParse(applicationId);
  if (!parsedId.success) {
    return {
      session,
      error: "Invalid application ID format.",
      application: null,
      canStartCoding: false,
      problem: null,
      existingResult: null,
      initialTrace,
    };
  }

  const admin = createAdminClient();
  const { data: appRow, error: appErr } = await admin
    .from("applications")
    .select(
      "application_id, student_id, internship_id, status, match_score, match_tier, rejection_reason, internships(title, mode, require_quant, require_coding, min_coding_pct, require_mock, companies(company_name, location)), assessment_attempts(attempt_id, round_type, score_pct, passed, submission_payload, completed_at)"
    )
    .eq("application_id", parsedId.data)
    .maybeSingle();

  if (appErr || !appRow) {
    return {
      session,
      error: appErr?.message ?? "Application record was not found.",
      application: null,
      canStartCoding: false,
      problem: null,
      existingResult: null,
      initialTrace,
    };
  }

  if (appRow.student_id !== session.userId) {
    return {
      session,
      error: "You are not authorized to access another student's coding round.",
      application: null,
      canStartCoding: false,
      problem: null,
      existingResult: null,
      initialTrace,
    };
  }

  const internship = Array.isArray(appRow.internships)
    ? appRow.internships[0]
    : appRow.internships;
  const company = internship?.companies
    ? Array.isArray(internship.companies)
      ? internship.companies[0]
      : internship.companies
    : null;

  const application = {
    application_id: appRow.application_id,
    student_id: appRow.student_id,
    internship_id: appRow.internship_id,
    status: appRow.status,
    match_score: appRow.match_score,
    match_tier: appRow.match_tier,
    rejection_reason: appRow.rejection_reason,
    internship_title: internship?.title ?? "Internship",
    company_name: company?.company_name ?? "Company",
    location: company?.location ?? "Campus / Remote",
    mode: internship?.mode ?? "Hybrid",
    require_quant: internship?.require_quant ?? true,
    require_coding: internship?.require_coding ?? true,
    min_coding_pct: Number(internship?.min_coding_pct ?? 60),
    require_mock: internship?.require_mock ?? false,
  };

  initialTrace.push(
    createTraceEvent(
      "TABLE",
      "applications",
      "SELECT",
      `Loaded application ${appRow.application_id.slice(0, 8)} (${appRow.status})`,
      `min_coding_pct=${application.min_coding_pct}%`
    )
  );

  const attempts = Array.isArray(appRow.assessment_attempts)
    ? appRow.assessment_attempts
    : [];
  const codingAttempt = attempts.find((a) => a.round_type === "Coding") ?? null;

  if (codingAttempt) {
    initialTrace.push(
      createTraceEvent(
        "TABLE",
        "assessment_attempts",
        "SELECT",
        `Loaded completed Coding attempt (${codingAttempt.score_pct}%)`
      )
    );

    return {
      session,
      error: null,
      application,
      canStartCoding: false,
      problem: null,
      existingResult: parseSavedCodingPayload(
        codingAttempt.submission_payload,
        codingAttempt,
        application
      ),
      initialTrace,
    };
  }

  const canStartCoding =
    application.status === "Coding_Round" ||
    (application.status === "Shortlisted" &&
      !application.require_quant &&
      application.require_coding);

  if (!canStartCoding) {
    return {
      session,
      error: null,
      application,
      canStartCoding: false,
      problem: null,
      existingResult: null,
      initialTrace,
    };
  }

  const { data: codingRows, error: qErr } = await admin
    .from("question_bank")
    .select(
      "question_id, topic, difficulty, prompt, options_or_starter, answer_or_testcases"
    )
    .eq("round_type", "Coding")
    .order("question_id", { ascending: true });

  if (qErr) {
    return {
      session,
      error: `Failed to load Coding challenge: ${qErr.message}`,
      application,
      canStartCoding: false,
      problem: null,
      existingResult: null,
      initialTrace,
    };
  }

  const chosen = selectProblemForApplication(
    codingRows ?? [],
    application.application_id
  );

  if (!chosen) {
    return {
      session,
      error: null,
      application,
      canStartCoding: true,
      problem: null,
      existingResult: null,
      initialTrace,
    };
  }

  const parsedStarter = CodingStarterSchema.safeParse(chosen.options_or_starter);
  const parsedBundle = CodingTestBundleSchema.safeParse(
    chosen.answer_or_testcases
  );

  if (!parsedStarter.success || !parsedBundle.success) {
    return {
      session,
      error: "Selected coding problem has an invalid question_bank format.",
      application,
      canStartCoding: false,
      problem: null,
      existingResult: null,
      initialTrace,
    };
  }

  // Strip hidden test case stdin/expected completely before sending to browser!
  const problem: SanitizedCodingProblem = {
    question_id: chosen.question_id,
    topic: chosen.topic,
    difficulty: chosen.difficulty,
    prompt: chosen.prompt,
    starterCode: parsedStarter.data,
    sampleCases: parsedBundle.data.sample.map((tc, idx) => ({
      index: idx + 1,
      stdin: tc.stdin,
      expected: tc.expected,
    })),
    hiddenCount: parsedBundle.data.hidden.length,
  };

  initialTrace.push(
    createTraceEvent(
      "TABLE",
      "question_bank",
      "SELECT",
      `Loaded Coding problem #${problem.question_id} (${problem.sampleCases.length} sample + ${problem.hiddenCount} hidden cases kept server-side)`
    )
  );

  return {
    session,
    error: null,
    application,
    canStartCoding: true,
    problem,
    existingResult: null,
    initialTrace,
  };
}
