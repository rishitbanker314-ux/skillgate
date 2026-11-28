import { cookies } from "next/headers";
import { getExtendedProfile } from "@/lib/profile/store";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import type { UserRole } from "@/types/database";
import { DEMO_PERSONAS, type SkillGateSession } from "@/types/auth";

export const SESSION_COOKIE_NAME = "skillgate_session";
export const PENDING_REG_COOKIE_NAME = "skillgate_pending_reg";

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
        avatarUrl: typeof parsed.avatarUrl === "string" ? parsed.avatarUrl : null,
      };
    }
  } catch {
    return null;
  }
  return null;
}

/**
 * Resolves display metadata for a user_id + role from students, companies, or extended profile.
 */
export async function resolveProfileSummary(
  userId: string,
  role: UserRole,
  fallbackEmail: string,
  fallbackFullName?: string | null
): Promise<{
  displayName: string;
  subtitle: string;
  queriedTable: string;
  avatarUrl: string | null;
}> {
  const admin = createAdminClient();
  const extended = await getExtendedProfile(userId);

  if (role === "student") {
    const { data } = await admin
      .from("students")
      .select("full_name, department, semester, cgpa")
      .eq("student_id", userId)
      .maybeSingle();

    if (data) {
      return {
        displayName: data.full_name || fallbackFullName || fallbackEmail.split("@")[0],
        subtitle: `${data.department} • Sem ${data.semester} • CGPA ${data.cgpa}`,
        queriedTable: "students",
        avatarUrl: extended?.avatarUrl ?? null,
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
        displayName: extended?.fullName?.trim() || data.company_name,
        subtitle: `${data.company_name} • ${data.industry} • ${data.location}`,
        queriedTable: "companies",
        avatarUrl: extended?.avatarUrl ?? null,
      };
    }
  }

  return {
    displayName:
      extended?.fullName?.trim() ||
      fallbackFullName?.trim() ||
      (role === "admin"
        ? "Placement Admin"
        : fallbackEmail.split("@")[0] || fallbackEmail),
    subtitle:
      extended?.headline?.trim() ||
      (role === "admin"
        ? "Campus Verification & Audit Oversight"
        : fallbackEmail),
    queriedTable: "users",
    avatarUrl: extended?.avatarUrl ?? null,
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
      const metaFullName =
        (typeof user.user_metadata?.full_name === "string" &&
          user.user_metadata.full_name.trim()) ||
        (typeof user.user_metadata?.name === "string" &&
          user.user_metadata.name.trim()) ||
        null;
      const metaAvatar =
        (typeof user.user_metadata?.avatar_url === "string" &&
          user.user_metadata.avatar_url.trim()) ||
        (typeof user.user_metadata?.picture === "string" &&
          user.user_metadata.picture.trim()) ||
        null;

      const admin = createAdminClient();
      const { data: appUser } = await admin
        .from("users")
        .select("user_id, email, role")
        .eq("user_id", user.id)
        .maybeSingle();

      const role: UserRole =
        appUser && isValidRole(appUser.role) ? appUser.role : "student";
      const profile = await resolveProfileSummary(
        user.id,
        role,
        email,
        metaFullName
      );

      return {
        userId: user.id,
        email,
        role,
        displayName: profile.displayName,
        subtitle: profile.subtitle,
        authMode: "supabase",
        avatarUrl: profile.avatarUrl ?? metaAvatar,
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
    // Refresh displayName/avatar in case user edited their profile
    const refreshed = await resolveProfileSummary(
      cookieSession.userId,
      cookieSession.role,
      cookieSession.email,
      cookieSession.displayName
    );
    return {
      ...cookieSession,
      displayName: refreshed.displayName,
      subtitle: refreshed.subtitle,
      avatarUrl: refreshed.avatarUrl ?? cookieSession.avatarUrl ?? null,
    };
  }

  return null;
}
