"use server";

import { revalidatePath } from "next/cache";
import { getActiveSession } from "@/lib/auth/session";
import { createTraceEvent } from "@/lib/inspector/trace";
import { createAdminClient } from "@/lib/supabase/admin";
import type { DbTraceEvent } from "@/types/inspector";

export interface AdminActionResponse {
  ok: boolean;
  error?: string;
  triggerSummary?: string;
  dbTrace: DbTraceEvent[];
}

export async function reviewCertificationAction(
  certId: string,
  decision: "Verified" | "Rejected"
): Promise<AdminActionResponse> {
  const dbTrace: DbTraceEvent[] = [];

  try {
    const session = await getActiveSession();
    if (!session || session.role !== "admin") {
      dbTrace.push(
        createTraceEvent(
          "AUTH",
          "skillgate_session",
          "DENY",
          "Placement Admin session required to verify certificates"
        )
      );
      return {
        ok: false,
        error: "Please switch to or sign in as Placement Admin first.",
        dbTrace,
      };
    }

    const admin = createAdminClient();
    const { data: updatedCert, error } = await admin
      .from("certifications")
      .update({
        verification_status: decision,
        verified_at: new Date().toISOString(),
      })
      .eq("cert_id", certId)
      .select("cert_id, student_id, skill_id, title, verification_status")
      .single();

    if (error || !updatedCert) {
      return {
        ok: false,
        error: error?.message ?? "Failed to update certification.",
        dbTrace,
      };
    }

    let triggerSummary = `Updated certification "${updatedCert.title}" to ${decision}.`;

    if (decision === "Verified") {
      const { data: verifiedSkill } = await admin
        .from("student_skills")
        .select("is_verified")
        .eq("student_id", updatedCert.student_id)
        .eq("skill_id", updatedCert.skill_id)
        .maybeSingle();

      triggerSummary = `trg_cert_verify_skill executed: student_skills(skill_id=${updatedCert.skill_id}).is_verified = ${Boolean(verifiedSkill?.is_verified)}.`;

      dbTrace.push(
        createTraceEvent(
          "TABLE",
          "certifications",
          "UPDATE",
          `Set verification_status = 'Verified' for "${updatedCert.title}"`,
          `cert_id=${certId}`
        ),
        createTraceEvent(
          "TRIGGER",
          "trg_cert_verify_skill",
          "AFTER UPDATE",
          triggerSummary
        ),
        createTraceEvent(
          "VIEW",
          "v_campus_skill_gap / v_student_internship_feed",
          "REFRESH",
          "Verified skill supply & +10% student match boost updated"
        )
      );
    } else {
      dbTrace.push(
        createTraceEvent(
          "TABLE",
          "certifications",
          "UPDATE",
          `Rejected certification "${updatedCert.title}"`,
          `cert_id=${certId}`
        )
      );
    }

    revalidatePath("/admin");
    revalidatePath("/student");
    revalidatePath("/recruiter");
    return { ok: true, triggerSummary, dbTrace };
  } catch (err) {
    return {
      ok: false,
      error:
        err instanceof Error ? err.message : "Failed to review certification.",
      dbTrace,
    };
  }
}
