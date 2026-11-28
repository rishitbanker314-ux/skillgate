"use server";

import { revalidatePath } from "next/cache";
import { getActiveSession } from "@/lib/auth/session";
import { createTraceEvent } from "@/lib/inspector/trace";
import { createAdminClient } from "@/lib/supabase/admin";
import type { ApplicationStatus, InternshipMode } from "@/types/database";
import type { DbTraceEvent } from "@/types/inspector";

export interface RecruiterActionResponse<T = undefined> {
  ok: boolean;
  data?: T;
  error?: string;
  dbTrace: DbTraceEvent[];
}

export interface CreateInternshipInput {
  title: string;
  description: string;
  stipend: number;
  mode: InternshipMode;
  deadline: string;
  min_cgpa: number;
  max_backlogs: number;
  allowed_departments: string[];
  min_match_threshold: number;
  strict_ai_rejection: boolean;
  max_ai_resume_score: number;
  require_quant: boolean;
  min_quant_pct: number;
  require_coding: boolean;
  min_coding_pct: number;
  require_mock: boolean;
  min_mock_score: number;
  skills: {
    skill_id: number;
    is_mandatory: boolean;
    weight: number;
  }[];
}

async function requireRecruiterSession(
  dbTrace: DbTraceEvent[]
): Promise<string> {
  const session = await getActiveSession();
  if (!session || session.role !== "recruiter") {
    dbTrace.push(
      createTraceEvent(
        "AUTH",
        "skillgate_session",
        "DENY",
        "Recruiter session required to perform this action"
      )
    );
    throw new Error("Please switch to or sign in as a Recruiter first.");
  }
  return session.userId;
}

export async function createInternshipAction(
  input: CreateInternshipInput
): Promise<RecruiterActionResponse<{ internship_id: string }>> {
  const dbTrace: DbTraceEvent[] = [];

  try {
    const companyId = await requireRecruiterSession(dbTrace);
    const title = input.title.trim();
    const description = input.description.trim();

    if (!title) {
      return { ok: false, error: "Internship title is required.", dbTrace };
    }
    if (!input.deadline) {
      return { ok: false, error: "Application deadline is required.", dbTrace };
    }
    if (input.allowed_departments.length === 0) {
      return {
        ok: false,
        error: "Select at least one allowed department.",
        dbTrace,
      };
    }
    if (input.skills.length === 0) {
      return {
        ok: false,
        error: "Select at least one required or weighted skill.",
        dbTrace,
      };
    }

    const admin = createAdminClient();
    const { data: insertedInternship, error: internshipErr } = await admin
      .from("internships")
      .insert({
        company_id: companyId,
        title,
        description: description || null,
        stipend: Math.max(0, Math.round(Number(input.stipend) || 0)),
        mode: input.mode,
        deadline: input.deadline,
        min_cgpa: Math.min(10, Math.max(0, Number(input.min_cgpa))),
        max_backlogs: Math.max(0, Math.round(Number(input.max_backlogs))),
        allowed_departments: input.allowed_departments,
        min_match_threshold: Math.min(
          100,
          Math.max(0, Number(input.min_match_threshold))
        ),
        strict_ai_rejection: Boolean(input.strict_ai_rejection),
        max_ai_resume_score: Math.min(
          100,
          Math.max(0, Math.round(Number(input.max_ai_resume_score)))
        ),
        require_quant: Boolean(input.require_quant),
        min_quant_pct: Math.min(100, Math.max(0, Number(input.min_quant_pct))),
        require_coding: Boolean(input.require_coding),
        min_coding_pct: Math.min(
          100,
          Math.max(0, Number(input.min_coding_pct))
        ),
        require_mock: Boolean(input.require_mock),
        min_mock_score: Math.min(
          100,
          Math.max(0, Number(input.min_mock_score))
        ),
        status: "Open",
      })
      .select("internship_id")
      .single();

    if (internshipErr || !insertedInternship) {
      return {
        ok: false,
        error: internshipErr?.message ?? "Failed to post internship.",
        dbTrace,
      };
    }

    const skillRows = input.skills.map((s) => ({
      internship_id: insertedInternship.internship_id,
      skill_id: s.skill_id,
      is_mandatory: Boolean(s.is_mandatory),
      weight: Math.min(10, Math.max(1, Math.round(Number(s.weight) || 5))),
    }));

    const { error: skillsErr } = await admin
      .from("internship_skills")
      .insert(skillRows);

    if (skillsErr) {
      return {
        ok: false,
        error: `Internship created, but saving skills failed: ${skillsErr.message}`,
        dbTrace,
      };
    }

    dbTrace.push(
      createTraceEvent(
        "TABLE",
        "internships",
        "INSERT",
        `Posted "${title}" (CGPA ≥ ${input.min_cgpa}, strictAI=${input.strict_ai_rejection})`,
        `internship_id=${insertedInternship.internship_id}`
      ),
      createTraceEvent(
        "TABLE",
        "internship_skills",
        "INSERT",
        `Attached ${skillRows.length} weighted skill rule(s)`
      ),
      createTraceEvent(
        "VIEW",
        "v_student_internship_feed",
        "REFRESH",
        "New internship is immediately live in Student Feeds"
      )
    );

    revalidatePath("/recruiter");
    revalidatePath("/student");
    revalidatePath("/admin");
    return {
      ok: true,
      data: { internship_id: insertedInternship.internship_id },
      dbTrace,
    };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : "Failed to post internship.",
      dbTrace,
    };
  }
}

