"use server";

import { randomUUID } from "crypto";
import { revalidatePath } from "next/cache";
import { getActiveSession } from "@/lib/auth/session";
import { createTraceEvent } from "@/lib/inspector/trace";
import { createAdminClient } from "@/lib/supabase/admin";
import { validateCertificateBuffer } from "@/lib/uploads/validateFile";
import type { ApplicationRow, CertificationRow, Json } from "@/types/database";
import type { DbTraceEvent } from "@/types/inspector";

export interface StudentActionResponse<T = undefined> {
  ok: boolean;
  data?: T;
  error?: string;
  dbTrace: DbTraceEvent[];
}

async function requireStudentSession(dbTrace: DbTraceEvent[]): Promise<string> {
  const session = await getActiveSession();
  if (!session || session.role !== "student") {
    dbTrace.push(
      createTraceEvent(
        "AUTH",
        "skillgate_session",
        "DENY",
        "Student session required to perform this action"
      )
    );
    throw new Error("Please switch to or sign in as a Student first.");
  }
  return session.userId;
}

export async function updateStudentProfileAction(input: {
  department: string;
  semester: number;
  cgpa: number;
  active_backlogs: number;
}): Promise<StudentActionResponse> {
  const dbTrace: DbTraceEvent[] = [];

  try {
    const studentId = await requireStudentSession(dbTrace);
    const department = input.department.trim().toUpperCase();
    const semester = Number(input.semester);
    const cgpa = Number(input.cgpa);
    const activeBacklogs = Number(input.active_backlogs);

    if (!department) {
      return { ok: false, error: "Department is required.", dbTrace };
    }
    if (!Number.isInteger(semester) || semester < 1 || semester > 8) {
      return { ok: false, error: "Semester must be between 1 and 8.", dbTrace };
    }
    if (Number.isNaN(cgpa) || cgpa < 0 || cgpa > 10) {
      return { ok: false, error: "CGPA must be between 0.00 and 10.00.", dbTrace };
    }
    if (!Number.isInteger(activeBacklogs) || activeBacklogs < 0) {
      return {
        ok: false,
        error: "Active backlogs must be 0 or greater.",
        dbTrace,
      };
    }

    const admin = createAdminClient();
    const { error } = await admin
      .from("students")
      .update({
        department,
        semester,
        cgpa,
        active_backlogs: activeBacklogs,
      })
      .eq("student_id", studentId);

    if (error) {
      return { ok: false, error: error.message, dbTrace };
    }

    dbTrace.push(
      createTraceEvent(
        "TABLE",
        "students",
        "UPDATE",
        `Updated academic profile (${department}, Sem ${semester}, CGPA ${cgpa}, Backlogs ${activeBacklogs})`
      ),
      createTraceEvent(
        "VIEW",
        "v_student_internship_feed",
        "REFRESH",
        "Re-queried live eligibility & match scores from PostgreSQL view"
      )
    );

    revalidatePath("/student");
    return { ok: true, dbTrace };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : "Failed to update profile.",
      dbTrace,
    };
  }
}

export async function upsertStudentSkillAction(input: {
  skill_id: number;
  proficiency: number;
}): Promise<StudentActionResponse> {
  const dbTrace: DbTraceEvent[] = [];

  try {
    const studentId = await requireStudentSession(dbTrace);
    const skillId = Number(input.skill_id);
    const proficiency = Number(input.proficiency);

    if (!Number.isInteger(skillId) || skillId <= 0) {
      return { ok: false, error: "Select a valid skill.", dbTrace };
    }
    if (!Number.isInteger(proficiency) || proficiency < 1 || proficiency > 5) {
      return {
        ok: false,
        error: "Proficiency must be between 1 and 5.",
        dbTrace,
      };
    }

    const admin = createAdminClient();
    const { data: existing } = await admin
      .from("student_skills")
      .select("is_verified")
      .eq("student_id", studentId)
      .eq("skill_id", skillId)
      .maybeSingle();

    const { error } = await admin.from("student_skills").upsert(
      {
        student_id: studentId,
        skill_id: skillId,
        proficiency,
        is_verified: existing?.is_verified ?? false,
      },
      { onConflict: "student_id,skill_id" }
    );

    if (error) {
      return { ok: false, error: error.message, dbTrace };
    }

    dbTrace.push(
      createTraceEvent(
        "TABLE",
        "student_skills",
        existing ? "UPDATE" : "INSERT",
        `${existing ? "Updated" : "Added"} skill #${skillId} at proficiency ${proficiency}/5`
      ),
      createTraceEvent(
        "VIEW",
        "v_student_internship_feed",
        "REFRESH",
        "PostgreSQL view recalculated match scores & missing skills"
      )
    );

    revalidatePath("/student");
    return { ok: true, dbTrace };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : "Failed to save skill.",
      dbTrace,
    };
  }
}

