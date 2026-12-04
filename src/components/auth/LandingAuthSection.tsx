import Link from "next/link";
import { cookies } from "next/headers";
import { DemoRoleSwitcher } from "@/components/auth/DemoRoleSwitcher";
import { GoogleSignInCard } from "@/components/auth/GoogleSignInCard";
import {
  getActiveSession,
  getBackgroundSupabaseAccount,
  PENDING_REG_COOKIE_NAME,
} from "@/lib/auth/session";
import { getExtendedProfile } from "@/lib/profile/store";
import type { PendingRegistrationData } from "@/types/auth";

export function LandingAuthFallback() {
  return (
    <div className="grid gap-6 lg:grid-cols-12">
      <div className="h-72 animate-pulse rounded-2xl border border-[#ded3c2] bg-[#eee6d7] lg:col-span-6" />
      <div className="h-72 animate-pulse rounded-2xl border border-[#ded3c2] bg-[#eee6d7] lg:col-span-6" />
    </div>
  );
}

function parsePendingCookie(
  raw: string | undefined
): PendingRegistrationData | null {
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as PendingRegistrationData;
    return parsed?.fullName ? parsed : null;
  } catch {
    return null;
  }
}

export async function LandingAuthSection({
  authError,
}: {
  authError?: string | null;
}) {
  const [session, backgroundAccount, cookieStore] = await Promise.all([
    getActiveSession(),
    getBackgroundSupabaseAccount(),
    cookies(),
  ]);
  const initialRegistration = parsePendingCookie(
    cookieStore.get(PENDING_REG_COOKIE_NAME)?.value
  );
  const extendedProfile = session
    ? await getExtendedProfile(session.userId)
    : null;

  return (
    <section id="auth-switcher" className="space-y-5 scroll-mt-20">
      {session && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#c2c8a3] bg-[#d9ddc2]/50 px-5 py-3 text-sm">
          <div className="flex flex-wrap items-center gap-2.5">
            {session.avatarUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={session.avatarUrl}
                alt={session.displayName}
                referrerPolicy="no-referrer"
                className="h-6 w-6 rounded-full border border-[#c2c8a3] object-cover"
              />
            ) : (
              <span className="inline-block h-2 w-2 rounded-full bg-[#687343]" />
            )}
            <span className="font-medium text-[#2c241f]">
              Signed in as {session.displayName}
            </span>
            <span className="text-[#756b60]">({session.email})</span>
          </div>
          <div className="flex flex-wrap items-center gap-2 font-mono text-xs text-[#535931]">
            <span className="rounded-md bg-[#fbf8f2] px-2 py-0.5">
              role={session.role}
            </span>
            <span className="rounded-md bg-[#fbf8f2] px-2 py-0.5">
              mode={session.authMode}
            </span>
            <Link
              href="/profile"
              className="rounded-md bg-[#b9572d] px-2.5 py-0.5 font-sans font-semibold text-[#fbf8f2] transition hover:bg-[#93401f]"
            >
              View Profile
            </Link>
          </div>
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-12">
        <div className="min-w-0 lg:col-span-6">
          <DemoRoleSwitcher
            activeSession={session}
            backgroundAccount={backgroundAccount}
          />
        </div>
        <div className="min-w-0 lg:col-span-6">
          <GoogleSignInCard
            initialAuthError={authError}
            activeSession={session}
            extendedProfile={extendedProfile}
            initialRegistration={initialRegistration}
          />
        </div>
      </div>
    </section>
  );
}
