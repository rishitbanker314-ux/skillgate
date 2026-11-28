import { GoogleGenAI, Type } from "@google/genai";
import { revalidatePath } from "next/cache";
import { NextResponse } from "next/server";
import { getActiveSession } from "@/lib/auth/session";
import { createTraceEvent } from "@/lib/inspector/trace";
import { createAdminClient } from "@/lib/supabase/admin";
import {
  INTERVIEW_TOTAL_QUESTIONS,
  InterviewEvaluationSchema,
  InterviewQuestionTurnSchema,
  InterviewRequestSchema,
  type InterviewEvaluation,
  type InterviewOfficialOutcome,
  type TranscriptMessage,
} from "@/lib/validations/interview";
import type { Json } from "@/types/database";
import type { DbTraceEvent } from "@/types/inspector";

const GEMINI_MODEL = "gemini-3.5-flash-lite";

function clampScore(value: number): number {
  return Math.max(0, Math.min(100, Math.round(value)));
}

interface JoinedInternshipSkill {
  weight: number;
  is_mandatory: boolean;
  skills: { skill_name: string } | { skill_name: string }[] | null;
}

function formatRequiredSkillsList(
  rows: JoinedInternshipSkill[] | null | undefined
): string[] {
  return (rows ?? []).map((item) => {
    const meta = Array.isArray(item.skills) ? item.skills[0] : item.skills;
    const name = meta?.skill_name ?? "Skill";
    return `${name} (weight ${item.weight}${item.is_mandatory ? ", MANDATORY" : ""})`;
  });
}

function buildSystemInstruction(params: {
  studentName: string;
  targetRole: string;
  verifiedSkills: string[];
  selfReportedSkills: string[];
  requiredSkills: string[];
}): string {
  const verifiedList =
    params.verifiedSkills.length > 0
      ? params.verifiedSkills.join(", ")
      : "None verified yet";
  const selfList =
    params.selfReportedSkills.length > 0
      ? params.selfReportedSkills.join(", ")
      : "None listed";
  const reqList =
    params.requiredSkills.length > 0
      ? params.requiredSkills.join(", ")
      : "Core software engineering fundamentals, problem solving, and communication";

  return [
    `You are an experienced technical interviewer conducting a structured 5-question interview for "${params.targetRole}".`,
    `Candidate Name: ${params.studentName}`,
    `Candidate Verified Skills (confirmed by Placement Admin certificates): ${verifiedList}`,
    `Candidate Self-Reported Skills: ${selfList}`,
    `Target Role Required Skills: ${reqList}`,
    "Rules:",
    "- Probe depth accurately based on verified skills and test alignment with the target role's mandatory/required skills.",
    "- Keep each question concise (1-3 sentences), specific, and realistic for an engineering internship interview.",
    "- Never repeat a topic already covered in earlier turns.",
    "- When evaluating the full 5-question interview, be fair, evidence-based, and cite specific concepts from the candidate's answers.",
  ].join("\n");
}

function formatTranscriptForPrompt(messages: TranscriptMessage[]): string {
  if (messages.length === 0) return "(No prior turns)";
  return messages
    .map((m, idx) => {
      const speaker = m.role === "interviewer" ? "Interviewer" : "Candidate";
      const qTag = m.questionNumber ? ` [Q${m.questionNumber}]` : "";
      return `Turn ${idx + 1} (${speaker}${qTag}): ${m.content}`;
    })
    .join("\n\n");
}

