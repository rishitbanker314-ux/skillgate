import { cookies } from "next/headers";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import type { UserRole } from "@/types/database";
import { DEMO_PERSONAS, type SkillGateSession } from "@/types/auth";

export const SESSION_COOKIE_NAME = "skillgate_session";

function isValidRole(value: unknown): value is UserRole {
  return value === "student" || value === "recruiter" || value === "admin";
}

function parseSessionCookie(raw: string | undefined): SkillGateSession | null {
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as Partial<SkillGateSession>;
    if (
      typeof parsed.userId === "string" &&
      typeof parsed.email === "string" &&
      isValidRole(parsed.role) &&
      typeof parsed.displayName === "string"
    ) {
      return {
        userId: parsed.userId,
        email: parsed.email,
        role: parsed.role,
        displayName: parsed.displayName,
        subtitle:
          typeof parsed.subtitle === "string"
            ? parsed.subtitle
            : DEMO_PERSONAS[parsed.role].description,
        authMode:
          parsed.authMode === "email" || parsed.authMode === "supabase"
            ? parsed.authMode
            : "demo",
      };
    }
  } catch {
    return null;
  }
  return null;
}

/**
 * Resolves display metadata for a user_id + role from students or companies.
 */
export async function resolveProfileSummary(
  userId: string,
  role: UserRole,
  fallbackEmail: string
): Promise<{ displayName: string; subtitle: string; queriedTable: string }> {
  const admin = createAdminClient();

  if (role === "student") {
    const { data } = await admin
      .from("students")
      .select("full_name, department, semester, cgpa")
      .eq("student_id", userId)
      .maybeSingle();

    if (data) {
      return {
        displayName: data.full_name,
        subtitle: `${data.department} • Sem ${data.semester} • CGPA ${data.cgpa}`,
        queriedTable: "students",
      };
    }
  }

  if (role === "recruiter") {
    const { data } = await admin
      .from("companies")
      .select("company_name, industry, location")
      .eq("company_id", userId)
      .maybeSingle();

    if (data) {
      return {
        displayName: data.company_name,
        subtitle: `${data.industry} • ${data.location}`,
        queriedTable: "companies",
      };
    }
  }

  return {
    displayName:
      role === "admin" ? "Placement Admin" : fallbackEmail.split("@")[0] || fallbackEmail,
    subtitle:
      role === "admin"
        ? "Campus Verification & Audit Oversight"
        : fallbackEmail,
    queriedTable: "users",
  };
}

/**
 * Reads the active SkillGate session:
 * 1. If a real Supabase Auth user is signed in (`supabase.auth.getUser()`),
 *    resolves using their `user.id` (synced into public.users & public.students
 *    by the `on_auth_user_created` trigger).
 * 2. Otherwise falls back cleanly to the cookie-based Demo Role Switcher.
 *
 * Must be called inside a dynamic context (e.g., behind <Suspense> with cacheComponents).
 */
export async function getActiveSession(): Promise<SkillGateSession | null> {
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (user) {
      const email = user.email ?? `${user.id}@skillgate.local`;
      const admin = createAdminClient();
      const { data: appUser } = await admin
        .from("users")
        .select("user_id, email, role")
        .eq("user_id", user.id)
        .maybeSingle();

      const role: UserRole =
        appUser && isValidRole(appUser.role) ? appUser.role : "student";
      const profile = await resolveProfileSummary(user.id, role, email);

      return {
        userId: user.id,
        email,
        role,
        displayName: profile.displayName,
        subtitle: profile.subtitle,
        authMode: "supabase",
      };
    }
  } catch {
    // Ignore Supabase client errors and fall back to demo cookie session
  }

  const cookieStore = await cookies();
  const cookieSession = parseSessionCookie(
    cookieStore.get(SESSION_COOKIE_NAME)?.value
  );

  if (cookieSession) {
    return cookieSession;
  }

  return null;
}
