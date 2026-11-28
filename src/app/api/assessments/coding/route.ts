import { revalidatePath } from "next/cache";
import { NextResponse } from "next/server";
import { getActiveSession } from "@/lib/auth/session";
import { createTraceEvent } from "@/lib/inspector/trace";
import { createAdminClient } from "@/lib/supabase/admin";
import {
  CODING_LANGUAGE_META,
  CodingRequestSchema,
  CodingTestBundleSchema,
  type CodingSampleRunResult,
  type CodingSubmitResult,
  type TestCaseExecutionResult,
} from "@/lib/validations/coding";
import type { Json } from "@/types/database";
import type { DbTraceEvent } from "@/types/inspector";

const PISTON_EXECUTE_URL = "https://api.onlinecompiler.io/api/v2/piston/execute";

interface PistonStageResult {
  stdout?: string;
  stderr?: string;
  output?: string;
  code?: number | null;
  wall_time?: number | null;
}

interface PistonExecuteResponse {
  language?: string;
  version?: string;
  compile?: PistonStageResult;
  run?: PistonStageResult;
  message?: string;
}

async function executeWithPiston(params: {
  apiKey: string;
  language: string;
  code: string;
  stdin: string;
}): Promise<PistonExecuteResponse> {
  const response = await fetch(PISTON_EXECUTE_URL, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      // Strict guardrail: bare API key without any Bearer prefix
      Authorization: params.apiKey,
    },
    body: JSON.stringify({
      language: params.language,
      version: "*",
      files: [{ content: params.code }],
      stdin: params.stdin,
    }),
    signal: AbortSignal.timeout(12000),
  });

  if (!response.ok) {
    const errText = await response.text().catch(() => "");
    throw new Error(
      `OnlineCompiler execution failed (${response.status}): ${errText || response.statusText}`
    );
  }

  return (await response.json()) as PistonExecuteResponse;
}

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
          "Student session required for POST /api/assessments/coding"
        )
      );
      return NextResponse.json(
        {
          ok: false,
          error: "Student session required to execute or submit code.",
          dbTrace,
        },
        { status: 401 }
      );
    }

    const compilerApiKey = process.env.ONLINECOMPILER_API_KEY;
    if (!compilerApiKey) {
      return NextResponse.json(
        {
          ok: false,
          error: "ONLINECOMPILER_API_KEY is not configured on the server.",
          dbTrace,
        },
        { status: 500 }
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

    const parsedBody = CodingRequestSchema.safeParse(rawBody);
    if (!parsedBody.success) {
      return NextResponse.json(
        {
          ok: false,
          error: "Validation failed for coding execution payload.",
          issues: parsedBody.error.flatten().fieldErrors,
          dbTrace,
        },
        { status: 400 }
      );
    }

    const { applicationId, questionId, language, code, mode } = parsedBody.data;
    const admin = createAdminClient();

    const { data: appRow, error: appErr } = await admin
      .from("applications")
      .select(
        "application_id, student_id, status, rejection_reason, internships(title, require_quant, require_coding, min_coding_pct)"
      )
      .eq("application_id", applicationId)
      .maybeSingle();

    if (appErr || !appRow) {
      return NextResponse.json(
        {
          ok: false,
          error: appErr?.message ?? "Application record was not found.",
          dbTrace,
        },
        { status: 404 }
      );
    }

    if (appRow.student_id !== session.userId) {
      return NextResponse.json(
        {
          ok: false,
          error: "You are not authorized to run code for this application.",
          dbTrace,
        },
        { status: 403 }
      );
    }

    const internship = Array.isArray(appRow.internships)
      ? appRow.internships[0]
      : appRow.internships;
    const requireQuant = internship?.require_quant ?? true;
    const requireCoding = internship?.require_coding ?? true;
    const minCodingPct = Number(internship?.min_coding_pct ?? 60);

    const eligibleForCoding =
      appRow.status === "Coding_Round" ||
      (appRow.status === "Shortlisted" && !requireQuant && requireCoding);

    if (!eligibleForCoding) {
      return NextResponse.json(
        {
          ok: false,
          error: `Application is currently in '${appRow.status}' state and cannot execute Coding Round.`,
          dbTrace,
        },
        { status: 409 }
      );
    }

    const { data: existingAttempt } = await admin
      .from("assessment_attempts")
      .select("attempt_id")
      .eq("application_id", applicationId)
      .eq("round_type", "Coding")
      .maybeSingle();

    if (existingAttempt) {
      return NextResponse.json(
        {
          ok: false,
          error: "A Coding assessment attempt has already been submitted for this application.",
          dbTrace,
        },
        { status: 409 }
      );
    }

    const { data: questionRow, error: qErr } = await admin
      .from("question_bank")
      .select("question_id, answer_or_testcases")
      .eq("question_id", questionId)
      .eq("round_type", "Coding")
      .maybeSingle();

    if (qErr || !questionRow) {
      return NextResponse.json(
        {
          ok: false,
          error: qErr?.message ?? "Coding question was not found in question_bank.",
          dbTrace,
        },
        { status: 404 }
      );
    }

    const bundleResult = CodingTestBundleSchema.safeParse(
      questionRow.answer_or_testcases
    );
    if (!bundleResult.success) {
      return NextResponse.json(
        {
          ok: false,
          error: "Coding problem test cases in question_bank are malformed.",
          dbTrace,
        },
        { status: 500 }
      );
    }

    const sampleQueue = bundleResult.data.sample.map((tc, idx) => ({
      index: idx + 1,
      visibility: "sample" as const,
      stdin: tc.stdin,
      expected: tc.expected,
    }));

    const hiddenQueue =
      mode === "submit"
        ? bundleResult.data.hidden.map((tc, idx) => ({
            index: sampleQueue.length + idx + 1,
            visibility: "hidden" as const,
            stdin: tc.stdin,
            expected: tc.expected,
          }))
        : [];

    const queue = [...sampleQueue, ...hiddenQueue];
    const pistonLanguage = CODING_LANGUAGE_META[language].pistonLang;

    const clientResults: TestCaseExecutionResult[] = [];
    let passedCount = 0;
    let samplePassedCount = 0;
    let hiddenPassedCount = 0;

    for (const tc of queue) {
      const exec = await executeWithPiston({
        apiKey: compilerApiKey,
        language: pistonLanguage,
        code,
        stdin: tc.stdin,
      });

      const compileStderr = exec.compile?.stderr?.trim() ?? "";
      const compileFailed =
        exec.compile !== undefined &&
        exec.compile.code !== undefined &&
        exec.compile.code !== null &&
        exec.compile.code !== 0;

      const actualOutput = (exec.run?.stdout ?? "").trim();
      const expectedOutput = tc.expected.trim();
      const exitCode = exec.run?.code ?? null;
      const runStderr = exec.run?.stderr?.trim() ?? "";

      const passed =
        !compileFailed &&
        (exitCode === null || exitCode === 0) &&
        actualOutput === expectedOutput;

      if (passed) {
        passedCount += 1;
        if (tc.visibility === "sample") samplePassedCount += 1;
        else hiddenPassedCount += 1;
      }

      if (tc.visibility === "sample") {
        clientResults.push({
          index: tc.index,
          visibility: "sample",
          passed,
          stdin: tc.stdin,
          expected: expectedOutput,
          actual: actualOutput,
          stderr: runStderr,
          compileError: compileFailed ? compileStderr : undefined,
          exitCode,
          runtimeMs: exec.run?.wall_time ?? null,
        });
      } else {
        // Keep hidden test inputs/outputs strictly server-side
        clientResults.push({
          index: tc.index,
          visibility: "hidden",
          passed,
          stderr: compileFailed
            ? "Compilation Error"
            : exitCode !== null && exitCode !== 0
              ? `Runtime error (exit code ${exitCode})`
              : "",
          compileError: compileFailed ? compileStderr : undefined,
          exitCode,
          runtimeMs: exec.run?.wall_time ?? null,
        });
      }
    }

    dbTrace.push(
      createTraceEvent(
        "TABLE",
        "question_bank",
        "SELECT",
        `Loaded ${sampleQueue.length} sample${mode === "submit" ? ` + ${hiddenQueue.length} hidden` : ""} test cases for problem #${questionId}`
      ),
      createTraceEvent(
        "RPC",
        "onlinecompiler.io/piston",
        "EXECUTE",
        `Executed ${queue.length} ${language} test run(s): ${passedCount}/${queue.length} passed`
      )
    );

    if (mode === "sample") {
      const sampleResult: CodingSampleRunResult = {
        mode: "sample",
        language,
        passedCount,
        totalCount: queue.length,
        results: clientResults,
      };
      return NextResponse.json({
        ok: true,
        result: sampleResult,
        dbTrace,
      });
    }

    const totalCount = queue.length;
    const scorePct = Number(((passedCount / totalCount) * 100).toFixed(2));

    const submissionPayload: Json = {
      question_id: questionId,
      language,
      code_length: code.length,
      passed_count: passedCount,
      total_count: totalCount,
      sample_passed_count: samplePassedCount,
      sample_total_count: sampleQueue.length,
      hidden_passed_count: hiddenPassedCount,
      hidden_total_count: hiddenQueue.length,
      results: clientResults as unknown as Json,
    };

    const { data: insertedAttempt, error: insertErr } = await admin
      .from("assessment_attempts")
      .insert({
        application_id: applicationId,
        round_type: "Coding",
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
          error: insertErr?.message ?? "Failed to save Coding attempt.",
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
      .select("old_status, new_status, notes")
      .eq("record_id", applicationId)
      .order("changed_at", { ascending: false })
      .limit(1);

    const latestAudit = auditRows?.[0];

    dbTrace.push(
      createTraceEvent(
        "TABLE",
        "assessment_attempts",
        "INSERT",
        `Inserted Coding attempt (${scorePct}%, passed=${String(insertedAttempt.passed)})`,
        `attempt_id=${insertedAttempt.attempt_id.slice(0, 8)}`
      ),
      createTraceEvent(
        "TRIGGER",
        "trg_advance_assessment_pipeline",
        "FIRE",
        latestAudit?.notes ??
          `Evaluated Coding cutoff (${minCodingPct}%) -> status=${updatedApp.status}`,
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
    revalidatePath(`/assessments/${applicationId}/coding`);
    revalidatePath("/recruiter");
    revalidatePath("/admin");

    const submitResult: CodingSubmitResult = {
      mode: "submit",
      attemptId: insertedAttempt.attempt_id,
      questionId,
      language,
      scorePct: Number(insertedAttempt.score_pct),
      passed: insertedAttempt.passed,
      cutoffPct: minCodingPct,
      passedCount,
      totalCount,
      samplePassedCount,
      sampleTotalCount: sampleQueue.length,
      hiddenPassedCount,
      hiddenTotalCount: hiddenQueue.length,
      updatedStatus: updatedApp.status,
      rejectionReason: updatedApp.rejection_reason,
      completedAt: insertedAttempt.completed_at,
      results: clientResults,
    };

    return NextResponse.json({
      ok: true,
      result: submitResult,
      dbTrace,
    });
  } catch (err) {
    return NextResponse.json(
      {
        ok: false,
        error:
          err instanceof Error
            ? err.message
            : "Unexpected error during coding execution.",
        dbTrace,
      },
      { status: 500 }
    );
  }
}