async function generateNextQuestion(params: {
  ai: GoogleGenAI;
  systemInstruction: string;
  questionNumber: number;
  transcript: TranscriptMessage[];
}): Promise<string> {
  const focusByQuestion: Record<number, string> = {
    1: "Question 1 (Warm-up & Grounding): Welcome the candidate briefly and ask a focused technical warm-up question grounded in their verified skills and how they relate to this role.",
    2: "Question 2 (Core Mandatory Skill Depth): Ask a direct, practical technical question targeting the most important required skill for this role.",
    3: "Question 3 (Applied Architecture / Debugging Scenario): Present a realistic bug, performance bottleneck, or schema/API design scenario relevant to the role.",
    4: "Question 4 (Trade-offs & Skill Gap Probe): Probe an area of the target role where the candidate has fewer verified credentials or needs deeper trade-off reasoning.",
    5: "Question 5 (Engineering Ownership & Communication): Ask a concise behavioral/engineering-judgment question about collaboration, testing, or debugging under pressure.",
  };

  const userPrompt = [
    `Generate Question ${params.questionNumber} of ${INTERVIEW_TOTAL_QUESTIONS}.`,
    focusByQuestion[params.questionNumber] ?? focusByQuestion[2],
    "",
    "Conversation so far:",
    formatTranscriptForPrompt(params.transcript),
    "",
    'Return valid JSON matching {"question": "..."} with only the interviewer prompt to display next.',
  ].join("\n");

  const response = await params.ai.models.generateContent({
    model: GEMINI_MODEL,
    contents: userPrompt,
    config: {
      systemInstruction: params.systemInstruction,
      temperature: 0.4,
      responseMimeType: "application/json",
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          question: {
            type: Type.STRING,
            description:
              "Concise next interview question (optionally starting with a 1-sentence acknowledgement of the prior answer).",
          },
        },
        required: ["question"],
      },
    },
  });

  const rawText = response.text;
  if (!rawText) {
    throw new Error("Gemini returned an empty interviewer turn.");
  }

  const parsed = InterviewQuestionTurnSchema.safeParse(JSON.parse(rawText));
  if (!parsed.success) {
    throw new Error("Gemini interviewer turn failed schema validation.");
  }

  return parsed.data.question;
}

