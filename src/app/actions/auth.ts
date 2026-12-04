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
  saveExtendedProfile,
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

export interface EmailRegistrationInput {
  role: UserRole;
  fullName: string;
  email: string;
  password: string;
  // Student fields
  enrollmentNo?: string;
  department?: string;
  semester?: number;
  cgpa?: number;
  activeBacklogs?: number;
  // Recruiter fields
  companyName?: string;
  industry?: string;
  location?: string;
  website?: string;
  // Admin / Shared fields
  designation?: string;
  officeOrDepartment?: string;
  phone?: string;
  headline?: string;
  githubUrl?: string;
  linkedinUrl?: string;
  portfolioUrl?: string;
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
 * Creates a real custom email + password account in Supabase Auth (`auth.users`)
 * for Student, Recruiter, or Admin, syncs PostgreSQL tables + profile links,
 * and signs the user in immediately.
 */
export async function registerWithEmailPasswordAction(
  input: EmailRegistrationInput
): Promise<AuthActionResult> {
  const dbTrace: DbTraceEvent[] = [];

  try {
    const role: UserRole =
      input.role === "recruiter" || input.role === "admin"
        ? input.role
        : "student";
    const fullName = input.fullName.trim();
    const email = input.email.trim().toLowerCase();
    const password = input.password;

    if (fullName.length < 2) {
      return {
        ok: false,
        session: null,
        error: "Full name must be at least 2 characters.",
        dbTrace,
      };
    }
    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return {
        ok: false,
        session: null,
        error: "Please enter a valid email address.",
        dbTrace,
      };
    }
    if (!password || password.length < 6) {
      return {
        ok: false,
        session: null,
        error: "Password must be at least 6 characters.",
        dbTrace,
      };
    }

    const githubUrl = normalizeProfileUrl(input.githubUrl, "github");
    const linkedinUrl = normalizeProfileUrl(input.linkedinUrl, "linkedin");
    const portfolioUrl = normalizeProfileUrl(input.portfolioUrl);
    const website = normalizeProfileUrl(input.website);

    // Validate role-specific fields before creating auth user
    const enrollmentNo = (input.enrollmentNo ?? "").trim().toUpperCase();
    const department = (input.department ?? "ICT").trim().toUpperCase();
    const semester = Number(input.semester ?? 6);
    const cgpa = Number(input.cgpa ?? 8.0);
    const activeBacklogs = Number(input.activeBacklogs ?? 0);

    if (role === "student") {
      if (enrollmentNo.length < 3) {
        return {
          ok: false,
          session: null,
          error: "Enrollment number is required for student registration.",
          dbTrace,
        };
      }
      if (!department) {
        return {
          ok: false,
          session: null,
          error: "Department is required.",
          dbTrace,
        };
      }
      if (!Number.isInteger(semester) || semester < 1 || semester > 8) {
        return {
          ok: false,
          session: null,
          error: "Semester must be between 1 and 8.",
          dbTrace,
        };
      }
      if (Number.isNaN(cgpa) || cgpa < 0 || cgpa > 10) {
        return {
          ok: false,
          session: null,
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
          session: null,
          error: "Active backlogs must be between 0 and 20.",
          dbTrace,
        };
      }
    }

    const companyName = (input.companyName ?? "").trim();
    const industry = (input.industry ?? "").trim();
    const location = (input.location ?? "").trim();

    if (role === "recruiter") {
      if (companyName.length < 2) {
        return {
          ok: false,
          session: null,
          error: "Company name is required for recruiter registration.",
          dbTrace,
        };
      }
      if (!industry) {
        return {
          ok: false,
          session: null,
          error: "Industry is required for recruiter registration.",
          dbTrace,
        };
      }
      if (!location) {
        return {
          ok: false,
          session: null,
          error: "Location is required for recruiter registration.",
          dbTrace,
        };
      }
    }

    const admin = createAdminClient();
    const { data: existingAppUser } = await admin
      .from("users")
      .select("user_id")
      .eq("email", email)
      .maybeSingle();

    if (existingAppUser) {
      return {
        ok: false,
        session: null,
        error:
          "An account with this email already exists. Please sign in or use Forgot Password.",
        dbTrace,
      };
    }

    const { data: createdAuth, error: createErr } =
      await admin.auth.admin.createUser({
        email,
        password,
        email_confirm: true,
        user_metadata: {
          full_name: fullName,
          role,
          github_url: githubUrl || undefined,
          linkedin_url: linkedinUrl || undefined,
        },
      });

    if (createErr || !createdAuth.user) {
      const rawMsg = createErr?.message ?? "Failed to create account.";
      const friendly = rawMsg.toLowerCase().includes("already")
        ? "An account with this email already exists. Please sign in or click Forgot Password."
        : rawMsg;
      return {
        ok: false,
        session: null,
        error: friendly,
        dbTrace,
      };
    }

    const userId = createdAuth.user.id;
    dbTrace.push(
      createTraceEvent(
        "AUTH",
        "supabase.auth.admin",
        "CREATE_USER",
        `Created ${role} account in Supabase Auth for ${email}`,
        `user_id=${userId}`
      )
    );

    // Ensure public.users has the exact chosen role (overriding any trigger default)
    const { error: userUpsertErr } = await admin.from("users").upsert(
      {
        user_id: userId,
        email,
        password_hash: "supabase_auth",
        role,
      },
      { onConflict: "user_id" }
    );

    if (userUpsertErr) {
      return {
        ok: false,
        session: null,
        error: userUpsertErr.message,
        dbTrace,
      };
    }

    if (role === "student") {
      const { error: stuErr } = await admin.from("students").upsert(
        {
          student_id: userId,
          enrollment_no: enrollmentNo,
          full_name: fullName,
          department,
          semester,
          cgpa: Number(cgpa.toFixed(2)),
          active_backlogs: activeBacklogs,
          is_placed: false,
          is_cgpa_verified: false,
        },
        { onConflict: "student_id" }
      );
      if (stuErr) {
        return { ok: false, session: null, error: stuErr.message, dbTrace };
      }
      dbTrace.push(
        createTraceEvent(
          "TABLE",
          "students",
          "UPSERT",
          `Stored student profile for ${fullName} (${enrollmentNo})`
        )
      );
    } else {
      // Remove any trigger-created student stub row for recruiter/admin accounts
      await admin.from("students").delete().eq("student_id", userId);

      if (role === "recruiter") {
        const { error: compErr } = await admin.from("companies").upsert(
          {
            company_id: userId,
            company_name: companyName,
            industry,
            location,
            website: website || null,
          },
          { onConflict: "company_id" }
        );
        if (compErr) {
          return { ok: false, session: null, error: compErr.message, dbTrace };
        }
        dbTrace.push(
          createTraceEvent(
            "TABLE",
            "companies",
            "UPSERT",
            `Created recruiter company profile (${companyName})`
          )
        );
      }
    }

    await saveExtendedProfile(userId, {
      fullName,
      designation: (input.designation ?? "").trim() || undefined,
      officeOrDepartment: (input.officeOrDepartment ?? "").trim() || undefined,
      phone: (input.phone ?? "").trim() || undefined,
      headline: (input.headline ?? "").trim() || undefined,
      githubUrl: githubUrl || undefined,
      linkedinUrl: linkedinUrl || undefined,
      portfolioUrl: portfolioUrl || undefined,
      registeredAt: new Date().toISOString(),
    });

    // Sign in immediately with SSR cookies
    const supabase = await createClient();
    await supabase.auth.signInWithPassword({ email, password });

    const cookieStore = await cookies();
    cookieStore.delete(SESSION_COOKIE_NAME);
    cookieStore.delete(PENDING_REG_COOKIE_NAME);

    const profile = await resolveProfileSummary(userId, role, email, fullName);
    const session: SkillGateSession = {
      userId,
      email,
      role,
      displayName: profile.displayName,
      subtitle: profile.subtitle,
      authMode: "supabase",
      avatarUrl: profile.avatarUrl,
    };

    revalidatePath("/", "layout");
    return { ok: true, session, dbTrace };
  } catch (err) {
    return {
      ok: false,
      session: null,
      error:
        err instanceof Error ? err.message : "Failed to complete registration.",
      dbTrace,
    };
  }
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
        error:
          "Please enter a valid email address or leave it blank to use your Google email.",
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
        err instanceof Error
          ? err.message
          : "Failed to save registration details.",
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

