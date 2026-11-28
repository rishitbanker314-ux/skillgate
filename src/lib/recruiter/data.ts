import { getActiveSession } from "@/lib/auth/session";
import { createTraceEvent } from "@/lib/inspector/trace";
import { createAdminClient } from "@/lib/supabase/admin";
import type { SkillGateSession } from "@/types/auth";
import type {
  CompanyRow,
  InternshipRow,
  RecruiterLeaderboardRow,
  SkillRow,
} from "@/types/database";
import type { DbTraceEvent } from "@/types/inspector";

export interface InternshipWithSkills extends InternshipRow {
  required_skills: {
    skill_id: number;
    skill_name: string;
    is_mandatory: boolean;
    weight: number;
  }[];
}

export interface RecruiterPortalData {
  session: SkillGateSession | null;
  company: CompanyRow | null;
  masterSkills: SkillRow[];
  internships: InternshipWithSkills[];
  leaderboard: RecruiterLeaderboardRow[];
  initialTrace: DbTraceEvent[];
}

export async function loadRecruiterPortalData(): Promise<RecruiterPortalData> {
  const session = await getActiveSession();
  const initialTrace: DbTraceEvent[] = [];

  if (!session || session.role !== "recruiter") {
    return {
      session,
      company: null,
      masterSkills: [],
      internships: [],
      leaderboard: [],
      initialTrace,
    };
  }

  const admin = createAdminClient();
  const companyId = session.userId;

  const [companyRes, skillsRes, internshipsRes, leaderboardRes] =
    await Promise.all([
      admin
        .from("companies")
        .select("*")
        .eq("company_id", companyId)
        .maybeSingle(),
      admin.from("skills").select("*").order("skill_id", { ascending: true }),
      admin
        .from("internships")
        .select("*, internship_skills(skill_id, is_mandatory, weight, skills(skill_name))")
        .eq("company_id", companyId)
        .order("created_at", { ascending: false }),
      admin
        .from("v_recruiter_leaderboard")
        .select("*")
        .eq("company_id", companyId)
        .order("match_score", { ascending: false }),
    ]);

  const company = companyRes.data ?? null;
  const masterSkills = skillsRes.data ?? [];

  const internships: InternshipWithSkills[] = (internshipsRes.data ?? []).map(
    (row) => {
      const skillRows = Array.isArray(row.internship_skills)
        ? row.internship_skills
        : [];
      return {
        internship_id: row.internship_id,
        company_id: row.company_id,
        title: row.title,
        description: row.description,
        min_cgpa: row.min_cgpa,
        max_backlogs: row.max_backlogs,
        allowed_departments: row.allowed_departments,
        min_match_threshold: row.min_match_threshold,
        stipend: row.stipend,
        mode: row.mode,
        deadline: row.deadline,
        status: row.status,
        strict_ai_rejection: row.strict_ai_rejection,
        max_ai_resume_score: row.max_ai_resume_score,
        require_quant: row.require_quant,
        min_quant_pct: row.min_quant_pct,
        require_coding: row.require_coding,
        min_coding_pct: row.min_coding_pct,
        require_mock: row.require_mock,
        min_mock_score: row.min_mock_score,
        created_at: row.created_at,
        required_skills: skillRows.map((s) => {
          const meta = Array.isArray(s.skills) ? s.skills[0] : s.skills;
          return {
            skill_id: s.skill_id,
            skill_name: meta?.skill_name ?? `Skill #${s.skill_id}`,
            is_mandatory: s.is_mandatory,
            weight: s.weight,
          };
        }),
      };
    }
  );

  const leaderboard = leaderboardRes.data ?? [];

  initialTrace.push(
    createTraceEvent(
      "VIEW",
      "v_recruiter_leaderboard",
      "SELECT",
      `Loaded ${leaderboard.length} ranked applicant(s) for ${company?.company_name ?? companyId}`,
      `company_id=${companyId}`
    ),
    createTraceEvent(
      "TABLE",
      "internships / internship_skills / companies",
      "SELECT",
      `Loaded ${internships.length} posted internship(s) and ${masterSkills.length} master skills`
    )
  );

  return {
    session,
    company,
    masterSkills,
    internships,
    leaderboard,
    initialTrace,
  };
}
