import { Suspense } from "react";
import { DemoRoleSwitcher } from "@/components/auth/DemoRoleSwitcher";
import { SqlInspectorHydrator } from "@/components/inspector/SqlInspectorHydrator";
import { MockInterviewClient } from "@/components/interview/MockInterviewClient";
import { loadPracticeInterviewData } from "@/lib/assessments/interview";
import { getBackgroundSupabaseAccount } from "@/lib/auth/session";

function PracticeSkeleton() {
  return (
    <main className="mx-auto w-full max-w-5xl flex-1 space-y-6 px-4 py-8 sm:px-8">
      <div className="h-24 animate-pulse rounded-2xl border border-[#ded3c2] bg-[#fbf8f2]" />
      <div className="h-96 animate-pulse rounded-2xl border border-[#ded3c2] bg-[#fbf8f2]" />
    </main>
  );
}

async function PracticeInterviewContent() {
  const [context, backgroundAccount] = await Promise.all([
    loadPracticeInterviewData(),
    getBackgroundSupabaseAccount(),
  ]);

  if (!context.session || context.session.role !== "student") {
    return (
      <main className="mx-auto w-full max-w-4xl flex-1 space-y-6 px-4 py-12 sm:px-8">
        <div className="rounded-2xl border border-[#dfd0b3] bg-[#f3ead8] p-6 text-sm text-[#2c241f]">
          <h1 className="font-serif text-xl font-medium">
            Student Session Required
          </h1>
          <p className="mt-1 text-xs text-[#756b60]">
            {context.session
              ? `You are currently signed in as ${context.session.displayName} (${context.session.role}). Switch to the Sample Student role below to practice with the AI Mock Interviewer.`
              : "No active session found. Choose Sample Student below to open Practice AI Mock Interview."}
          </p>
        </div>

        <DemoRoleSwitcher
          activeSession={context.session}
          backgroundAccount={backgroundAccount}
        />
      </main>
    );
  }

  return (
    <>
      <SqlInspectorHydrator
        events={context.initialTrace}
        traceKey={`practice:${context.session.userId}:${context.recentSessions.length}`}
      />
      <MockInterviewClient context={context} />
    </>
  );
}

export default function PracticeInterviewPage() {
  return (
    <Suspense fallback={<PracticeSkeleton />}>
      <PracticeInterviewContent />
    </Suspense>
  );
}
