import { getActiveSession } from "@/lib/auth/session";
import { createTraceEvent } from "@/lib/inspector/trace";
import { getExtendedProfile } from "@/lib/profile/store";
import { getMasterSkillsCatalog } from "@/lib/skills/catalog";
import { createAdminClient } from "@/lib/supabase/admin";
import type { ExtendedProfileData, SkillGateSession } from "@/types/auth";
import type { AuditLogRow } from "@/types/database";
import type { DbTraceEvent } from "@/types/inspector";

export interface OverviewSpotlightRound {
  kind: "official_interview" | "official_coding" | "official_quant" | "practice";
  title: string;
  subtitle: string;
  metaLabel: string;
  href: string;
  ctaLabel: string;
  detailsHref: string;
}

export interface OverviewDashboardData {
  session: SkillGateSession | null;
  extendedProfile: ExtendedProfileData | null;
  greeting: string;
  skillsDone: number;
  skillsTotal: number;
  skillsVerifiedCount: number;
  interviewsCount: number;
  upcomingRoundsCount: number;
  applicationsCount: number;
  inProgressAppsCount: number;
  openInternshipsCount: number;
  overallReadinessPct: number;
  technicalPct: number;
  technicalNumerator: number;
  technicalDenominator: number;
  communicationPct: number;
  communicationNumerator: number;
  communicationDenominator: number;
  pipeline: {
    applied: number;
    screening: number;
    interview: number;
    offered: number;
    accepted: number;
  };
  spotlight: OverviewSpotlightRound;
  timeline: AuditLogRow[];
  initialTrace: DbTraceEvent[];
}

