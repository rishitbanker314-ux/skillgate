import { getActiveSession } from "@/lib/auth/session";
import { createTraceEvent } from "@/lib/inspector/trace";
import { getExtendedProfile } from "@/lib/profile/store";
import { createAdminClient } from "@/lib/supabase/admin";
import type { ExtendedProfileData, SkillGateSession } from "@/types/auth";
import type {
  ApplicationRow,
  AssessmentAttemptRow,
  CertificationRow,
  ResumeScanRow,
  SkillRow,
  StudentInternshipFeedRow,
  StudentRow,
  StudentSkillRow,
} from "@/types/database";
import type { DbTraceEvent } from "@/types/inspector";

export interface StudentSkillWithMeta extends StudentSkillRow {
  skill_name: string;
  category: string;
}

export interface StudentCertificationWithMeta extends CertificationRow {
  skill_name: string;
  category: string;
}

export interface StudentApplicationDetail extends ApplicationRow {
  internship_title: string;
  company_name: string;
  location: string;
  mode: string;
  stipend: number;
  deadline: string;
  require_quant: boolean;
  require_coding: boolean;
  require_mock: boolean;
  attempts: Pick<
    AssessmentAttemptRow,
    "attempt_id" | "round_type" | "score_pct" | "passed" | "completed_at"
  >[];
}

export interface StudentPortalData {
  session: SkillGateSession | null;
  student: StudentRow | null;
  extendedProfile: ExtendedProfileData | null;
  masterSkills: SkillRow[];
  studentSkills: StudentSkillWithMeta[];
  certifications: StudentCertificationWithMeta[];
  resumeScans: ResumeScanRow[];
  feed: StudentInternshipFeedRow[];
  applications: StudentApplicationDetail[];
  initialTrace: DbTraceEvent[];
}

export async function loadStudentPortalData(): Promise<StudentPortalData> {
  const session = await getActiveSession();
  const initialTrace: DbTraceEvent[] = [];

  if (!session || session.role !== "student") {
    return {
      session,
      student: null,
      extendedProfile: null,
      masterSkills: [],
      studentSkills: [],
      certifications: [],
      resumeScans: [],
      feed: [],
      applications: [],
      initialTrace,
    };
  }

  const admin = createAdminClient();
  const studentId = session.userId;

  const [
    studentRes,
    skillsRes,
    studentSkillsRes,
    certsRes,
    scansRes,
    feedRes,
    applicationsRes,
    extendedProfile,
  ] = await Promise.all([
    admin.from("students").select("*").eq("student_id", studentId).maybeSingle(),
    admin.from("skills").select("*").order("skill_id", { ascending: true }),
    admin
      .from("student_skills")
      .select("student_id, skill_id, proficiency, is_verified, skills(skill_name, category)")
      .eq("student_id", studentId),
    admin
      .from("certifications")
      .select("*, skills(skill_name, category)")
      .eq("student_id", studentId)
      .order("uploaded_at", { ascending: false }),
    admin
      .from("resume_scans")
      .select("*")
      .eq("student_id", studentId)
      .order("scanned_at", { ascending: false }),
    admin
      .from("v_student_internship_feed")
      .select("*")
      .eq("student_id", studentId)
      .order("match_score", { ascending: false }),
    admin
      .from("applications")
      .select(
        "*, internships(title, mode, stipend, deadline, require_quant, require_coding, require_mock, companies(company_name, location)), assessment_attempts(attempt_id, round_type, score_pct, passed, completed_at)"
      )
      .eq("student_id", studentId)
      .order("applied_at", { ascending: false }),
    getExtendedProfile(studentId),
  ]);

  const student = studentRes.data ?? null;
  const masterSkills = skillsRes.data ?? [];

  const studentSkills: StudentSkillWithMeta[] = (studentSkillsRes.data ?? []).map(
    (row) => {
      const skillMeta = Array.isArray(row.skills) ? row.skills[0] : row.skills;
      return {
        student_id: row.student_id,
        skill_id: row.skill_id,
        proficiency: row.proficiency,
        is_verified: row.is_verified,
        skill_name: skillMeta?.skill_name ?? `Skill #${row.skill_id}`,
        category: skillMeta?.category ?? "General",
      };
    }
  );

  const certifications: StudentCertificationWithMeta[] = (
    certsRes.data ?? []
  ).map((row) => {
    const skillMeta = Array.isArray(row.skills) ? row.skills[0] : row.skills;
    return {
      cert_id: row.cert_id,
      student_id: row.student_id,
      skill_id: row.skill_id,
      title: row.title,
      issuer: row.issuer,
      file_url: row.file_url,
      credential_url: row.credential_url,
      verification_status: row.verification_status,
      uploaded_at: row.uploaded_at,
      verified_at: row.verified_at,
      skill_name: skillMeta?.skill_name ?? `Skill #${row.skill_id}`,
      category: skillMeta?.category ?? "General",
    };
  });

  const resumeScans = scansRes.data ?? [];
  const feed = feedRes.data ?? [];

  const applications: StudentApplicationDetail[] = (
    applicationsRes.data ?? []
  ).map((row) => {
    const internship = Array.isArray(row.internships)
      ? row.internships[0]
      : row.internships;
    const company = internship?.companies
      ? Array.isArray(internship.companies)
        ? internship.companies[0]
        : internship.companies
      : null;

    return {
      application_id: row.application_id,
      student_id: row.student_id,
      internship_id: row.internship_id,
      match_score: row.match_score,
      match_tier: row.match_tier,
      status: row.status,
      rejection_reason: row.rejection_reason,
      applied_at: row.applied_at,
      internship_title: internship?.title ?? "Internship",
      company_name: company?.company_name ?? "Partner Company",
      location: company?.location ?? "Remote",
      mode: internship?.mode ?? "Hybrid",
      stipend: internship?.stipend ?? 0,
      deadline: internship?.deadline ?? "",
      require_quant: internship?.require_quant ?? false,
      require_coding: internship?.require_coding ?? false,
      require_mock: internship?.require_mock ?? false,
      attempts: row.assessment_attempts ?? [],
    };
  });

  initialTrace.push(
    createTraceEvent(
      "VIEW",
      "v_student_internship_feed",
      "SELECT",
      `Loaded ${feed.length} pre-evaluated internships for ${student?.full_name ?? studentId}`,
      `student_id=${studentId}`
    ),
    createTraceEvent(
      "TABLE",
      "students / student_skills / skills",
      "SELECT",
      `Loaded profile (${student?.department ?? "—"}, CGPA ${student?.cgpa ?? "—"}) and ${studentSkills.length} student skills`
    ),
    createTraceEvent(
      "TABLE",
      "certifications / resume_scans",
      "SELECT",
      `Loaded ${certifications.length} certificates and ${resumeScans.length} resume AI scan(s)`
    ),
    createTraceEvent(
      "TABLE",
      "applications",
      "SELECT",
      `Loaded ${applications.length} submitted applications`
    )
  );

  return {
    session,
    student,
    extendedProfile,
    masterSkills,
    studentSkills,
    certifications,
    resumeScans,
    feed,
    applications,
    initialTrace,
  };
}