    const session: SkillGateSession = {
      userId,
      email,
      role,
      displayName: profile.displayName,
      subtitle: profile.subtitle,
      authMode: "demo",
      avatarUrl: profile.avatarUrl,
    };

    // Preserve any active Google/Supabase Auth session cookies so the user is not signed out
    await persistSessionCookie(session);
    dbTrace.push(
      createTraceEvent(
        "AUTH",
        SESSION_COOKIE_NAME,
        "SET_COOKIE",
        `Switched demo view to ${role} (${session.displayName})`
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
 * Clears the temporary Demo Role Switcher cookie so the user's underlying
 * signed-in Google / Supabase Auth account becomes active again immediately.
 */
export async function resumeSupabaseSessionAction(): Promise<AuthActionResult> {
  const dbTrace: DbTraceEvent[] = [];

  try {
    const cookieStore = await cookies();
    cookieStore.delete(SESSION_COOKIE_NAME);

    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return {
        ok: false,
        session: null,
        error: "No active Google or Supabase session found to resume.",
        dbTrace,
      };
    }

    const email = user.email ?? `${user.id}@skillgate.local`;
    const metaFullName =
      typeof user.user_metadata?.full_name === "string"
        ? user.user_metadata.full_name
        : null;
    const admin = createAdminClient();
    const { data: appUser } = await admin
      .from("users")
      .select("role")
      .eq("user_id", user.id)
      .maybeSingle();

    const role: UserRole =
      appUser?.role === "recruiter" || appUser?.role === "admin"
        ? appUser.role
        : "student";
    const profile = await resolveProfileSummary(
      user.id,
      role,
      email,
      metaFullName
    );

    const session: SkillGateSession = {
      userId: user.id,
      email,
      role,
      displayName: profile.displayName,
      subtitle: profile.subtitle,
      authMode: "supabase",
      avatarUrl: profile.avatarUrl,
    };

    dbTrace.push(
      createTraceEvent(
        "AUTH",
        "supabase.auth",
        "RESUME_SESSION",
        `Resumed signed-in account (${email})`
      )
    );

    revalidatePath("/", "layout");
    return { ok: true, session, dbTrace };
  } catch (err) {
    return {
      ok: false,
      session: null,
      error:
        err instanceof Error ? err.message : "Failed to resume signed-in account.",
      dbTrace,
    };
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
  const password = passwordInput;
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
      const metaRole = authData.user.user_metadata?.role;
      const role: UserRole =
        dbUser?.role === "student" ||
        dbUser?.role === "recruiter" ||
        dbUser?.role === "admin"
          ? dbUser.role
          : metaRole === "recruiter" || metaRole === "admin"
            ? metaRole
            : "student";
      const userId = dbUser?.user_id ?? authData.user.id;
      const metaFullName =
        typeof authData.user.user_metadata?.full_name === "string"
          ? authData.user.user_metadata.full_name
          : null;
      const profile = await resolveProfileSummary(
        userId,
        role,
        email,
        metaFullName
      );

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

      const cookieStore = await cookies();
      cookieStore.delete(SESSION_COOKIE_NAME);

      const session: SkillGateSession = {
        userId,
        email,
        role,
        displayName: profile.displayName,
        subtitle: profile.subtitle,
        authMode: "supabase",
        avatarUrl: profile.avatarUrl,
      };

      dbTrace.push(
        createTraceEvent(
          "AUTH",
          "supabase.auth",
          "SIGN_IN",
          `Authenticated ${email} (${role}) via Supabase Auth`
        )
      );

      revalidatePath("/", "layout");
      return { ok: true, session, dbTrace };
    }

    if (dbUser?.password_hash === "google_oauth") {
      dbTrace.push(
        createTraceEvent(
          "AUTH",
          "users",
          "OAUTH_ONLY",
          `Account ${email} uses Google Sign-In without a password`
        )
      );
      return {
        ok: false,
        session: null,
        error:
          "This email uses Google Sign-In and has no password yet. Click 'Continue with Google' or use 'Forgot Password?' to create one.",
        dbTrace,
      };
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

    const role: UserRole =
      dbUser.role === "recruiter" || dbUser.role === "admin"
        ? dbUser.role
        : "student";
    const profile = await resolveProfileSummary(
      dbUser.user_id,
      role,
      dbUser.email
    );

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
 * Marks password_hash as supabase_auth after a password reset/update if needed.
 */
export async function markUserPasswordManagedAction(): Promise<void> {
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return;

    const admin = createAdminClient();
    await admin
      .from("users")
      .update({ password_hash: "supabase_auth" })
      .eq("user_id", user.id);

    revalidatePath("/", "layout");
  } catch {
    // Non-fatal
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
