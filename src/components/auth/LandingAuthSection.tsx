import { DemoRoleSwitcher } from "@/components/auth/DemoRoleSwitcher";
import { EmailLoginForm } from "@/components/auth/EmailLoginForm";
import { getActiveSession } from "@/lib/auth/session";

export function LandingAuthFallback() {
  return (
    <div className="grid gap-6 lg:grid-cols-12">
      <div className="h-64 animate-pulse rounded-2xl border border-zinc-200 bg-zinc-100 lg:col-span-7 dark:border-zinc-800 dark:bg-zinc-900" />
      <div className="h-64 animate-pulse rounded-2xl border border-zinc-200 bg-zinc-100 lg:col-span-5 dark:border-zinc-800 dark:bg-zinc-900" />
    </div>
  );
}

export async function LandingAuthSection() {
  const session = await getActiveSession();

  return (
    <div className="space-y-6">
      {session && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-emerald-500/30 bg-emerald-500/5 px-4 py-3 text-sm">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-block h-2 w-2 rounded-full bg-emerald-500" />
            <span className="font-medium text-zinc-900 dark:text-zinc-100">
              Active Session: {session.displayName}
            </span>
            <span className="text-zinc-500 dark:text-zinc-400">
              ({session.email})
            </span>
          </div>
          <div className="flex items-center gap-2 font-mono text-xs text-zinc-600 dark:text-zinc-300">
            <span className="rounded bg-zinc-200/70 px-2 py-0.5 dark:bg-zinc-800">
              role={session.role}
            </span>
            <span className="rounded bg-zinc-200/70 px-2 py-0.5 dark:bg-zinc-800">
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
          <EmailLoginForm />
        </div>
      </div>
    </div>
  );
}
