"use server";

import { revalidatePath } from "next/cache";
import { cookies } from "next/headers";
import { getActiveSession, SESSION_COOKIE_NAME } from "@/lib/auth/session";
import { createTraceEvent } from "@/lib/inspector/trace";
import {
  normalizeProfileUrl,
  saveExtendedProfile,
  syncAuthUserMetadata,
} from "@/lib/profile/store";
import { createAdminClient } from "@/lib/supabase/admin";
import type { ExtendedProfileData } from "@/types/auth";
import type { DbTraceEvent } from "@/types/inspector";

export interface SaveProfileInput {
  fullName: string;
  enrollmentNo?: string;
  department?: string;
  semester?: number;
  cgpa?: number;
  activeBacklogs?: number;
  companyName?: string;
  industry?: string;
  location?: string;
  website?: string;
  designation?: string;
  officeOrDepartment?: string;
  phone?: string;
  headline?: string;
  bio?: string;
  githubUrl?: string;
  linkedinUrl?: string;
  portfolioUrl?: string;
}

export interface SaveProfileResult {
  ok: boolean;
  profile?: ExtendedProfileData;
  error?: string;
  dbTrace: DbTraceEvent[];
}

export async function saveProfileAction(
  input: SaveProfileInput
): Promise<SaveProfileResult> {
  const dbTrace: DbTraceEvent[] = [];

  try {
    const session = await getActiveSession();
    if (!session) {
      return {
        ok: false,
        error: "Please sign in first to save your profile.",
        dbTrace,
      };
    }

    const fullName = input.fullName.trim();
    if (fullName.length < 2) {
      return {
        ok: false,
        error: "Full name must be at least 2 characters.",
        dbTrace,
      };
    }

    const githubUrl = normalizeProfileUrl(input.githubUrl, "github");
    const linkedinUrl = normalizeProfileUrl(input.linkedinUrl, "linkedin");
    const portfolioUrl = normalizeProfileUrl(input.portfolioUrl);
    const website = normalizeProfileUrl(input.website);

    const admin = createAdminClient();

    if (session.role === "student") {
      const enrollmentNo = (input.enrollmentNo ?? "").trim().toUpperCase();
      const department = (input.department ?? "").trim().toUpperCase();
      const semester = Number(input.semester);
      const cgpa = Number(input.cgpa);
      const activeBacklogs = Number(input.activeBacklogs ?? 0);

      if (enrollmentNo.length < 3) {
        return {
          ok: false,
          error: "Enrollment number is required.",
          dbTrace,
        };
      }
      if (!department) {
        return { ok: false, error: "Department is required.", dbTrace };
      }
      if (!Number.isInteger(semester) || semester < 1 || semester > 8) {
        return {
          ok: false,
          error: "Semester must be between 1 and 8.",
          dbTrace,
        };
      }
      if (Number.isNaN(cgpa) || cgpa < 0 || cgpa > 10) {
        return {
          ok: false,
          error: "CGPA must be between 0.00 and 10.00.",
          dbTrace,
        };
      }
      if (
        !Number.isInteger(activeBacklogs) ||
        activeBacklogs < 0 ||
        activeBacklogs > 20
      ) {
        return {
          ok: false,
          error: "Active backlogs must be between 0 and 20.",
          dbTrace,
        };
      }

      const { data: existingStudent } = await admin
        .from("students")
        .select("student_id")
        .eq("student_id", session.userId)
        .maybeSingle();

      if (existingStudent) {
        const { error } = await admin
          .from("students")
          .update({
            full_name: fullName,
            enrollment_no: enrollmentNo,
            department,
            semester,
            cgpa: Number(cgpa.toFixed(2)),
            active_backlogs: activeBacklogs,
          })
          .eq("student_id", session.userId);

        if (error) {
          return { ok: false, error: error.message, dbTrace };
        }
      } else {
        const { error } = await admin.from("students").insert({
          student_id: session.userId,
          full_name: fullName,
          enrollment_no: enrollmentNo,
          department,
          semester,
          cgpa: Number(cgpa.toFixed(2)),
          active_backlogs: activeBacklogs,
          is_placed: false,
          is_cgpa_verified: false,
        });

        if (error) {
          return { ok: false, error: error.message, dbTrace };
        }
      }

      dbTrace.push(
        createTraceEvent(
          "TABLE",
          "students",
          "UPDATE",
          `Saved student record for ${fullName} (${enrollmentNo}, ${department}, Sem ${semester}, CGPA ${cgpa})`
        )
      );
    }

    if (session.role === "recruiter") {
      const companyName = (input.companyName ?? "").trim();
      const industry = (input.industry ?? "").trim();
      const location = (input.location ?? "").trim();

      if (companyName && industry && location) {
        const { error } = await admin
          .from("companies")
          .update({
            company_name: companyName,
            industry,
            location,
            website: website || null,
          })
          .eq("company_id", session.userId);

        if (error) {
          return { ok: false, error: error.message, dbTrace };
        }

        dbTrace.push(
          createTraceEvent(
            "TABLE",
            "companies",
            "UPDATE",
            `Updated recruiter organization ${companyName}`
          )
        );
      }
    }

    const stored = await saveExtendedProfile(session.userId, {
      fullName,
      avatarUrl: session.avatarUrl ?? undefined,
      designation: (input.designation ?? "").trim() || undefined,
      officeOrDepartment: (input.officeOrDepartment ?? "").trim() || undefined,
      phone: (input.phone ?? "").trim() || undefined,
      headline: (input.headline ?? "").trim() || undefined,
      bio: (input.bio ?? "").trim() || undefined,
      githubUrl: githubUrl || undefined,
      linkedinUrl: linkedinUrl || undefined,
      portfolioUrl: portfolioUrl || undefined,
    });

    await syncAuthUserMetadata(session.userId, {
      full_name: fullName,
      github_url: githubUrl || undefined,
      linkedin_url: linkedinUrl || undefined,
    });

    if (session.authMode !== "supabase") {
      const cookieStore = await cookies();
      const updatedSubtitle =
        session.role === "student"
          ? `${(input.department ?? "ICT").trim().toUpperCase()} • Sem ${Number(input.semester ?? 6)} • CGPA ${Number(input.cgpa ?? 8).toFixed(2)}`
          : session.role === "recruiter"
            ? `${(input.companyName ?? session.displayName).trim()} • ${(input.industry ?? "").trim()} • ${(input.location ?? "").trim()}`
            : (input.headline ?? "").trim() || session.subtitle;

      cookieStore.set(
        SESSION_COOKIE_NAME,
        JSON.stringify({
          ...session,
          displayName: fullName,
          subtitle: updatedSubtitle,
        }),
        {
          httpOnly: true,
          sameSite: "lax",
          path: "/",
          maxAge: 60 * 60 * 24 * 7,
        }
      );
    }

    dbTrace.push(
      createTraceEvent(
        "TABLE",
        "profiles",
        "UPSERT",
        `Stored profile metadata & social links for ${fullName}`
      )
    );

    revalidatePath("/", "layout");
    revalidatePath("/profile");
    revalidatePath("/student");
    revalidatePath("/recruiter");
    revalidatePath("/admin");

    return { ok: true, profile: stored, dbTrace };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : "Failed to save profile.",
      dbTrace,
    };
  }
}
