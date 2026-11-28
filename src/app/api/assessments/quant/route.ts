import { revalidatePath } from "next/cache";
import { NextResponse } from "next/server";
import { getActiveSession } from "@/lib/auth/session";
import { createTraceEvent } from "@/lib/inspector/trace";
import { createAdminClient } from "@/lib/supabase/admin";
import {
  QUANT_QUESTION_LIMIT,
  QuantAnswerSchema,
  QuantOptionsSchema,
  QuantSubmissionSchema,
  type QuantQuestionFeedback,
  type QuantResultSummary,
} from "@/lib/validations/quant";
import type { Json } from "@/types/database";
import type { DbTraceEvent } from "@/types/inspector";

export async function POST(request: Request) {
  const dbTrace: DbTraceEvent[] = [];

  try {
    const session = await getActiveSession();
    if (!session || session.role !== "student") {
      dbTrace.push(
        createTraceEvent(
          "AUTH",
          "skillgate_session",
          "DENY",
          "Student session required for POST /api/assessments/quant"
        )
      );
      return NextResponse.json(
        {
          ok: false,
          error: "Student session required to submit the Quant assessment.",
          dbTrace,
        },
        { status: 401 }
      );
    }

    let rawBody: unknown;
    try {
      rawBody = await request.json();
    } catch {
      return NextResponse.json(
        { ok: false, error: "Invalid JSON request body.", dbTrace },
        { status: 400 }
      );
    }

    const parsedBody = QuantSubmissionSchema.safeParse(rawBody);
    if (!parsedBody.success) {
      return NextResponse.json(
        {
          ok: false,
          error: "Validation failed for Quant submission payload.",
          issues: parsedBody.error.flatten().fieldErrors,
          dbTrace,
        },
        { status: 400 }
      );
    }

    const { applicationId, answers, timedOut, elapsedSeconds } = parsedBody.data;

    const admin = createAdminClient();

    const { data: appRow, error: appErr } = await admin
      .from("applications")
      .select(
        "application_id, student_id, status, rejection_reason, internships(title, require_quant, min_quant_pct)"
      )
      .eq("application_id", applicationId)
      .maybeSingle();

    if (appErr || !appRow) {
      return NextResponse.json(
        {
          ok: false,
          error: appErr?.message ?? "Application not found.",
          dbTrace,
        },
        { status: 404 }
      );
    }

    if (appRow.student_id !== session.userId) {
      return NextResponse.json(
        {
          ok: false,
          error: "You are not authorized to submit for this application.",
          dbTrace,
        },
        { status: 403 }
      );
    }

    const internship = Array.isArray(appRow.internships)
      ? appRow.internships[0]
      : appRow.internships;
    const requireQuant = internship?.require_quant ?? true;
    const minQuantPct = Number(internship?.min_quant_pct ?? 60);

    const eligibleForQuant =
      appRow.status === "Quant_Round" ||
      (appRow.status === "Shortlisted" && requireQuant);

    if (!eligibleForQuant) {
      return NextResponse.json(
        {
          ok: false,
          error: `Application is currently in '${appRow.status}' state and cannot submit Quant Round.`,
          dbTrace,
        },
        { status: 409 }
      );
    }

    const { data: existingAttempt } = await admin
      .from("assessment_attempts")
      .select("attempt_id")
      .eq("application_id", applicationId)
      .eq("round_type", "Quant")
      .maybeSingle();

    if (existingAttempt) {
      return NextResponse.json(
        {
          ok: false,
          error: "A Quant assessment attempt already exists for this application.",
          dbTrace,
        },
        { status: 409 }
      );
    }

    const { data: questionRows, error: qErr } = await admin
      .from("question_bank")
      .select(
        "question_id, topic, difficulty, prompt, options_or_starter, answer_or_testcases"
      )
      .eq("round_type", "Quant")
      .order("question_id", { ascending: true })
      .limit(QUANT_QUESTION_LIMIT);

    if (qErr || !questionRows || questionRows.length === 0) {
      return NextResponse.json(
        {
          ok: false,
          error:
            qErr?.message ?? "No Quant questions found in question_bank to grade.",
          dbTrace,
        },
        { status: 500 }
      );
    }

    const feedback: QuantQuestionFeedback[] = [];
    let correctCount = 0;

    for (const row of questionRows) {
      const optionsResult = QuantOptionsSchema.safeParse(row.options_or_starter);
      const answerResult = QuantAnswerSchema.safeParse(row.answer_or_testcases);
      if (!optionsResult.success || !answerResult.success) {
        continue;
      }

      const rawSelected = answers[String(row.question_id)];
      const selectedIndex =
        typeof rawSelected === "number" &&
        rawSelected >= 0 &&
        rawSelected < optionsResult.data.length
          ? rawSelected
          : null;

      const isCorrect = selectedIndex === answerResult.data.correct_index;
      if (isCorrect) {
        correctCount += 1;
      }

      feedback.push({
        question_id: row.question_id,
        topic: row.topic,
        difficulty: row.difficulty,
        prompt: row.prompt,
        options: optionsResult.data,
        selected_index: selectedIndex,
        correct_index: answerResult.data.correct_index,
        is_correct: isCorrect,
        explanation: answerResult.data.explanation,
      });
    }

    const totalQuestions = feedback.length;
    if (totalQuestions === 0) {
      return NextResponse.json(
        {
          ok: false,
          error: "Quant question bank schema is malformed.",
          dbTrace,
        },
        { status: 500 }
      );
    }

    const scorePct = Number(((correctCount / totalQuestions) * 100).toFixed(2));
    // Note: pass/fail advancement is enforced inside PostgreSQL trigger
    // `trg_advance_assessment_pipeline` on assessment_attempts INSERT.
    const submissionPayload: Json = {
      correct_count: correctCount,
      total_questions: totalQuestions,
      timed_out: timedOut,
      elapsed_seconds: elapsedSeconds ?? null,
      answers,
      breakdown: feedback as unknown as Json,
    };

    const { data: insertedAttempt, error: insertErr } = await admin
      .from("assessment_attempts")
      .insert({
        application_id: applicationId,
        round_type: "Quant",
        score_pct: scorePct,
        submission_payload: submissionPayload,
      })
      .select("attempt_id, score_pct, passed, completed_at")
      .single();

    if (insertErr || !insertedAttempt) {
      dbTrace.push(
        createTraceEvent(
          "TABLE",
          "assessment_attempts",
          "INSERT_FAILED",
          insertErr?.message ?? "Insert failed",
          `application_id=${applicationId}`
        )
      );
      return NextResponse.json(
        {
          ok: false,
          error: insertErr?.message ?? "Failed to record Quant attempt.",
          dbTrace,
        },
        { status: 500 }
      );
    }

    const { data: updatedApp, error: updatedAppErr } = await admin
      .from("applications")
      .select("status, rejection_reason")
      .eq("application_id", applicationId)
      .single();

    if (updatedAppErr || !updatedApp) {
      return NextResponse.json(
        {
          ok: false,
          error:
            updatedAppErr?.message ??
            "Attempt saved, but failed to read updated application status.",
          dbTrace,
        },
        { status: 500 }
      );
    }

    const { data: auditRows } = await admin
      .from("audit_logs")
      .select("action, old_status, new_status, notes")
      .eq("record_id", applicationId)
      .order("changed_at", { ascending: false })
      .limit(1);

    const latestAudit = auditRows?.[0];

    dbTrace.push(
      createTraceEvent(
        "TABLE",
        "question_bank",
        "SELECT",
        `Server-graded ${correctCount}/${totalQuestions} Quant answers (${scorePct}%)`
      ),
      createTraceEvent(
        "TABLE",
        "assessment_attempts",
        "INSERT",
        `Inserted Quant attempt (${scorePct}%, passed=${String(insertedAttempt.passed)})`,
        `attempt_id=${insertedAttempt.attempt_id.slice(0, 8)}`
      ),
      createTraceEvent(
        "TRIGGER",
        "trg_advance_assessment_pipeline",
        "FIRE",
        latestAudit?.notes ??
          `Evaluated Quant cutoff (${minQuantPct}%) -> status=${updatedApp.status}`,
        latestAudit?.old_status
          ? `${latestAudit.old_status} -> ${updatedApp.status}`
          : `status=${updatedApp.status}`
      ),
      createTraceEvent(
        "TABLE",
        "applications",
        "SELECT",
        `Read back updated application status: ${updatedApp.status}`
      )
    );

    revalidatePath("/student");
    revalidatePath(`/assessments/${applicationId}/quant`);
    revalidatePath("/recruiter");
    revalidatePath("/admin");

    const result: QuantResultSummary = {
      attemptId: insertedAttempt.attempt_id,
      scorePct: Number(insertedAttempt.score_pct),
      passed: insertedAttempt.passed,
      cutoffPct: minQuantPct,
      correctCount,
      totalQuestions,
      updatedStatus: updatedApp.status,
      rejectionReason: updatedApp.rejection_reason,
      completedAt: insertedAttempt.completed_at,
      timedOut,
      feedback,
    };

    return NextResponse.json({
      ok: true,
      result,
      dbTrace,
    });
  } catch (err) {
    return NextResponse.json(
      {
        ok: false,
        error:
          err instanceof Error
            ? err.message
            : "Unexpected error submitting Quant assessment.",
        dbTrace,
      },
      { status: 500 }
    );
  }
}
