import { getActiveSession } from "@/lib/auth/session";
import { createTraceEvent } from "@/lib/inspector/trace";
import { createAdminClient } from "@/lib/supabase/admin";
import {
  InterviewEvaluationSchema,
  TranscriptMessageSchema,
  type CompletedInterviewResult,
  type TranscriptMessage,
} from "@/lib/validations/interview";
import { PostgresUuidSchema } from "@/lib/validations/quant";
import type { SkillGateSession } from "@/types/auth";
import type { ApplicationStatus, Json } from "@/types/database";
import type { DbTraceEvent } from "@/types/inspector";

export interface StudentSkillBadge {
  skill_id: number;
  skill_name: string;
  proficiency: number;
  is_verified: boolean;
}

export interface RoleSkillRequirement {
  skill_name: string;
  weight: number;
  is_mandatory: boolean;
}

export interface PracticeRoleOption {
  internship_id: string | null;
  title: string;
  company_name: string;
  required_skills: RoleSkillRequirement[];
}

export interface PracticeHistoryItem {
  session_id: string;
  target_role: string;
  technical_score: number | null;
  communication_score: number | null;
  overall_score: number | null;
  ai_feedback: string | null;
  created_at: string;
}

export interface OfficialInterviewContext {
  mode: "official";
  session: SkillGateSession | null;
  error: string | null;
  studentName: string;
  studentSkills: StudentSkillBadge[];
  application: {
    application_id: string;
    student_id: string;
    internship_id: string;
    status: ApplicationStatus;
    rejection_reason: string | null;
    internship_title: string;
    company_name: string;
    min_mock_score: number;
    require_quant: boolean;
    require_coding: boolean;
    require_mock: boolean;
    required_skills: RoleSkillRequirement[];
  } | null;
  canStartInterview: boolean;
  existingResult: CompletedInterviewResult | null;
  initialTrace: DbTraceEvent[];
}

export interface PracticeInterviewContext {
  mode: "practice";
  session: SkillGateSession | null;
  error: string | null;
  studentName: string;
  studentSkills: StudentSkillBadge[];
  roleOptions: PracticeRoleOption[];
  recentSessions: PracticeHistoryItem[];
  initialTrace: DbTraceEvent[];
}

function extractSkillsList(
  raw: Array<{
    skill_id: number;
    proficiency: number;
    is_verified: boolean;
    skills: { skill_name: string } | { skill_name: string }[] | null;
  }>
): StudentSkillBadge[] {
  return raw
    .map((row) => {
      const meta = Array.isArray(row.skills) ? row.skills[0] : row.skills;
      return {
        skill_id: row.skill_id,
        skill_name: meta?.skill_name ?? `Skill #${row.skill_id}`,
        proficiency: row.proficiency,
        is_verified: row.is_verified,
      };
    })
    .sort((a, b) => Number(b.is_verified) - Number(a.is_verified));
}

function extractRoleSkills(
  raw:
    | Array<{
        weight: number;
        is_mandatory: boolean;
        skills: { skill_name: string } | { skill_name: string }[] | null;
      }>
    | null
    | undefined
): RoleSkillRequirement[] {
  return (raw ?? [])
    .map((item) => {
      const meta = Array.isArray(item.skills) ? item.skills[0] : item.skills;
      return {
        skill_name: meta?.skill_name ?? "Skill",
        weight: item.weight,
        is_mandatory: item.is_mandatory,
      };
    })
    .sort((a, b) => Number(b.is_mandatory) - Number(a.is_mandatory) || b.weight - a.weight);
}

