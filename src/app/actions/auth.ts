"use server";

import { revalidatePath } from "next/cache";
import { cookies } from "next/headers";
import {
  PENDING_REG_COOKIE_NAME,
  resolveProfileSummary,
  SESSION_COOKIE_NAME,
} from "@/lib/auth/session";
import { createTraceEvent } from "@/lib/inspector/trace";
import {
  normalizeProfileUrl,
  savePendingRegistrationDraft,
} from "@/lib/profile/store";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import {
  DEMO_PERSONAS,
  type PendingRegistrationData,
  type SkillGateSession,
} from "@/types/auth";
import type { AuditLogRow, UserRole } from "@/types/database";
import type { DbTraceEvent } from "@/types/inspector";

export interface AuthActionResult {
  ok: boolean;
  session: SkillGateSession | null;
  error?: string;
  dbTrace: DbTraceEvent[];
}

export interface RegistrationActionResult {
  ok: boolean;
  registration?: PendingRegistrationData;
  error?: string;
  dbTrace: DbTraceEvent[];
}

export interface AuditLogsActionResult {
  ok: boolean;
  logs: AuditLogRow[];
  error?: string;
  dbTrace: DbTraceEvent[];
}

async function persistSessionCookie(session: SkillGateSession): Promise<void> {
  const cookieStore = await cookies();
  cookieStore.set(SESSION_COOKIE_NAME, JSON.stringify(session), {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    maxAge: 60 * 60 * 24 * 7,
  });
}

/**
 * Validates and stages full student registration fields + profile links before
 * redirecting to Google OAuth sign-in.
 */
