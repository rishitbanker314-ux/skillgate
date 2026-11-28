import { Suspense } from "react";
import { DemoRoleSwitcher } from "@/components/auth/DemoRoleSwitcher";
import { RecruiterPortalClient } from "@/components/recruiter/RecruiterPortalClient";
import { loadRecruiterPortalData } from "@/lib/recruiter/data";

function RecruiterSkeleton() {
  return (
    <main className="mx-auto flex w-full max-w-7xl flex-1 flex-col gap-6 px-4 py-8 sm:px-6">
      <div className="h-28 animate-pulse rounded-2xl border border-zinc-200 bg-zinc-100 dark:border-zinc-800 dark:bg-zinc-900" />
      <div className="h-96 animate-pulse rounded-2xl border border-zinc-200 bg-zinc-100 dark:border-zinc-800 dark:bg-zinc-900" />
    </main>
  );
}

async function RecruiterPortalContent() {
  const data = await loadRecruiterPortalData();

  if (!data.session || data.session.role !== "recruiter" || !data.company) {
    return (
      <main className="mx-auto flex w-full max-w-4xl flex-1 flex-col gap-6 px-4 py-12 sm:px-6">
        <div className="rounded-2xl border border-amber-300 bg-amber-50 p-6 text-sm text-amber-900 dark:border-amber-900/60 dark:bg-amber-950/40 dark:text-amber-200">
          <h1 className="text-lg font-semibold">Recruiter Session Required</h1>
          <p className="mt-1 text-xs opacity-90">
            {data.session
              ? `You are currently signed in as ${data.session.displayName} (${data.session.role}). Switch to Sample Recruiter below to manage internships and applicants.`
              : "No active session found. Choose Sample Recruiter below to open the Recruiter Portal."}
          </p>
        </div>

        <DemoRoleSwitcher activeSession={data.session} />
      </main>
    );
  }

  return <RecruiterPortalClient data={data} />;
}

export default function RecruiterPortalPage() {
  return (
    <Suspense fallback={<RecruiterSkeleton />}>
      <RecruiterPortalContent />
    </Suspense>
  );
}