export async function addSimulatedSkillsAction(
  skills: { skill_id: number; proficiency: number }[]
): Promise<StudentActionResponse> {
  const dbTrace: DbTraceEvent[] = [];

  try {
    const studentId = await requireStudentSession(dbTrace);
    if (skills.length === 0) {
      return { ok: false, error: "Select at least one skill to add.", dbTrace };
    }

    const admin = createAdminClient();
    const rows = skills.map((s) => ({
      student_id: studentId,
      skill_id: s.skill_id,
      proficiency: Math.min(5, Math.max(1, Math.round(s.proficiency))),
      is_verified: false,
    }));

    const { error } = await admin
      .from("student_skills")
      .upsert(rows, { onConflict: "student_id,skill_id" });

    if (error) {
      return { ok: false, error: error.message, dbTrace };
    }

    dbTrace.push(
      createTraceEvent(
        "TABLE",
        "student_skills",
        "UPSERT",
        `Added ${rows.length} simulated skill(s) to student profile`
      ),
      createTraceEvent(
        "VIEW",
        "v_student_internship_feed",
        "REFRESH",
        "PostgreSQL view recalculated match percentages"
      )
    );

    revalidatePath("/student");
    return { ok: true, dbTrace };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : "Failed to add skills.",
      dbTrace,
    };
  }
}

export async function removeStudentSkillAction(
  skillId: number
): Promise<StudentActionResponse> {
  const dbTrace: DbTraceEvent[] = [];

  try {
    const studentId = await requireStudentSession(dbTrace);
    const admin = createAdminClient();

    const { error } = await admin
      .from("student_skills")
      .delete()
      .eq("student_id", studentId)
      .eq("skill_id", skillId);

    if (error) {
      return { ok: false, error: error.message, dbTrace };
    }

    dbTrace.push(
      createTraceEvent(
        "TABLE",
        "student_skills",
        "DELETE",
        `Removed skill #${skillId} from student profile`
      ),
      createTraceEvent(
        "VIEW",
        "v_student_internship_feed",
        "REFRESH",
        "PostgreSQL view recalculated match percentages"
      )
    );

    revalidatePath("/student");
    return { ok: true, dbTrace };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : "Failed to remove skill.",
      dbTrace,
    };
  }
}

/**
 * Inserts ONLY (student_id, internship_id) into applications and reads back
 * the PostgreSQL trigger-computed verdict (match_score, match_tier, status, rejection_reason).
 */
export async function applyToInternshipAction(
  internshipId: string
): Promise<StudentActionResponse<ApplicationRow>> {
  const dbTrace: DbTraceEvent[] = [];

  try {
    const studentId = await requireStudentSession(dbTrace);
    const admin = createAdminClient();

    const { data: inserted, error } = await admin
      .from("applications")
      .insert({
        student_id: studentId,
        internship_id: internshipId,
      })
      .select("*")
      .single();

    if (error) {
      dbTrace.push(
        createTraceEvent(
          "TABLE",
          "applications",
          "INSERT_FAILED",
          error.message,
          `internship_id=${internshipId}`
        )
      );
      return { ok: false, error: error.message, dbTrace };
    }

    const { data: auditRows } = await admin
      .from("audit_logs")
      .select("action, new_status, notes")
      .eq("record_id", inserted.application_id)
      .order("changed_at", { ascending: false })
      .limit(1);

    const latestAudit = auditRows?.[0];

    dbTrace.push(
      createTraceEvent(
        "TABLE",
        "applications",
        "INSERT",
        `Inserted (student_id, internship_id) only`,
        `application_id=${inserted.application_id}`
      ),
      createTraceEvent(
        "TRIGGER",
        "applications_insert_trigger",
        "BEFORE/AFTER INSERT",
        `Verdict: status=${inserted.status}, match=${inserted.match_score}% (${inserted.match_tier})${
          inserted.rejection_reason ? ` — ${inserted.rejection_reason}` : ""
        }`,
        latestAudit ? `audit=${latestAudit.action}` : undefined
      )
    );

    revalidatePath("/student");
    return { ok: true, data: inserted, dbTrace };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : "Application failed.",
      dbTrace,
    };
  }
}

/**
 * Calls the atomic PostgreSQL RPC `accept_internship_offer` to accept an offered application.
 */