function parseSavedSession(
  sessionRow: {
    session_id: string;
    target_role: string;
    transcript: Json;
    technical_score: number | null;
    communication_score: number | null;
    overall_score: number | null;
    ai_feedback: string | null;
    created_at: string;
  } | null,
  attemptRow: {
    attempt_id: string;
    score_pct: number;
    passed: boolean;
    submission_payload: Json;
    completed_at: string;
  } | null,
  application: {
    status: ApplicationStatus;
    rejection_reason: string | null;
    min_mock_score: number;
    internship_title: string;
  }
): CompletedInterviewResult | null {
  if (!sessionRow && !attemptRow) return null;

  const rawTranscriptObj =
    sessionRow?.transcript &&
    typeof sessionRow.transcript === "object" &&
    !Array.isArray(sessionRow.transcript)
      ? (sessionRow.transcript as Record<string, unknown>)
      : {};

  const rawPayloadObj =
    attemptRow?.submission_payload &&
    typeof attemptRow.submission_payload === "object" &&
    !Array.isArray(attemptRow.submission_payload)
      ? (attemptRow.submission_payload as Record<string, unknown>)
      : {};

  const rawMessages = Array.isArray(rawTranscriptObj.messages)
    ? rawTranscriptObj.messages
    : Array.isArray(sessionRow?.transcript)
      ? sessionRow.transcript
      : [];

  const messages: TranscriptMessage[] = [];
  for (const m of rawMessages) {
    const parsed = TranscriptMessageSchema.safeParse(m);
    if (parsed.success) messages.push(parsed.data);
  }

  const evalCandidate = {
    technical_score: Number(
      sessionRow?.technical_score ?? rawPayloadObj.technical_score ?? 0
    ),
    communication_score: Number(
      sessionRow?.communication_score ?? rawPayloadObj.communication_score ?? 0
    ),
    overall_score: Number(
      sessionRow?.overall_score ??
        rawPayloadObj.overall_score ??
        attemptRow?.score_pct ??
        0
    ),
    strengths: Array.isArray(rawTranscriptObj.strengths)
      ? rawTranscriptObj.strengths.filter((s): s is string => typeof s === "string")
      : Array.isArray(rawPayloadObj.strengths)
        ? rawPayloadObj.strengths.filter((s): s is string => typeof s === "string")
        : ["Completed structured technical interview responses."],
    gaps: Array.isArray(rawTranscriptObj.gaps)
      ? rawTranscriptObj.gaps.filter((s): s is string => typeof s === "string")
      : Array.isArray(rawPayloadObj.gaps)
        ? rawPayloadObj.gaps.filter((s): s is string => typeof s === "string")
        : ["Continue practicing deeper system trade-offs."],
    ai_feedback:
      sessionRow?.ai_feedback ??
      "Evaluation recorded in SkillGate interview history.",
  };

  const parsedEval = InterviewEvaluationSchema.safeParse(evalCandidate);

  return {
    sessionId: sessionRow?.session_id ?? attemptRow?.attempt_id ?? "completed",
    targetRole: sessionRow?.target_role ?? application.internship_title,
    transcript: messages,
    evaluation: parsedEval.success
      ? parsedEval.data
      : {
          technical_score: 0,
          communication_score: 0,
          overall_score: 0,
          strengths: ["Completed interview"],
          gaps: ["See rubric notes"],
          ai_feedback: evalCandidate.ai_feedback,
        },
    officialOutcome: attemptRow
      ? {
          attemptId: attemptRow.attempt_id,
          scorePct: Number(attemptRow.score_pct),
          passed: attemptRow.passed,
          cutoffPct: application.min_mock_score,
          updatedStatus: application.status,
          rejectionReason: application.rejection_reason,
          completedAt: attemptRow.completed_at,
        }
      : null,
    createdAt:
      sessionRow?.created_at ??
      attemptRow?.completed_at ??
      new Date().toISOString(),
  };
}

