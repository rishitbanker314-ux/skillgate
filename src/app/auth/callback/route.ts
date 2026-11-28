import type { EmailOtpType } from "@supabase/supabase-js";
import { cookies } from "next/headers";
import { NextResponse, type NextRequest } from "next/server";
import {
  PENDING_REG_COOKIE_NAME,
  SESSION_COOKIE_NAME,
} from "@/lib/auth/session";
import {
  consumePendingRegistrationDraft,
  getExtendedProfile,
  saveExtendedProfile,
  syncAuthUserMetadata,
} from "@/lib/profile/store";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import type { PendingRegistrationData } from "@/types/auth";

function sanitizeNextPath(raw: string | null): string {
  if (!raw || !raw.startsWith("/") || raw.startsWith("//")) {
    return "/profile";
  }
  return raw;
}

function parsePendingReg(raw: string | undefined): PendingRegistrationData | null {
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as Partial<PendingRegistrationData>;
    if (
      typeof parsed.fullName === "string" &&
      parsed.fullName.trim().length > 0 &&
      typeof parsed.enrollmentNo === "string" &&
      typeof parsed.department === "string"
    ) {
      return parsed as PendingRegistrationData;
    }
  } catch {
    return null;
  }
  return null;
}

export async function GET(request: NextRequest) {
  const url = new URL(request.url);
  const code = url.searchParams.get("code");
  const tokenHash = url.searchParams.get("token_hash");
  const otpType = url.searchParams.get("type") as EmailOtpType | null;
  const oauthError =
    url.searchParams.get("error_description") || url.searchParams.get("error");
  const requestedNext = url.searchParams.get("next");

  if (oauthError) {
    return NextResponse.redirect(
      new URL(
        `/?auth_error=${encodeURIComponent(oauthError)}#auth-switcher`,
        url.origin
      )
    );
  }

  if (!code && !(tokenHash && otpType)) {
    return NextResponse.redirect(
      new URL(
        "/?auth_error=Missing+authentication+verification+code.#auth-switcher",
        url.origin
      )
    );
  }

  try {
    const supabase = await createClient();
    const authResult = code
      ? await supabase.auth.exchangeCodeForSession(code)
      : await supabase.auth.verifyOtp({
          token_hash: tokenHash!,
          type: otpType!,
        });

    if (authResult.error || !authResult.data.user) {
      const msg =
        authResult.error?.message ??
        "Failed to verify authentication link or code.";
      const fallbackPath =
        otpType === "recovery" || requestedNext === "/auth/reset-password"
          ? `/auth/reset-password?error=${encodeURIComponent(msg)}`
          : `/?auth_error=${encodeURIComponent(msg)}#auth-switcher`;
      return NextResponse.redirect(new URL(fallbackPath, url.origin));
    }

    const authUser = authResult.data.user;
    const isRecovery =
      otpType === "recovery" || requestedNext === "/auth/reset-password";

    if (isRecovery) {
      const response = NextResponse.redirect(
        new URL("/auth/reset-password", url.origin)
      );
      response.cookies.delete(SESSION_COOKIE_NAME);
      return response;
    }

    const email = (authUser.email ?? `${authUser.id}@skillgate.local`)
      .trim()
      .toLowerCase();

    const googleName =
      (typeof authUser.user_metadata?.full_name === "string" &&
        authUser.user_metadata.full_name.trim()) ||
      (typeof authUser.user_metadata?.name === "string" &&
        authUser.user_metadata.name.trim()) ||
      email.split("@")[0];

    const googleAvatar =
      (typeof authUser.user_metadata?.avatar_url === "string" &&
        authUser.user_metadata.avatar_url.trim()) ||
      (typeof authUser.user_metadata?.picture === "string" &&
        authUser.user_metadata.picture.trim()) ||
      null;

    const cookieStore = await cookies();
    const cookieReg = parsePendingReg(
      cookieStore.get(PENDING_REG_COOKIE_NAME)?.value
    );
    const storageDraft = await consumePendingRegistrationDraft(email);
    const pendingReg = cookieReg ?? storageDraft;

    const admin = createAdminClient();
    const [{ data: existingUser }, { data: existingStudent }] = await Promise.all([
      admin
        .from("users")
        .select("user_id, role")
        .eq("user_id", authUser.id)
        .maybeSingle(),
      admin
        .from("students")
        .select("*")
        .eq("student_id", authUser.id)
        .maybeSingle(),
    ]);

    if (!existingUser) {
      await admin.from("users").upsert(
        {
          user_id: authUser.id,
          email,
          password_hash: "google_oauth",
          role: "student",
        },
        { onConflict: "user_id" }
      );
    }

    const effectiveRole = existingUser?.role ?? "student";
    const resolvedFullName =
      pendingReg?.fullName.trim() ||
      existingStudent?.full_name?.trim() ||
      googleName;

    if (effectiveRole === "student") {
      if (pendingReg) {
        await admin.from("students").upsert(
          {
            student_id: authUser.id,
            enrollment_no: pendingReg.enrollmentNo,
            full_name: resolvedFullName,
            department: pendingReg.department,
            semester: pendingReg.semester,
            cgpa: pendingReg.cgpa,
            active_backlogs: pendingReg.activeBacklogs,
            is_placed: existingStudent?.is_placed ?? false,
            is_cgpa_verified: existingStudent?.is_cgpa_verified ?? false,
            resume_url: existingStudent?.resume_url ?? null,
          },
          { onConflict: "student_id" }
        );
      } else if (!existingStudent) {
        await admin.from("students").upsert(
          {
            student_id: authUser.id,
            enrollment_no: `SG-${authUser.id.slice(0, 8).toUpperCase()}`,
            full_name: resolvedFullName,
            department: "ICT",
            semester: 6,
            cgpa: 8.0,
            active_backlogs: 0,
            is_placed: false,
            is_cgpa_verified: false,
          },
          { onConflict: "student_id" }
        );
      } else if (!existingStudent.full_name?.trim() && googleName) {
        await admin
          .from("students")
          .update({ full_name: googleName })
          .eq("student_id", authUser.id);
      }
    }

    const existingExtended = await getExtendedProfile(authUser.id);
    await saveExtendedProfile(authUser.id, {
      fullName: resolvedFullName,
      avatarUrl: existingExtended?.avatarUrl ?? googleAvatar,
      phone: pendingReg?.phone ?? existingExtended?.phone,
      headline: pendingReg?.headline ?? existingExtended?.headline,
      bio: pendingReg?.bio ?? existingExtended?.bio,
      githubUrl: pendingReg?.githubUrl ?? existingExtended?.githubUrl,
      linkedinUrl: pendingReg?.linkedinUrl ?? existingExtended?.linkedinUrl,
      portfolioUrl: pendingReg?.portfolioUrl ?? existingExtended?.portfolioUrl,
      registeredAt:
        existingExtended?.registeredAt ?? new Date().toISOString(),
    });

    await syncAuthUserMetadata(authUser.id, {
      full_name: resolvedFullName,
      avatar_url: existingExtended?.avatarUrl ?? googleAvatar ?? undefined,
    });

    const destination = requestedNext
      ? sanitizeNextPath(requestedNext)
      : pendingReg
        ? "/profile?registered=1"
        : "/profile";

    const response = NextResponse.redirect(new URL(destination, url.origin));
    response.cookies.delete(SESSION_COOKIE_NAME);
    response.cookies.delete(PENDING_REG_COOKIE_NAME);
    return response;
  } catch (err) {
    const msg =
      err instanceof Error ? err.message : "Failed to complete authentication.";
    return NextResponse.redirect(
      new URL(`/?auth_error=${encodeURIComponent(msg)}#auth-switcher`, url.origin)
    );
  }
}
