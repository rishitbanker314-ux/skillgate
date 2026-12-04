import { cookies } from "next/headers";
import { cache } from "react";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import type { UserRole } from "@/types/database";
import {
  DEMO_PERSONAS,
  type BackgroundAccountSummary,
  type SkillGateSession,
} from "@/types/auth";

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
 * Resolves display metadata for a user_id + role from students or companies.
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

  if (role === "student") {
    const { data } = await admin
      .from("students")
      .select("full_name, department, semester, cgpa")
      .eq("student_id", userId)
      .maybeSingle();

    if (data) {
      return {
        displayName:
          data.full_name || fallbackFullName || fallbackEmail.split("@")[0],
        subtitle: `${data.department} • Sem ${data.semester} • CGPA ${data.cgpa}`,
        queriedTable: "students",
        avatarUrl: null,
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
        displayName: fallbackFullName?.trim() || data.company_name,
        subtitle: `${data.company_name} • ${data.industry} • ${data.location}`,
        queriedTable: "companies",
        avatarUrl: null,
      };
    }
  }

  return {
    displayName:
      fallbackFullName?.trim() ||
      (role === "admin"
        ? "Placement Admin"
        : fallbackEmail.split("@")[0] || fallbackEmail),
    subtitle:
      role === "admin"
        ? "Campus Verification & Audit Oversight"
        : fallbackEmail,
    queriedTable: "users",
    avatarUrl: null,
  };
}

const resolveSupabaseAuthSession = cache(
  async (): Promise<SkillGateSession | null> => {
    const cookieStore = await cookies();
    const hasSupabaseCookie = cookieStore
      .getAll()
      .some((cookie) => cookie.name.startsWith("sb-"));

    if (!hasSupabaseCookie) {
      return null;
    }

    try {
      const supabase = await createClient();
      const {
        data: { user },
      } = await supabase.auth.getUser();

      if (!user) return null;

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
      const metaRole = isValidRole(user.user_metadata?.role)
        ? user.user_metadata.role
        : null;

      const admin = createAdminClient();
      const [appUserRes, studentRes, companyRes] = await Promise.all([
        admin
          .from("users")
          .select("user_id, email, role")
          .eq("user_id", user.id)
          .maybeSingle(),
        metaRole === "recruiter" || metaRole === "admin"
          ? Promise.resolve({ data: null })
          : admin
              .from("students")
              .select("full_name, department, semester, cgpa")
              .eq("student_id", user.id)
              .maybeSingle(),
        metaRole === "recruiter"
          ? admin
              .from("companies")
              .select("company_name, industry, location")
              .eq("company_id", user.id)
              .maybeSingle()
          : Promise.resolve({ data: null }),
      ]);

      const role: UserRole =
        appUserRes.data && isValidRole(appUserRes.data.role)
          ? appUserRes.data.role
          : metaRole ?? "student";

      let displayName =
        metaFullName ||
        (role === "admin"
          ? "Placement Admin"
          : email.split("@")[0] || email);
      let subtitle =
        role === "admin"
          ? "Campus Verification & Audit Oversight"
          : email;

      if (role === "student" && studentRes.data) {
        displayName = studentRes.data.full_name || displayName;
        subtitle = `${studentRes.data.department} • Sem ${studentRes.data.semester} • CGPA ${studentRes.data.cgpa}`;
      } else if (role === "recruiter") {
        const comp =
          companyRes.data ??
          (
            await admin
              .from("companies")
              .select("company_name, industry, location")
              .eq("company_id", user.id)
              .maybeSingle()
          ).data;
        if (comp) {
          displayName = metaFullName || comp.company_name;
          subtitle = `${comp.company_name} • ${comp.industry} • ${comp.location}`;
        }
      }

      return {
        userId: user.id,
        email,
        role,
        displayName,
        subtitle,
        authMode: "supabase",
        avatarUrl: metaAvatar,
      };
    } catch {
      return null;
    }
  }
);

/**
 * Reads the active SkillGate session, memoized per React render pass via `cache()`:
 * 1. If a temporary Demo Role Switcher / seeded override cookie (`skillgate_session`)
 *    is set, uses that role while keeping any real Google/Supabase Auth session intact.
 * 2. Otherwise resolves the live Supabase Auth user (Google OAuth / custom Email).
 */
export const getActiveSession = cache(
  async (): Promise<SkillGateSession | null> => {
    const cookieStore = await cookies();
    const cookieSession = parseSessionCookie(
      cookieStore.get(SESSION_COOKIE_NAME)?.value
    );

    if (cookieSession) {
      return cookieSession;
    }

    return resolveSupabaseAuthSession();
  }
);

/**
 * Returns the signed-in Google/Supabase user when a temporary Demo Role Switcher
 * override cookie is hiding it, so the user can resume their real account in 1 click.
 */
export const getBackgroundSupabaseAccount = cache(
  async (): Promise<BackgroundAccountSummary | null> => {
    const cookieStore = await cookies();
    const cookieSession = parseSessionCookie(
      cookieStore.get(SESSION_COOKIE_NAME)?.value
    );

    if (!cookieSession) {
      return null;
    }

    const supaSession = await resolveSupabaseAuthSession();
    if (!supaSession) {
      return null;
    }

    return {
      email: supaSession.email,
      displayName: supaSession.displayName,
      role: supaSession.role,
      avatarUrl: supaSession.avatarUrl,
    };
  }
);