export async function loadOfficialInterviewData(
  applicationId: string
): Promise<OfficialInterviewContext> {
  const session = await getActiveSession();
  const initialTrace: DbTraceEvent[] = [];

  if (!session || session.role !== "student") {
    return {
      mode: "official",
      session,
      error: "Student session required to access the AI Mock Interview.",
      studentName: "",
      studentSkills: [],
      application: null,
      canStartInterview: false,
      existingResult: null,
      initialTrace,
    };
  }

  const parsedId = PostgresUuidSchema.safeParse(applicationId);
  if (!parsedId.success) {
    return {
      mode: "official",
      session,
      error: "Invalid application ID format.",
      studentName: session.displayName,
      studentSkills: [],
      application: null,
      canStartInterview: false,
      existingResult: null,
      initialTrace,
    };
  }

  const admin = createAdminClient();
  const [appRes, skillsRes, sessionRes] = await Promise.all([
    admin
      .from("applications")
      .select(
        "application_id, student_id, internship_id, status, rejection_reason, internships(title, require_quant, require_coding, require_mock, min_mock_score, companies(company_name), internship_skills(weight, is_mandatory, skills(skill_name))), assessment_attempts(attempt_id, round_type, score_pct, passed, submission_payload, completed_at)"
      )
      .eq("application_id", parsedId.data)
      .maybeSingle(),
    admin
      .from("student_skills")
      .select("skill_id, proficiency, is_verified, skills(skill_name)")
      .eq("student_id", session.userId),
    admin
      .from("mock_interview_sessions")
      .select("*")
      .eq("application_id", parsedId.data)
      .eq("student_id", session.userId)
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle(),
  ]);

  if (appRes.error || !appRes.data) {
    return {
      mode: "official",
      session,
      error: appRes.error?.message ?? "Application record was not found.",
      studentName: session.displayName,
      studentSkills: [],
      application: null,
      canStartInterview: false,
      existingResult: null,
      initialTrace,
    };
  }

  const appRow = appRes.data;
  if (appRow.student_id !== session.userId) {
    return {
      mode: "official",
      session,
      error: "You are not authorized to take another student's AI interview.",
      studentName: session.displayName,
      studentSkills: [],
      application: null,
      canStartInterview: false,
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
    rejection_reason: appRow.rejection_reason,
    internship_title: internship?.title ?? "Software Engineering Intern",
    company_name: company?.company_name ?? "Company",
    min_mock_score: Number(internship?.min_mock_score ?? 65),
    require_quant: internship?.require_quant ?? true,
    require_coding: internship?.require_coding ?? true,
    require_mock: internship?.require_mock ?? true,
    required_skills: extractRoleSkills(internship?.internship_skills),
  };

  const studentSkills = extractSkillsList(skillsRes.data ?? []);
  const attempts = Array.isArray(appRow.assessment_attempts)
    ? appRow.assessment_attempts
    : [];
  const mockAttempt =
    attempts.find((a) => a.round_type === "Mock_Interview") ?? null;

  initialTrace.push(
    createTraceEvent(
      "TABLE",
      "applications",
      "SELECT",
      `Loaded application ${appRow.application_id.slice(0, 8)} (${appRow.status})`,
      `min_mock_score=${application.min_mock_score}%`
    ),
    createTraceEvent(
      "TABLE",
      "student_skills",
      "SELECT",
      `Seeded ${studentSkills.filter((s) => s.is_verified).length} verified / ${studentSkills.length} total skills into interview context`
    )
  );

  const existingResult = parseSavedSession(
    sessionRes.data ?? null,
    mockAttempt,
    application
  );

  const canStartInterview =
    !existingResult &&
    (application.status === "Mock_Interview" ||
      (application.status === "Shortlisted" &&
        !application.require_quant &&
        !application.require_coding &&
        application.require_mock));

  return {
    mode: "official",
    session,
    error: null,
    studentName: session.displayName,
    studentSkills,
    application,
    canStartInterview,
    existingResult,
    initialTrace,
  };
}

export async function loadPracticeInterviewData(): Promise<PracticeInterviewContext> {
  const session = await getActiveSession();
  const initialTrace: DbTraceEvent[] = [];

  if (!session || session.role !== "student") {
    return {
      mode: "practice",
      session,
      error: "Student session required to launch Practice AI Interview.",
      studentName: "",
      studentSkills: [],
      roleOptions: [],
      recentSessions: [],
      initialTrace,
    };
  }

  const admin = createAdminClient();
  const [skillsRes, internshipsRes, historyRes] = await Promise.all([
    admin
      .from("student_skills")
      .select("skill_id, proficiency, is_verified, skills(skill_name)")
      .eq("student_id", session.userId),
    admin
      .from("internships")
      .select(
        "internship_id, title, companies(company_name), internship_skills(weight, is_mandatory, skills(skill_name))"
      )
      .eq("status", "Open")
      .order("created_at", { ascending: false }),
    admin
      .from("mock_interview_sessions")
      .select(
        "session_id, target_role, technical_score, communication_score, overall_score, ai_feedback, created_at"
      )
      .eq("student_id", session.userId)
      .is("application_id", null)
      .order("created_at", { ascending: false })
      .limit(5),
  ]);

  const studentSkills = extractSkillsList(skillsRes.data ?? []);
  const roleOptions: PracticeRoleOption[] = (internshipsRes.data ?? []).map(
    (row) => {
      const company = Array.isArray(row.companies)
        ? row.companies[0]
        : row.companies;
      return {
        internship_id: row.internship_id,
        title: row.title,
        company_name: company?.company_name ?? "Campus Partner",
        required_skills: extractRoleSkills(row.internship_skills),
      };
    }
  );

  initialTrace.push(
    createTraceEvent(
      "TABLE",
      "student_skills",
      "SELECT",
      `Loaded ${studentSkills.length} profile skill(s) for personalized practice interview`
    ),
    createTraceEvent(
      "TABLE",
      "mock_interview_sessions",
      "SELECT",
      `Loaded ${(historyRes.data ?? []).length} recent practice interview session(s)`
    )
  );

  return {
    mode: "practice",
    session,
    error: null,
    studentName: session.displayName,
    studentSkills,
    roleOptions,
    recentSessions: historyRes.data ?? [],
    initialTrace,
  };
}