export async function updateApplicationStatusAction(
  applicationId: string,
  nextStatus: Extract<ApplicationStatus, "Mock_Interview" | "Offered" | "Rejected">
): Promise<RecruiterActionResponse> {
  const dbTrace: DbTraceEvent[] = [];

  try {
    const companyId = await requireRecruiterSession(dbTrace);
    const admin = createAdminClient();

    const { data: appRow, error: lookupErr } = await admin
      .from("applications")
      .select("application_id, status, internships!inner(company_id, title)")
      .eq("application_id", applicationId)
      .maybeSingle();

    if (lookupErr || !appRow) {
      return {
        ok: false,
        error: lookupErr?.message ?? "Application not found.",
        dbTrace,
      };
    }

    const internship = Array.isArray(appRow.internships)
      ? appRow.internships[0]
      : appRow.internships;

    if (internship?.company_id !== companyId) {
      return {
        ok: false,
        error: "You do not own the internship for this application.",
        dbTrace,
      };
    }

    const updatePayload: {
      status: ApplicationStatus;
      rejection_reason?: string | null;
    } = {
      status: nextStatus,
    };
    if (nextStatus === "Rejected") {
      updatePayload.rejection_reason = "Rejected after recruiter evaluation";
    }

    const { error: updateErr } = await admin
      .from("applications")
      .update(updatePayload)
      .eq("application_id", applicationId);

    if (updateErr) {
      return { ok: false, error: updateErr.message, dbTrace };
    }

    dbTrace.push(
      createTraceEvent(
        "TABLE",
        "applications",
        "UPDATE",
        `Updated status: ${appRow.status} → ${nextStatus}`,
        `application_id=${applicationId}`
      ),
      createTraceEvent(
        "TRIGGER",
        "applications_audit_trigger",
        "AFTER UPDATE",
        `Recorded status transition in audit_logs`
      ),
      createTraceEvent(
        "VIEW",
        "v_recruiter_leaderboard",
        "REFRESH",
        "Refreshed recruiter leaderboard buckets"
      )
    );

    revalidatePath("/recruiter");
    revalidatePath("/student");
    revalidatePath("/admin");
    return { ok: true, dbTrace };
  } catch (err) {
    return {
      ok: false,
      error:
        err instanceof Error ? err.message : "Failed to update application.",
      dbTrace,
    };
  }
}
