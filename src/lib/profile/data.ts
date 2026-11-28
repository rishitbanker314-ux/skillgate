import { getActiveSession } from "@/lib/auth/session";
import { createTraceEvent } from "@/lib/inspector/trace";
import { getExtendedProfile } from "@/lib/profile/store";
import { createAdminClient } from "@/lib/supabase/admin";
import type { ExtendedProfileData, SkillGateSession } from "@/types/auth";
import type { CompanyRow, StudentRow } from "@/types/database";
import type { DbTraceEvent } from "@/types/inspector";

export interface ProfilePageData {
  session: SkillGateSession | null;
  student: StudentRow | null;
  company: CompanyRow | null;
  extendedProfile: ExtendedProfileData | null;
  stats: {
    skillsCount: number;
    verifiedSkillsCount: number;
    certificationsCount: number;
    applicationsCount: number;
    openInternshipsCount: number;
    pendingCertificatesCount: number;
  };
  initialTrace: DbTraceEvent[];
}

export async function loadProfilePageData(): Promise<ProfilePageData> {
  const session = await getActiveSession();
  const initialTrace: DbTraceEvent[] = [];

  const emptyStats = {
    skillsCount: 0,
    verifiedSkillsCount: 0,
    certificationsCount: 0,
    applicationsCount: 0,
    openInternshipsCount: 0,
    pendingCertificatesCount: 0,
  };

  if (!session) {
    return {
      session: null,
      student: null,
      company: null,
      extendedProfile: null,
      stats: emptyStats,
      initialTrace,
    };
  }

  const admin = createAdminClient();
  const extendedProfile = await getExtendedProfile(session.userId);

  if (session.role === "student") {
    const [studentRes, skillsRes, certsRes, appsRes] = await Promise.all([
      admin
        .from("students")
        .select("*")
        .eq("student_id", session.userId)
        .maybeSingle(),
      admin
        .from("student_skills")
        .select("skill_id, is_verified")
        .eq("student_id", session.userId),
      admin
        .from("certifications")
        .select("cert_id", { count: "exact", head: true })
        .eq("student_id", session.userId),
      admin
        .from("applications")
        .select("application_id", { count: "exact", head: true })
        .eq("student_id", session.userId),
    ]);

    const skills = skillsRes.data ?? [];
    initialTrace.push(
      createTraceEvent(
        "TABLE",
        "students",
        "SELECT",
        `Loaded student profile for ${studentRes.data?.full_name ?? session.displayName}`,
        `student_id=${session.userId}`
      )
    );

    return {
      session,
      student: studentRes.data ?? null,
      company: null,
      extendedProfile,
      stats: {
        ...emptyStats,
        skillsCount: skills.length,
        verifiedSkillsCount: skills.filter((s) => s.is_verified).length,
        certificationsCount: certsRes.count ?? 0,
        applicationsCount: appsRes.count ?? 0,
      },
      initialTrace,
    };
  }

  if (session.role === "recruiter") {
    const [companyRes, internshipsRes] = await Promise.all([
      admin
        .from("companies")
        .select("*")
        .eq("company_id", session.userId)
        .maybeSingle(),
      admin
        .from("internships")
        .select("internship_id, status")
        .eq("company_id", session.userId),
    ]);

    initialTrace.push(
      createTraceEvent(
        "TABLE",
        "companies",
        "SELECT",
        `Loaded recruiter profile for ${companyRes.data?.company_name ?? session.displayName}`
      )
    );

    return {
      session,
      student: null,
      company: companyRes.data ?? null,
      extendedProfile,
      stats: {
        ...emptyStats,
        openInternshipsCount: (internshipsRes.data ?? []).filter(
          (i) => i.status === "Open"
        ).length,
      },
      initialTrace,
    };
  }

  const [pendingCertsRes, openInternshipsRes] = await Promise.all([
    admin
      .from("certifications")
      .select("cert_id", { count: "exact", head: true })
      .eq("verification_status", "Pending"),
    admin
      .from("internships")
      .select("internship_id", { count: "exact", head: true })
      .eq("status", "Open"),
  ]);

  initialTrace.push(
    createTraceEvent(
      "TABLE",
      "users",
      "SELECT",
      `Loaded Placement Admin profile (${session.email})`
    )
  );

  return {
    session,
    student: null,
    company: null,
    extendedProfile,
    stats: {
      ...emptyStats,
      openInternshipsCount: openInternshipsRes.count ?? 0,
      pendingCertificatesCount: pendingCertsRes.count ?? 0,
    },
    initialTrace,
  };
}