export async function acceptOfferAction(
  applicationId: string
): Promise<StudentActionResponse<Json>> {
  const dbTrace: DbTraceEvent[] = [];

  try {
    await requireStudentSession(dbTrace);
    const admin = createAdminClient();

    const { data, error } = await admin.rpc("accept_internship_offer", {
      p_application_id: applicationId,
    });

    if (error) {
      dbTrace.push(
        createTraceEvent(
          "RPC",
          "accept_internship_offer",
          "ERROR",
          error.message,
          `p_application_id=${applicationId}`
        )
      );
      return { ok: false, error: error.message, dbTrace };
    }

    dbTrace.push(
      createTraceEvent(
        "RPC",
        "accept_internship_offer",
        "EXECUTE",
        `Atomically accepted offer & locked student placement`,
        `p_application_id=${applicationId}`
      ),
      createTraceEvent(
        "TRIGGER",
        "applications / students",
        "UPDATE",
        "Updated application status to Accepted and set students.is_placed = true"
      )
    );

    revalidatePath("/student");
    return { ok: true, data: data ?? null, dbTrace };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : "Failed to accept offer.",
      dbTrace,
    };
  }
}

/**
 * Validates and uploads a certificate PDF/image to Supabase Storage (`certificates` bucket),
 * then inserts a Pending record into `certifications`.
 */
export async function uploadCertificationAction(
  formData: FormData
): Promise<StudentActionResponse<CertificationRow>> {
  const dbTrace: DbTraceEvent[] = [];

  try {
    const studentId = await requireStudentSession(dbTrace);
    const skillId = Number(formData.get("skill_id"));
    const title = String(formData.get("title") ?? "").trim();
    const issuer = String(formData.get("issuer") ?? "").trim();
    const credentialUrlRaw = String(formData.get("credential_url") ?? "").trim();
    const fileEntry = formData.get("file");

    if (!Number.isInteger(skillId) || skillId <= 0) {
      return { ok: false, error: "Please select a valid skill.", dbTrace };
    }
    if (!title) {
      return { ok: false, error: "Certificate title is required.", dbTrace };
    }
    if (!issuer) {
      return { ok: false, error: "Issuing organization is required.", dbTrace };
    }

    let credentialUrl: string | null = null;
    if (credentialUrlRaw) {
      try {
        const parsedUrl = new URL(credentialUrlRaw);
        if (parsedUrl.protocol !== "http:" && parsedUrl.protocol !== "https:") {
          return {
            ok: false,
            error: "Credential URL must start with http:// or https://.",
            dbTrace,
          };
        }
        credentialUrl = parsedUrl.toString();
      } catch {
        return {
          ok: false,
          error: "Please enter a valid credential URL.",
          dbTrace,
        };
      }
    }

    if (!(fileEntry instanceof File)) {
      return {
        ok: false,
        error: "Please attach a certificate PDF or image file.",
        dbTrace,
      };
    }

    const buffer = Buffer.from(await fileEntry.arrayBuffer());
    const validated = validateCertificateBuffer(buffer);
    const storagePath = `${studentId}/${Date.now()}-${randomUUID()}.${validated.ext}`;
    const admin = createAdminClient();

    const { error: uploadError } = await admin.storage
      .from("certificates")
      .upload(storagePath, buffer, {
        contentType: validated.mimeType,
        upsert: false,
      });

    if (uploadError) {
      return {
        ok: false,
        error: `Certificate upload failed: ${uploadError.message}`,
        dbTrace,
      };
    }

    const {
      data: { publicUrl: fileUrl },
    } = admin.storage.from("certificates").getPublicUrl(storagePath);

    const { data: inserted, error: insertError } = await admin
      .from("certifications")
      .insert({
        student_id: studentId,
        skill_id: skillId,
        title,
        issuer,
        file_url: fileUrl,
        credential_url: credentialUrl,
        verification_status: "Pending",
      })
      .select("*")
      .single();

    if (insertError || !inserted) {
      return {
        ok: false,
        error: insertError?.message ?? "Failed to save certification record.",
        dbTrace,
      };
    }

    dbTrace.push(
      createTraceEvent(
        "TABLE",
        "certifications",
        "INSERT",
        `Uploaded "${title}" (${issuer}) for skill #${skillId} with status Pending`,
        `bucket=certificates`
      )
    );

    revalidatePath("/student");
    return { ok: true, data: inserted, dbTrace };
  } catch (err) {
    return {
      ok: false,
      error:
        err instanceof Error ? err.message : "Failed to upload certification.",
      dbTrace,
    };
  }
}
