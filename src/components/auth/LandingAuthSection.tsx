import { DemoRoleSwitcher } from "@/components/auth/DemoRoleSwitcher";
import { GoogleSignInCard } from "@/components/auth/GoogleSignInCard";
import { getActiveSession } from "@/lib/auth/session";

export function LandingAuthFallback() {
  return (
    <div className="grid gap-6 lg:grid-cols-12">
      <div className="h-64 animate-pulse rounded-2xl border border-[#ded3c2] bg-[#eee6d7] lg:col-span-7" />
      <div className="h-64 animate-pulse rounded-2xl border border-[#ded3c2] bg-[#eee6d7] lg:col-span-5" />
    </div>
  );
}

export async function LandingAuthSection({
  authError,
}: {
  authError?: string | null;
}) {
  const session = await getActiveSession();

  return (
    <section id="auth-switcher" className="space-y-5 scroll-mt-20">
      {session && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#c2c8a3] bg-[#d9ddc2]/50 px-5 py-3 text-sm">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-block h-2 w-2 rounded-full bg-[#687343]" />
            <span className="font-medium text-[#2c241f]">
              Active Session: {session.displayName}
            </span>
            <span className="text-[#756b60]">({session.email})</span>
          </div>
          <div className="flex items-center gap-2 font-mono text-xs text-[#535931]">
            <span className="rounded-md bg-[#fbf8f2] px-2 py-0.5">
              role={session.role}
            </span>
            <span className="rounded-md bg-[#fbf8f2] px-2 py-0.5">
              mode={session.authMode}
            </span>
          </div>
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-12">
        <div className="lg:col-span-7">
          <DemoRoleSwitcher activeSession={session} />
        </div>
        <div className="lg:col-span-5">
          <GoogleSignInCard initialAuthError={authError} />
        </div>
      </div>
    </section>
  );
}
