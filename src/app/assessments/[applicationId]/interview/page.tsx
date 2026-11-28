import { Suspense } from "react";
import { DemoRoleSwitcher } from "@/components/auth/DemoRoleSwitcher";
import { SqlInspectorHydrator } from "@/components/inspector/SqlInspectorHydrator";
import { MockInterviewClient } from "@/components/interview/MockInterviewClient";
import { loadOfficialInterviewData } from "@/lib/assessments/interview";

function InterviewSkeleton() {
  return (
    <main className="mx-auto w-full max-w-5xl flex-1 space-y-6 px-4 py-8 sm:px-8">
      <div className="h-24 animate-pulse rounded-2xl border border-[#ded3c2] bg-[#fbf8f2]" />
      <div className="h-96 animate-pulse rounded-2xl border border-[#ded3c2] bg-[#fbf8f2]" />
    </main>
  );
}

async function OfficialInterviewContent({
  params,
}: {
  params: Promise<{ applicationId: string }>;
}) {
  const { applicationId } = await params;
  const context = await loadOfficialInterviewData(applicationId);

  if (!context.session || context.session.role !== "student") {
    return (
      <main className="mx-auto w-full max-w-4xl flex-1 space-y-6 px-4 py-12 sm:px-8">
        <div className="rounded-2xl border border-[#dfd0b3] bg-[#f3ead8] p-6 text-sm text-[#2c241f]">
          <h1 className="font-serif text-xl font-medium">
            Student Session Required
          </h1>
          <p className="mt-1 text-xs text-[#756b60]">
            {context.session
              ? `You are currently signed in as ${context.session.displayName} (${context.session.role}). Switch to the Sample Student role below to start the AI Mock Interview.`
              : "No active session found. Choose Sample Student below to open the AI Mock Interview."}
          </p>
        </div>

        <DemoRoleSwitcher activeSession={context.session} />
      </main>
    );
  }

  return (
    <>
      <SqlInspectorHydrator
        events={context.initialTrace}
        traceKey={`interview:${applicationId}:${context.existingResult?.sessionId ?? context.application?.status ?? "init"}`}
      />
      <MockInterviewClient context={context} />
    </>
  );
}

export default function OfficialInterviewPage({
  params,
}: {
  params: Promise<{ applicationId: string }>;
}) {
  return (
    <Suspense fallback={<InterviewSkeleton />}>
      <OfficialInterviewContent params={params} />
    </Suspense>
  );
}