export async function prepareRegistrationAction(
  input: PendingRegistrationData
): Promise<RegistrationActionResult> {
  const dbTrace: DbTraceEvent[] = [];

  try {
    const fullName = input.fullName.trim();
    const email = (input.email ?? "").trim().toLowerCase();
    const enrollmentNo = input.enrollmentNo.trim().toUpperCase();
    const department = input.department.trim().toUpperCase();
    const semester = Number(input.semester);
    const cgpa = Number(input.cgpa);
    const activeBacklogs = Number(input.activeBacklogs ?? 0);
    const phone = (input.phone ?? "").trim();
    const headline = (input.headline ?? "").trim();
    const bio = (input.bio ?? "").trim();

    if (fullName.length < 2) {
      return {
        ok: false,
        error: "Full name must be at least 2 characters.",
        dbTrace,
      };
    }
    if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return {
        ok: false,
        error: "Please enter a valid email address or leave it blank to use your Google email.",
        dbTrace,
      };
    }
    if (enrollmentNo.length < 3) {
      return {
        ok: false,
        error: "Enrollment number is required (e.g. 240170132015).",
        dbTrace,
      };
    }
    if (!department) {
      return { ok: false, error: "Department is required.", dbTrace };
    }
    if (!Number.isInteger(semester) || semester < 1 || semester > 8) {
      return {
        ok: false,
        error: "Semester must be an integer between 1 and 8.",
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
    if (!Number.isInteger(activeBacklogs) || activeBacklogs < 0 || activeBacklogs > 20) {
      return {
        ok: false,
        error: "Active backlogs must be between 0 and 20.",
        dbTrace,
      };
    }

    const githubUrl = normalizeProfileUrl(input.githubUrl, "github");
    const linkedinUrl = normalizeProfileUrl(input.linkedinUrl, "linkedin");
    const portfolioUrl = normalizeProfileUrl(input.portfolioUrl);

    const staged: PendingRegistrationData = {
      fullName,
      email: email || undefined,
      enrollmentNo,
      department,
      semester,
      cgpa: Number(cgpa.toFixed(2)),
      activeBacklogs,
      phone: phone || undefined,
      headline: headline || undefined,
      bio: bio || undefined,
      githubUrl: githubUrl || undefined,
      linkedinUrl: linkedinUrl || undefined,
      portfolioUrl: portfolioUrl || undefined,
    };

    const cookieStore = await cookies();
    cookieStore.set(PENDING_REG_COOKIE_NAME, JSON.stringify(staged), {
      httpOnly: true,
      sameSite: "lax",
      path: "/",
      maxAge: 60 * 30,
    });

    if (email) {
      await savePendingRegistrationDraft(email, staged);
    }

    dbTrace.push(
      createTraceEvent(
        "AUTH",
        PENDING_REG_COOKIE_NAME,
        "STAGE_REGISTRATION",
        `Staged student registration for ${fullName} (${enrollmentNo}, ${department})`,
        githubUrl || linkedinUrl ? "links_attached=true" : undefined
      )
    );

    return { ok: true, registration: staged, dbTrace };
  } catch (err) {
    return {
      ok: false,
      error:
        err instanceof Error ? err.message : "Failed to save registration details.",
      dbTrace,
    };
  }
}

export async function clearPendingRegistrationAction(): Promise<void> {
  const cookieStore = await cookies();
  cookieStore.delete(PENDING_REG_COOKIE_NAME);
}

/**
 * 1-click Demo Role Switcher: resolves the live seeded user in Supabase
 * and persists the active demo session in an HTTP-only cookie.
 */
export async function switchDemoRoleAction(
  role: UserRole
): Promise<AuthActionResult> {
  const persona = DEMO_PERSONAS[role];
  const dbTrace: DbTraceEvent[] = [];

  try {
    const admin = createAdminClient();
    const { data: dbUser, error } = await admin
      .from("users")
      .select("user_id, email, role")
      .eq("role", role)
      .eq("email", persona.email)
      .maybeSingle();

    dbTrace.push(
      createTraceEvent(
        "TABLE",
        "users",
        "SELECT",
        `Verified seeded ${role} account (${persona.email})`,
        dbUser ? `user_id=${dbUser.user_id}` : "fallback=persona_seed"
      )
    );

    if (error) {
      return {
        ok: false,
        session: null,
        error: error.message,
        dbTrace,
      };
    }

    const userId = dbUser?.user_id ?? persona.userId;
    const email = dbUser?.email ?? persona.email;
    const profile = await resolveProfileSummary(userId, role, email);

    if (profile.queriedTable !== "users") {
      dbTrace.push(
        createTraceEvent(
          "TABLE",
          profile.queriedTable,
          "SELECT",
          `Loaded ${role} profile for ${profile.displayName}`,
          `id=${userId}`
        )
      );
    }

    const supabase = await createClient();
    await supabase.auth.signOut();

    const session: SkillGateSession = {
      userId,
      email,
      role,
      displayName: profile.displayName,
      subtitle: profile.subtitle,
      authMode: "demo",
      avatarUrl: profile.avatarUrl,
    };

    await persistSessionCookie(session);
    dbTrace.push(
      createTraceEvent(
        "AUTH",
        SESSION_COOKIE_NAME,
        "SET_COOKIE",
        `Switched demo session to ${role} (${session.displayName})`
      )
    );

    revalidatePath("/", "layout");
    return { ok: true, session, dbTrace };
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Failed to switch demo role.";
    return { ok: false, session: null, error: message, dbTrace };
  }
}

/**
 * Standard email/password sign-in. Attempts Supabase Auth first, then falls
 * back to verifying seeded accounts in public.users for campus demo logins.
 */
export async function signInWithEmailAction(
  emailInput: string,
  passwordInput: string
): Promise<AuthActionResult> {
  const email = emailInput.trim().toLowerCase();
  const password = passwordInput.trim();
  const dbTrace: DbTraceEvent[] = [];

  if (!email || !password) {
    return {
      ok: false,
      session: null,
      error: "Email and password are required.",
      dbTrace,
    };
  }

  try {
    const supabase = await createClient();
    const { data: authData } = await supabase.auth.signInWithPassword({
      email,
      password,
    });

    const admin = createAdminClient();
    const { data: dbUser, error: dbError } = await admin
      .from("users")
      .select("user_id, email, password_hash, role")
      .eq("email", email)
      .maybeSingle();

    dbTrace.push(
      createTraceEvent(
        "TABLE",
        "users",
        "SELECT",
        `Looked up user record for ${email}`,
        dbUser ? `role=${dbUser.role}` : "not_found"
      )
    );

    if (dbError) {
      return {
        ok: false,
        session: null,
        error: dbError.message,
        dbTrace,
      };
    }

    if (authData.user) {
      const role: UserRole =
        dbUser?.role === "student" ||
        dbUser?.role === "recruiter" ||
        dbUser?.role === "admin"
          ? dbUser.role
          : "student";
      const userId = dbUser?.user_id ?? authData.user.id;
      const profile = await resolveProfileSummary(userId, role, email);

      if (profile.queriedTable !== "users") {
        dbTrace.push(
          createTraceEvent(
            "TABLE",
            profile.queriedTable,
            "SELECT",
            `Loaded ${role} profile for ${profile.displayName}`
          )
        );
      }

      const session: SkillGateSession = {
        userId,
        email,
        role,
        displayName: profile.displayName,
        subtitle: profile.subtitle,
        authMode: "supabase",
        avatarUrl: profile.avatarUrl,
      };

      await persistSessionCookie(session);
      dbTrace.push(
        createTraceEvent(
          "AUTH",
          "supabase.auth",
          "SIGN_IN",
          `Authenticated ${email} via Supabase Auth`
        )
      );

      revalidatePath("/", "layout");
      return { ok: true, session, dbTrace };
    }

    if (!dbUser || dbUser.password_hash !== password) {
      dbTrace.push(
        createTraceEvent(
          "AUTH",
          "users",
          "REJECT",
          `Rejected login attempt for ${email}`
        )
      );
      return {
        ok: false,
        session: null,
        error: "Invalid email or password.",
        dbTrace,
      };
    }

    await supabase.auth.signOut();

    const role: UserRole =
      dbUser.role === "recruiter" || dbUser.role === "admin"
        ? dbUser.role
        : "student";
    const profile = await resolveProfileSummary(dbUser.user_id, role, dbUser.email);

    if (profile.queriedTable !== "users") {
      dbTrace.push(
        createTraceEvent(
          "TABLE",
          profile.queriedTable,
          "SELECT",
          `Loaded ${role} profile for ${profile.displayName}`
        )
      );
    }

    const session: SkillGateSession = {
      userId: dbUser.user_id,
      email: dbUser.email,
      role,
      displayName: profile.displayName,
      subtitle: profile.subtitle,
      authMode: "email",
      avatarUrl: profile.avatarUrl,
    };

    await persistSessionCookie(session);
    dbTrace.push(
      createTraceEvent(
        "AUTH",
        SESSION_COOKIE_NAME,
        "SET_COOKIE",
        `Signed in ${dbUser.email} as ${role}`
      )
    );

    revalidatePath("/", "layout");
    return { ok: true, session, dbTrace };
  } catch (err) {
    const message = err instanceof Error ? err.message : "Sign-in failed.";
    return { ok: false, session: null, error: message, dbTrace };
  }
}

/**
 * Signs out of both the cookie-backed SkillGate session and Supabase Auth.
 */
export async function signOutAction(): Promise<AuthActionResult> {
  const dbTrace: DbTraceEvent[] = [];

  try {
    const cookieStore = await cookies();
    cookieStore.delete(SESSION_COOKIE_NAME);
    cookieStore.delete(PENDING_REG_COOKIE_NAME);

    const supabase = await createClient();
    await supabase.auth.signOut();

    dbTrace.push(
      createTraceEvent(
        "AUTH",
        SESSION_COOKIE_NAME,
        "SIGN_OUT",
        "Cleared active SkillGate session cookie and Supabase Auth session"
      )
    );

    revalidatePath("/", "layout");
    return { ok: true, session: null, dbTrace };
  } catch (err) {
    const message = err instanceof Error ? err.message : "Sign-out failed.";
    return { ok: false, session: null, error: message, dbTrace };
  }
}

/**
 * Fetches recent PostgreSQL trigger audit entries from public.audit_logs
 * for live inspection in the SQL & Trigger Inspector drawer.
 */
export async function fetchRecentAuditLogsAction(): Promise<AuditLogsActionResult> {
  const dbTrace: DbTraceEvent[] = [];

  try {
    const admin = createAdminClient();
    const { data, error } = await admin
      .from("audit_logs")
      .select("*")
      .order("changed_at", { ascending: false })
      .limit(15);

    dbTrace.push(
      createTraceEvent(
        "TABLE",
        "audit_logs",
        "SELECT",
        `Fetched ${data?.length ?? 0} recent trigger audit log entries`
      )
    );

    if (error) {
      return { ok: false, logs: [], error: error.message, dbTrace };
    }

    return { ok: true, logs: data ?? [], dbTrace };
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Failed to load audit logs.";
    return { ok: false, logs: [], error: message, dbTrace };
  }
}
