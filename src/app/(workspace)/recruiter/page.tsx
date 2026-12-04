import { Suspense } from "react";
import { DemoRoleSwitcher } from "@/components/auth/DemoRoleSwitcher";
import { RecruiterPortalClient } from "@/components/recruiter/RecruiterPortalClient";
import { getBackgroundSupabaseAccount } from "@/lib/auth/session";
import { loadRecruiterPortalData } from "@/lib/recruiter/data";

function RecruiterSkeleton() {
  return (
    <main className="mx-auto flex w-full max-w-6xl flex-1 flex-col gap-6 px-4 py-8 sm:px-8">
      <div className="h-28 animate-pulse rounded-2xl border border-[#ded3c2] bg-[#fbf8f2]" />
      <div className="h-96 animate-pulse rounded-2xl border border-[#ded3c2] bg-[#fbf8f2]" />
    </main>
  );
}

async function RecruiterPortalContent() {
  const [data, backgroundAccount] = await Promise.all([
    loadRecruiterPortalData(),
    getBackgroundSupabaseAccount(),
  ]);

  if (!data.session || data.session.role !== "recruiter" || !data.company) {
    return (
      <main className="mx-auto flex w-full max-w-4xl flex-1 flex-col gap-6 px-4 py-12 sm:px-8">
        <div className="rounded-2xl border border-[#dfd0b3] bg-[#f3ead8] p-6 text-sm text-[#2c241f]">
          <h1 className="font-serif text-xl font-medium">
            Recruiter Session Required
          </h1>
          <p className="mt-1 text-xs text-[#756b60]">
            {data.session
              ? `You are currently signed in as ${data.session.displayName} (${data.session.role}). Switch to Sample Recruiter below to manage internships and applicants.`
              : "No active session found. Choose Sample Recruiter below to open the Recruiter Portal."}
          </p>
        </div>

        <DemoRoleSwitcher
          activeSession={data.session}
          backgroundAccount={backgroundAccount}
        />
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
