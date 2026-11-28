import { NextResponse, type NextRequest } from "next/server";
import { SESSION_COOKIE_NAME } from "@/lib/auth/session";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";

function sanitizeNextPath(raw: string | null): string {
  if (!raw || !raw.startsWith("/") || raw.startsWith("//")) {
    return "/student";
  }
  return raw;
}

export async function GET(request: NextRequest) {
  const url = new URL(request.url);
  const code = url.searchParams.get("code");
  const oauthError =
    url.searchParams.get("error_description") || url.searchParams.get("error");
  const nextPath = sanitizeNextPath(url.searchParams.get("next"));

  if (oauthError) {
    return NextResponse.redirect(
      new URL(`/?auth_error=${encodeURIComponent(oauthError)}#auth-switcher`, url.origin)
    );
  }

  if (!code) {
    return NextResponse.redirect(
      new URL(
        "/?auth_error=Missing+OAuth+authorization+code.#auth-switcher",
        url.origin
      )
    );
  }

  try {
    const supabase = await createClient();
    const { data, error } = await supabase.auth.exchangeCodeForSession(code);

    if (error || !data.user) {
      const msg = error?.message ?? "Failed to exchange OAuth code for session.";
      return NextResponse.redirect(
        new URL(`/?auth_error=${encodeURIComponent(msg)}#auth-switcher`, url.origin)
      );
    }

    // `on_auth_user_created` syncs public.users and public.students; ensure row exists as safety net
    const admin = createAdminClient();
    const authUser = data.user;
    const { data: syncedUser } = await admin
      .from("users")
      .select("user_id")
      .eq("user_id", authUser.id)
      .maybeSingle();

    if (!syncedUser && authUser.email) {
      const email = authUser.email.trim().toLowerCase();
      const fullName =
        (typeof authUser.user_metadata?.full_name === "string" &&
          authUser.user_metadata.full_name.trim()) ||
        (typeof authUser.user_metadata?.name === "string" &&
          authUser.user_metadata.name.trim()) ||
        email.split("@")[0];

      await admin.from("users").upsert(
        {
          user_id: authUser.id,
          email,
          password_hash: "google_oauth",
          role: "student",
        },
        { onConflict: "user_id" }
      );
      await admin.from("students").upsert(
        {
          student_id: authUser.id,
          enrollment_no: `GGL-${authUser.id.slice(0, 6).toUpperCase()}`,
          full_name: fullName,
          department: "ICT",
          semester: 6,
          cgpa: 8.0,
          active_backlogs: 0,
          is_placed: false,
          is_cgpa_verified: false,
        },
        { onConflict: "student_id" }
      );
    }

    const response = NextResponse.redirect(new URL(nextPath, url.origin));
    // Clear any leftover demo switcher cookie so Supabase Auth session takes priority
    response.cookies.delete(SESSION_COOKIE_NAME);
    return response;
  } catch (err) {
    const msg =
      err instanceof Error ? err.message : "Failed to complete Google sign-in.";
    return NextResponse.redirect(
      new URL(`/?auth_error=${encodeURIComponent(msg)}#auth-switcher`, url.origin)
    );
  }
}