async function generateFinalEvaluation(params: {
  ai: GoogleGenAI;
  systemInstruction: string;
  transcript: TranscriptMessage[];
}): Promise<InterviewEvaluation> {
  const evalPrompt = [
    "All 5 interview questions have now been answered by the candidate.",
    "Evaluate the candidate objectively based strictly on their 5 responses below relative to the target role skills and verified skills.",
    "",
    "Full 5-Question Interview Transcript:",
    formatTranscriptForPrompt(params.transcript),
    "",
    "Scoring Rubric:",
    "- technical_score (0-100): accuracy, depth, concrete technical reasoning, handling of edge cases and role-required technologies.",
    "- communication_score (0-100): clarity, structure, conciseness, and ability to explain trade-offs.",
    "- overall_score (0-100): holistic readiness for the internship role.",
    "- strengths: 2 to 4 concrete strengths evidenced in the transcript.",
    "- gaps: 2 to 4 concrete technical or communication gaps noticed in the transcript.",
    "- ai_feedback: cohesive 3-4 sentence final evaluation summary and actionable next-step advice.",
    "",
    "Return strict JSON matching the required schema.",
  ].join("\n");

  const evalSchemaConfig = {
    systemInstruction: params.systemInstruction,
    temperature: 0.2,
    responseMimeType: "application/json",
    responseSchema: {
      type: Type.OBJECT,
      properties: {
        technical_score: {
          type: Type.NUMBER,
          description: "Technical competency score from 0 to 100.",
        },
        communication_score: {
          type: Type.NUMBER,
          description: "Communication clarity & structure score from 0 to 100.",
        },
        overall_score: {
          type: Type.NUMBER,
          description: "Overall interview readiness score from 0 to 100.",
        },
        strengths: {
          type: Type.ARRAY,
          items: { type: Type.STRING },
          description: "2 to 4 concrete strengths demonstrated in answers.",
        },
        gaps: {
          type: Type.ARRAY,
          items: { type: Type.STRING },
          description: "2 to 4 concrete gaps or areas for improvement.",
        },
        ai_feedback: {
          type: Type.STRING,
          description: "Concise structured summary of interview performance.",
        },
      },
      required: [
        "technical_score",
        "communication_score",
        "overall_score",
        "strengths",
        "gaps",
        "ai_feedback",
      ],
    },
  };

  let lastError = "Gemini returned invalid rubric output.";
  let promptForAttempt = evalPrompt;

  for (let attempt = 0; attempt < 2; attempt++) {
    const response = await params.ai.models.generateContent({
      model: GEMINI_MODEL,
      contents: promptForAttempt,
      config: evalSchemaConfig,
    });

    const rawText = response.text;
    if (!rawText) {
      lastError = "Gemini returned empty evaluation output.";
      continue;
    }

    try {
      const jsonObj = JSON.parse(rawText) as Record<string, unknown>;
      const normalized = {
        ...jsonObj,
        technical_score: clampScore(Number(jsonObj.technical_score)),
        communication_score: clampScore(Number(jsonObj.communication_score)),
        overall_score: clampScore(Number(jsonObj.overall_score)),
      };
      const parsed = InterviewEvaluationSchema.safeParse(normalized);
      if (parsed.success) {
        return parsed.data;
      }
      lastError = parsed.error.message;
      promptForAttempt = `${evalPrompt}\n\nYour previous JSON failed validation (${lastError}). Fix the JSON output cleanly.`;
    } catch (err) {
      lastError = err instanceof Error ? err.message : "Invalid JSON syntax";
    }
  }

  throw new Error(`Failed to generate structured interview evaluation: ${lastError}`);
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
          "Student session required for POST /api/interview"
        )
      );
      return NextResponse.json(
        { ok: false, error: "Student session required for AI Mock Interview.", dbTrace },
        { status: 401 }
      );
    }

    const geminiApiKey = process.env.GEMINI_API_KEY;
    if (!geminiApiKey) {
      return NextResponse.json(
        { ok: false, error: "GEMINI_API_KEY is not configured.", dbTrace },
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

    const parsedBody = InterviewRequestSchema.safeParse(rawBody);
    if (!parsedBody.success) {
      return NextResponse.json(
        {
          ok: false,
          error: "Validation failed for interview payload.",
          issues: parsedBody.error.flatten().fieldErrors,
          dbTrace,
        },
        { status: 400 }
      );
    }

    const { action, applicationId, internshipId, targetRole, transcript, answer } =
      parsedBody.data;
    const admin = createAdminClient();

    const { data: studentSkillsRows } = await admin
      .from("student_skills")
      .select("proficiency, is_verified, skills(skill_name)")
      .eq("student_id", session.userId);

    const verifiedSkills: string[] = [];
    const selfReportedSkills: string[] = [];
    for (const row of studentSkillsRows ?? []) {
      const meta = Array.isArray(row.skills) ? row.skills[0] : row.skills;
      if (!meta?.skill_name) continue;
      const label = `${meta.skill_name} (L${row.proficiency}/5)`;
      if (row.is_verified) verifiedSkills.push(label);
      else selfReportedSkills.push(label);
    }

    let resolvedTargetRole = targetRole;
    let requiredSkills: string[] = [];
    let minMockScore = 65;

    if (applicationId) {
      const { data: appRow, error: appErr } = await admin
        .from("applications")
        .select(
          "application_id, student_id, status, internships(title, require_quant, require_coding, require_mock, min_mock_score, companies(company_name), internship_skills(weight, is_mandatory, skills(skill_name)))"
        )
        .eq("application_id", applicationId)
        .maybeSingle();

      if (appErr || !appRow) {
        return NextResponse.json(
          {
            ok: false,
            error: appErr?.message ?? "Application record not found.",
            dbTrace,
          },
          { status: 404 }
        );
      }

      if (appRow.student_id !== session.userId) {
        return NextResponse.json(
          {
            ok: false,
            error: "You are not authorized to run an interview for this application.",
            dbTrace,
          },
          { status: 403 }
        );
      }

      const internship = Array.isArray(appRow.internships)
        ? appRow.internships[0]
        : appRow.internships;
      const company = internship?.companies
        ? Array.isArray(internship.companies)
          ? internship.companies[0]
          : internship.companies
        : null;

      const requireQuant = internship?.require_quant ?? true;
      const requireCoding = internship?.require_coding ?? true;
      const requireMock = internship?.require_mock ?? true;
      minMockScore = Number(internship?.min_mock_score ?? 65);

      const eligibleForInterview =
        appRow.status === "Mock_Interview" ||
        (appRow.status === "Shortlisted" &&
          !requireQuant &&
          !requireCoding &&
          requireMock);

      if (!eligibleForInterview) {
        return NextResponse.json(
          {
            ok: false,
            error: `Application is currently '${appRow.status}' and cannot enter Mock_Interview.`,
            dbTrace,
          },
          { status: 409 }
        );
      }

      const { data: existingAttempt } = await admin
        .from("assessment_attempts")
        .select("attempt_id")
        .eq("application_id", applicationId)
        .eq("round_type", "Mock_Interview")
        .maybeSingle();

      if (existingAttempt) {
        return NextResponse.json(
          {
            ok: false,
            error: "An official Mock_Interview attempt has already been submitted.",
            dbTrace,
          },
          { status: 409 }
        );
      }

      resolvedTargetRole = company?.company_name
        ? `${internship?.title ?? targetRole} (${company.company_name})`
        : internship?.title ?? targetRole;

      requiredSkills = formatRequiredSkillsList(internship?.internship_skills);
    } else if (internshipId) {
      const { data: intRow } = await admin
        .from("internships")
        .select(
          "title, companies(company_name), internship_skills(weight, is_mandatory, skills(skill_name))"
        )
        .eq("internship_id", internshipId)
        .maybeSingle();

      if (intRow) {
        const company = Array.isArray(intRow.companies)
          ? intRow.companies[0]
          : intRow.companies;
        resolvedTargetRole = company?.company_name
          ? `${intRow.title} (${company.company_name})`
          : intRow.title;
        requiredSkills = formatRequiredSkillsList(intRow.internship_skills);
      }
    }

    const ai = new GoogleGenAI({ apiKey: geminiApiKey });
    const systemInstruction = buildSystemInstruction({
      studentName: session.displayName,
      targetRole: resolvedTargetRole,
      verifiedSkills,
      selfReportedSkills,
      requiredSkills,
    });

    if (action === "start") {
      const question = await generateNextQuestion({
        ai,
        systemInstruction,
        questionNumber: 1,
        transcript: [],
      });

      const initialTranscript: TranscriptMessage[] = [
        {
          role: "interviewer",
          content: question,
          questionNumber: 1,
          timestamp: new Date().toISOString(),
        },
      ];

      dbTrace.push(
        createTraceEvent(
          "TABLE",
          "student_skills",
          "SELECT",
          `Seeded ${verifiedSkills.length} verified skill(s) into Gemini interviewer context`
        )
      );

      return NextResponse.json({
        ok: true,
        completed: false,
        questionNumber: 1,
        totalQuestions: INTERVIEW_TOTAL_QUESTIONS,
        nextQuestion: question,
        transcript: initialTranscript,
        dbTrace,
      });
    }

    // action === "answer"
    const priorCandidateCount = transcript.filter(
      (m) => m.role === "candidate"
    ).length;
    const answeredNumber = priorCandidateCount + 1;

    const updatedTranscript: TranscriptMessage[] = [
      ...transcript,
      {
        role: "candidate",
        content: answer ?? "",
        questionNumber: answeredNumber,
        timestamp: new Date().toISOString(),
      },
    ];

    if (answeredNumber < INTERVIEW_TOTAL_QUESTIONS) {
      const nextQuestionNumber = answeredNumber + 1;
      const nextQuestion = await generateNextQuestion({
        ai,
        systemInstruction,
        questionNumber: nextQuestionNumber,
        transcript: updatedTranscript,
      });

      const nextTranscript: TranscriptMessage[] = [
        ...updatedTranscript,
        {
          role: "interviewer",
          content: nextQuestion,
          questionNumber: nextQuestionNumber,
          timestamp: new Date().toISOString(),
        },
      ];

      return NextResponse.json({
        ok: true,
        completed: false,
        questionNumber: nextQuestionNumber,
        totalQuestions: INTERVIEW_TOTAL_QUESTIONS,
        nextQuestion,
        transcript: nextTranscript,
        dbTrace,
      });
    }

    // Question 5 answered -> evaluate with Gemini strict JSON rubric and persist!
    const evaluation = await generateFinalEvaluation({
      ai,
      systemInstruction,
      transcript: updatedTranscript,
    });

    const sessionTranscriptJson: Json = {
      messages: updatedTranscript as unknown as Json,
      strengths: evaluation.strengths,
      gaps: evaluation.gaps,
      verified_skills: verifiedSkills,
      required_skills: requiredSkills,
    };

    const { data: savedSession, error: sessionErr } = await admin
      .from("mock_interview_sessions")
      .insert({
        student_id: session.userId,
        application_id: applicationId,
        target_role: resolvedTargetRole,
        transcript: sessionTranscriptJson,
        technical_score: evaluation.technical_score,
        communication_score: evaluation.communication_score,
        overall_score: evaluation.overall_score,
        ai_feedback: evaluation.ai_feedback,
      })
      .select("session_id, created_at")
      .single();

    if (sessionErr || !savedSession) {
      return NextResponse.json(
        {
          ok: false,
          error:
            sessionErr?.message ??
            "Failed to persist mock_interview_sessions record.",
          dbTrace,
        },
        { status: 500 }
      );
    }

    dbTrace.push(
      createTraceEvent(
        "TABLE",
        "mock_interview_sessions",
        "INSERT",
        `Saved 5-turn transcript & rubric (overall ${evaluation.overall_score}/100)`,
        applicationId ? "mode=official" : "mode=practice"
      )
    );

    let officialOutcome: InterviewOfficialOutcome | null = null;

    if (applicationId) {
      const attemptPayload: Json = {
        session_id: savedSession.session_id,
        technical_score: evaluation.technical_score,
        communication_score: evaluation.communication_score,
        overall_score: evaluation.overall_score,
        strengths: evaluation.strengths,
        gaps: evaluation.gaps,
      };

      const { data: insertedAttempt, error: attemptErr } = await admin
        .from("assessment_attempts")
        .insert({
          application_id: applicationId,
          round_type: "Mock_Interview",
          score_pct: evaluation.overall_score,
          submission_payload: attemptPayload,
        })
        .select("attempt_id, score_pct, passed, completed_at")
        .single();

      if (attemptErr || !insertedAttempt) {
        return NextResponse.json(
          {
            ok: false,
            error:
              attemptErr?.message ??
              "Interview session saved, but failed to insert assessment_attempts.",
            dbTrace,
          },
          { status: 500 }
        );
      }

      const { data: updatedApp } = await admin
        .from("applications")
        .select("status, rejection_reason")
        .eq("application_id", applicationId)
        .single();

      const { data: auditRows } = await admin
        .from("audit_logs")
        .select("old_status, new_status, notes")
        .eq("record_id", applicationId)
        .order("changed_at", { ascending: false })
        .limit(1);

      const latestAudit = auditRows?.[0];
      const finalStatus = updatedApp?.status ?? "Mock_Interview";

      dbTrace.push(
        createTraceEvent(
          "TABLE",
          "assessment_attempts",
          "INSERT",
          `Inserted Mock_Interview attempt (${insertedAttempt.score_pct}%, passed=${String(insertedAttempt.passed)})`,
          `attempt_id=${insertedAttempt.attempt_id.slice(0, 8)}`
        ),
        createTraceEvent(
          "TRIGGER",
          "trg_advance_assessment_pipeline",
          "FIRE",
          latestAudit?.notes ??
            `Evaluated Mock Interview cutoff (${minMockScore}%) -> status=${finalStatus}`,
          latestAudit?.old_status
            ? `${latestAudit.old_status} -> ${finalStatus}`
            : `status=${finalStatus}`
        ),
        createTraceEvent(
          "TABLE",
          "applications",
          "SELECT",
          `Read back updated application status: ${finalStatus}`
        )
      );

      officialOutcome = {
        attemptId: insertedAttempt.attempt_id,
        scorePct: Number(insertedAttempt.score_pct),
        passed: insertedAttempt.passed,
        cutoffPct: minMockScore,
        updatedStatus: finalStatus,
        rejectionReason: updatedApp?.rejection_reason ?? null,
        completedAt: insertedAttempt.completed_at,
      };

      revalidatePath(`/assessments/${applicationId}/interview`);
    }

    revalidatePath("/student");
    revalidatePath("/student/practice");
    revalidatePath("/recruiter");
    revalidatePath("/admin");

    return NextResponse.json({
      ok: true,
      completed: true,
      result: {
        sessionId: savedSession.session_id,
        targetRole: resolvedTargetRole,
        transcript: updatedTranscript,
        evaluation,
        officialOutcome,
        createdAt: savedSession.created_at,
      },
      dbTrace,
    });
  } catch (err) {
    return NextResponse.json(
      {
        ok: false,
        error:
          err instanceof Error
            ? err.message
            : "Unexpected error during AI Mock Interview.",
        dbTrace,
      },
      { status: 500 }
    );
  }
}
