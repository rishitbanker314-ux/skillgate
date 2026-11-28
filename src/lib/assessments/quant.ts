import { getActiveSession } from "@/lib/auth/session";
import { createTraceEvent } from "@/lib/inspector/trace";
import { createAdminClient } from "@/lib/supabase/admin";
import {
  PostgresUuidSchema,
  QUANT_QUESTION_LIMIT,
  QuantOptionsSchema,
  type QuantQuestionFeedback,
  type QuantResultSummary,
  type SanitizedQuantQuestion,
} from "@/lib/validations/quant";
import type { SkillGateSession } from "@/types/auth";
import type { ApplicationStatus, Json } from "@/types/database";
import type { DbTraceEvent } from "@/types/inspector";

export interface QuantAssessmentContext {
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
    min_quant_pct: number;
    require_coding: boolean;
    require_mock: boolean;
  } | null;
  canStartQuant: boolean;
  questions: SanitizedQuantQuestion[];
  existingResult: QuantResultSummary | null;
  initialTrace: DbTraceEvent[];
}

function parseSavedFeedback(payload: Json): {
  correctCount: number;
  totalQuestions: number;
  timedOut: boolean;
  feedback: QuantQuestionFeedback[];
} {
  if (!payload || typeof payload !== "object" || Array.isArray(payload)) {
    return { correctCount: 0, totalQuestions: 0, timedOut: false, feedback: [] };
  }
  const obj = payload as Record<string, unknown>;
  const rawBreakdown = Array.isArray(obj.breakdown) ? obj.breakdown : [];
  const feedback: QuantQuestionFeedback[] = [];

  for (const item of rawBreakdown) {
    if (!item || typeof item !== "object" || Array.isArray(item)) continue;
    const rec = item as Record<string, unknown>;
    if (
      typeof rec.question_id === "number" &&
      typeof rec.prompt === "string" &&
      Array.isArray(rec.options) &&
      typeof rec.correct_index === "number"
    ) {
      feedback.push({
        question_id: rec.question_id,
        topic: typeof rec.topic === "string" ? rec.topic : "Quant",
        difficulty: typeof rec.difficulty === "string" ? rec.difficulty : "Medium",
        prompt: rec.prompt,
        options: rec.options.filter((o): o is string => typeof o === "string"),
        selected_index:
          typeof rec.selected_index === "number" ? rec.selected_index : null,
        correct_index: rec.correct_index,
        is_correct: Boolean(rec.is_correct),
        explanation: typeof rec.explanation === "string" ? rec.explanation : "",
      });
    }
  }

  return {
    correctCount:
      typeof obj.correct_count === "number" ? obj.correct_count : 0,
    totalQuestions:
      typeof obj.total_questions === "number"
        ? obj.total_questions
        : feedback.length,
    timedOut: Boolean(obj.timed_out),
    feedback,
  };
}

export async function loadQuantAssessmentData(
  applicationId: string
): Promise<QuantAssessmentContext> {
  const session = await getActiveSession();
  const initialTrace: DbTraceEvent[] = [];

  if (!session || session.role !== "student") {
    return {
      session,
      error: "Student session required to access this assessment.",
      application: null,
      canStartQuant: false,
      questions: [],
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
      canStartQuant: false,
      questions: [],
      existingResult: null,
      initialTrace,
    };
  }

  const admin = createAdminClient();
  const { data: appRow, error: appErr } = await admin
    .from("applications")
    .select(
      "application_id, student_id, internship_id, status, match_score, match_tier, rejection_reason, internships(title, mode, require_quant, min_quant_pct, require_coding, require_mock, companies(company_name, location)), assessment_attempts(attempt_id, round_type, score_pct, passed, submission_payload, completed_at)"
    )
    .eq("application_id", parsedId.data)
    .maybeSingle();

  if (appErr || !appRow) {
    return {
      session,
      error: appErr?.message ?? "Application record was not found.",
      application: null,
      canStartQuant: false,
      questions: [],
      existingResult: null,
      initialTrace,
    };
  }

  if (appRow.student_id !== session.userId) {
    return {
      session,
      error: "You are not authorized to access another student's assessment.",
      application: null,
      canStartQuant: false,
      questions: [],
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
    min_quant_pct: internship?.min_quant_pct ?? 60,
    require_coding: internship?.require_coding ?? false,
    require_mock: internship?.require_mock ?? false,
  };

  initialTrace.push(
    createTraceEvent(
      "TABLE",
      "applications",
      "SELECT",
      `Loaded application ${appRow.application_id.slice(0, 8)} (${appRow.status})`,
      `min_quant_pct=${application.min_quant_pct}%`
    )
  );

  const attempts = Array.isArray(appRow.assessment_attempts)
    ? appRow.assessment_attempts
    : [];
  const quantAttempt = attempts.find((a) => a.round_type === "Quant") ?? null;

  if (quantAttempt) {
    const parsed = parseSavedFeedback(quantAttempt.submission_payload);
    initialTrace.push(
      createTraceEvent(
        "TABLE",
        "assessment_attempts",
        "SELECT",
        `Loaded completed Quant attempt (${quantAttempt.score_pct}%)`
      )
    );

    return {
      session,
      error: null,
      application,
      canStartQuant: false,
      questions: [],
      existingResult: {
        attemptId: quantAttempt.attempt_id,
        scorePct: Number(quantAttempt.score_pct),
        passed: quantAttempt.passed,
        cutoffPct: application.min_quant_pct,
        correctCount: parsed.correctCount,
        totalQuestions: parsed.totalQuestions,
        updatedStatus: application.status,
        rejectionReason: application.rejection_reason,
        completedAt: quantAttempt.completed_at,
        timedOut: parsed.timedOut,
        feedback: parsed.feedback,
      },
      initialTrace,
    };
  }

  const canStartQuant =
    application.status === "Quant_Round" ||
    (application.status === "Shortlisted" && application.require_quant);

  if (!canStartQuant) {
    return {
      session,
      error: null,
      application,
      canStartQuant: false,
      questions: [],
      existingResult: null,
      initialTrace,
    };
  }

  // Explicitly omit answer_or_testcases so correct answers never leave the server.
  const { data: questionRows, error: qErr } = await admin
    .from("question_bank")
    .select("question_id, topic, difficulty, prompt, options_or_starter")
    .eq("round_type", "Quant")
    .order("question_id", { ascending: true })
    .limit(QUANT_QUESTION_LIMIT);

  if (qErr) {
    return {
      session,
      error: `Failed to load Quant questions: ${qErr.message}`,
      application,
      canStartQuant: false,
      questions: [],
      existingResult: null,
      initialTrace,
    };
  }

  const questions: SanitizedQuantQuestion[] = [];
  for (const row of questionRows ?? []) {
    const parsedOptions = QuantOptionsSchema.safeParse(row.options_or_starter);
    if (!parsedOptions.success) continue;

    questions.push({
      question_id: row.question_id,
      topic: row.topic,
      difficulty: row.difficulty,
      prompt: row.prompt,
      options: parsedOptions.data,
    });
  }

  initialTrace.push(
    createTraceEvent(
      "TABLE",
      "question_bank",
      "SELECT",
      `Fetched ${questions.length} Quant MCQ questions (answers stripped server-side)`
    )
  );

  return {
    session,
    error: null,
    application,
    canStartQuant,
    questions,
    existingResult: null,
    initialTrace,
  };
}