export async function loadOverviewDashboardData(): Promise<OverviewDashboardData> {
  const session = await getActiveSession();
  const initialTrace: DbTraceEvent[] = [];
  const admin = createAdminClient();

  const isStudent = session?.role === "student";
  const studentId = isStudent ? session.userId : null;

  const [
    masterSkillsCatalog,
    openInternshipsRes,
    appsRes,
    mockSessionsRes,
    studentSkillsRes,
    feedRes,
    auditRes,
    extendedProfile,
  ] = await Promise.all([
    getMasterSkillsCatalog(),
    admin
      .from("internships")
      .select("internship_id, title, companies(company_name)")
      .eq("status", "Open"),
    studentId
      ? admin
          .from("applications")
          .select(
            "application_id, status, match_score, applied_at, internships(title, companies(company_name))"
          )
          .eq("student_id", studentId)
          .order("applied_at", { ascending: false })
      : admin
          .from("applications")
          .select(
            "application_id, status, match_score, applied_at, internships(title, companies(company_name))"
          )
          .order("applied_at", { ascending: false }),
    studentId
      ? admin
          .from("mock_interview_sessions")
          .select(
            "session_id, technical_score, communication_score, overall_score, target_role, created_at"
          )
          .eq("student_id", studentId)
          .order("created_at", { ascending: false })
      : admin
          .from("mock_interview_sessions")
          .select(
            "session_id, technical_score, communication_score, overall_score, target_role, created_at"
          )
          .order("created_at", { ascending: false }),
    studentId
      ? admin
          .from("student_skills")
          .select("skill_id, proficiency, is_verified")
          .eq("student_id", studentId)
      : admin.from("student_skills").select("skill_id, proficiency, is_verified"),
    studentId
      ? admin
          .from("v_student_internship_feed")
          .select("match_score, hard_cutoff_failure")
          .eq("student_id", studentId)
      : Promise.resolve({ data: [] as Array<{ match_score: number | null; hard_cutoff_failure: string | null }> }),
    admin
      .from("audit_logs")
      .select("*")
      .order("changed_at", { ascending: false })
      .limit(4),
    session ? getExtendedProfile(session.userId) : Promise.resolve(null),
  ]);

  const masterSkillsCount = masterSkillsCatalog.length;
  const openInternships = openInternshipsRes.data ?? [];
  const apps = appsRes.data ?? [];
  const mockSessions = mockSessionsRes.data ?? [];
  const studentSkills = studentSkillsRes.data ?? [];
  const feedRows = feedRes.data ?? [];
  const timeline = auditRes.data ?? [];

  const skillsVerifiedCount = studentSkills.filter((s) => s.is_verified).length;
  const skillsDone = studentSkills.length;
  const skillsTotal = Math.max(masterSkillsCount, skillsDone, 1);

  const pipeline = {
    applied: apps.length,
    screening: apps.filter(
      (a) =>
        a.status === "Shortlisted" ||
        a.status === "Quant_Round" ||
        a.status === "Waitlisted"
    ).length,
    interview: apps.filter(
      (a) =>
        a.status === "Coding_Round" ||
        a.status === "Mock_Interview" ||
        a.status === "Recruiter_Ready"
    ).length,
    offered: apps.filter((a) => a.status === "Offered").length,
    accepted: apps.filter((a) => a.status === "Accepted").length,
  };

  const upcomingRoundsCount = apps.filter(
    (a) =>
      a.status === "Quant_Round" ||
      a.status === "Coding_Round" ||
      a.status === "Mock_Interview"
  ).length;

  const inProgressAppsCount = apps.filter(
    (a) =>
      a.status !== "Auto_Rejected" &&
      a.status !== "Rejected" &&
      a.status !== "Rejected_Quant" &&
      a.status !== "Rejected_Coding" &&
      a.status !== "Rejected_Mock" &&
      a.status !== "Accepted"
  ).length;

  // Derive readiness percentages directly from live DB rows
  const eligibleMatches = feedRows
    .filter((f) => !f.hard_cutoff_failure && (f.match_score ?? 0) > 0)
    .map((f) => Number(f.match_score ?? 0));

  const avgFeedMatch =
    eligibleMatches.length > 0
      ? Math.round(
          eligibleMatches.reduce((a, b) => a + b, 0) / eligibleMatches.length
        )
      : null;

  const skillRatioPct = Math.min(
    100,
    Math.round((skillsDone / skillsTotal) * 100)
  );

  const scoredTechs = mockSessions
    .map((m) => m.technical_score)
    .filter((n): n is number => typeof n === "number");
  const scoredComms = mockSessions
    .map((m) => m.communication_score)
    .filter((n): n is number => typeof n === "number");

  const technicalPct =
    scoredTechs.length > 0
      ? Math.round(scoredTechs.reduce((a, b) => a + b, 0) / scoredTechs.length)
      : avgFeedMatch ?? skillRatioPct;

  const communicationPct =
    scoredComms.length > 0
      ? Math.round(scoredComms.reduce((a, b) => a + b, 0) / scoredComms.length)
      : Math.min(100, Math.round((skillsVerifiedCount / Math.max(1, skillsDone)) * 100));

  const overallReadinessPct =
    mockSessions.length > 0 && typeof mockSessions[0]?.overall_score === "number"
      ? Math.round(mockSessions[0].overall_score)
      : avgFeedMatch ?? Math.round((technicalPct + communicationPct) / 2);

  // Pick spotlight round or practice prompt
  const nextMockApp = apps.find((a) => a.status === "Mock_Interview");
  const nextCodingApp = apps.find((a) => a.status === "Coding_Round");
  const nextQuantApp = apps.find((a) => a.status === "Quant_Round");
  const activeSpot = nextMockApp ?? nextCodingApp ?? nextQuantApp ?? null;

  let spotlight: OverviewSpotlightRound = {
    kind: "practice",
    title: openInternships[0]?.title ?? "Technical Mock Interview",
    subtitle: "Gemini 3.5 Flash Lite • 5 structured questions",
    metaLabel: "On-demand practice session",
    href: "/student/practice",
    ctaLabel: "Join Practice",
    detailsHref: "/student",
  };

  if (activeSpot) {
    const intMeta = Array.isArray(activeSpot.internships)
      ? activeSpot.internships[0]
      : activeSpot.internships;
    const compMeta = intMeta?.companies
      ? Array.isArray(intMeta.companies)
        ? intMeta.companies[0]
        : intMeta.companies
      : null;
    const suffix =
      activeSpot.status === "Mock_Interview"
        ? "interview"
        : activeSpot.status === "Coding_Round"
          ? "coding"
          : "quant";
    const ctaLabel =
      activeSpot.status === "Mock_Interview"
        ? "Join Interview"
        : activeSpot.status === "Coding_Round"
          ? "Open Coding IDE"
          : "Start Quant Round";

    spotlight = {
      kind:
        activeSpot.status === "Mock_Interview"
          ? "official_interview"
          : activeSpot.status === "Coding_Round"
            ? "official_coding"
            : "official_quant",
      title: intMeta?.title ?? "Active Assessment",
      subtitle: compMeta?.company_name ?? "Campus Partner",
      metaLabel: activeSpot.status.replaceAll("_", " "),
      href: `/assessments/${activeSpot.application_id}/${suffix}`,
      ctaLabel,
      detailsHref: "/student",
    };
  }

  initialTrace.push(
    createTraceEvent(
      "TABLE",
      "internships",
      "SELECT",
      `Loaded ${openInternships.length} open internship(s) for overview`
    ),
    createTraceEvent(
      "TABLE",
      "applications",
      "SELECT",
      `Aggregated ${apps.length} pipeline record(s)`
    ),
    createTraceEvent(
      "TABLE",
      "audit_logs",
      "SELECT",
      `Loaded ${timeline.length} latest trigger timeline event(s)`
    )
  );

  const greeting = session
    ? `Welcome back, ${session.displayName.split(" ")[0]}.`
    : "Good morning.";

  return {
    session,
    extendedProfile,
    greeting,
    skillsDone,
    skillsTotal,
    skillsVerifiedCount,
    interviewsCount: mockSessions.length,
    upcomingRoundsCount,
    applicationsCount: apps.length,
    inProgressAppsCount,
    openInternshipsCount: openInternships.length,
    overallReadinessPct,
    technicalPct,
    technicalNumerator: Math.round(technicalPct / 10),
    technicalDenominator: 10,
    communicationPct,
    communicationNumerator: Math.round(communicationPct / 20),
    communicationDenominator: 5,
    pipeline,
    spotlight,
    timeline,
    initialTrace,
  };
}
