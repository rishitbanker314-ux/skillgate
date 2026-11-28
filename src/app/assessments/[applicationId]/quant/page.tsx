import { Suspense } from "react";
import { QuantRunnerClient } from "@/components/assessments/QuantRunnerClient";
import { DemoRoleSwitcher } from "@/components/auth/DemoRoleSwitcher";
import { SqlInspectorHydrator } from "@/components/inspector/SqlInspectorHydrator";
import { loadQuantAssessmentData } from "@/lib/assessments/quant";

function QuantSkeleton() {
  return (
    <main className="mx-auto w-full max-w-5xl flex-1 space-y-6 px-4 py-8 sm:px-6">
      <div className="h-24 animate-pulse rounded-2xl border border-zinc-200 bg-zinc-100 dark:border-zinc-800 dark:bg-zinc-900" />
      <div className="grid gap-6 lg:grid-cols-12">
        <div className="h-80 animate-pulse rounded-2xl border border-zinc-200 bg-zinc-100 lg:col-span-8 dark:border-zinc-800 dark:bg-zinc-900" />
        <div className="h-64 animate-pulse rounded-2xl border border-zinc-200 bg-zinc-100 lg:col-span-4 dark:border-zinc-800 dark:bg-zinc-900" />
      </div>
    </main>
  );
}

async function QuantAssessmentContent({
  params,
}: {
  params: Promise<{ applicationId: string }>;
}) {
  const { applicationId } = await params;
  const context = await loadQuantAssessmentData(applicationId);

  if (!context.session || context.session.role !== "student") {
    return (
      <main className="mx-auto w-full max-w-4xl flex-1 space-y-6 px-4 py-12 sm:px-6">
        <div className="rounded-2xl border border-amber-300 bg-amber-50 p-6 text-sm text-amber-900 dark:border-amber-900/60 dark:bg-amber-950/40 dark:text-amber-200">
          <h1 className="text-lg font-semibold">Student Session Required</h1>
          <p className="mt-1 text-xs opacity-90">
            {context.session
              ? `You are currently signed in as ${context.session.displayName} (${context.session.role}). Switch to the Sample Student role below to take the Quant Round.`
              : "No active session found. Choose Sample Student below to open the Quant Round."}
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
        traceKey={`quant:${applicationId}:${context.existingResult?.attemptId ?? context.application?.status ?? "init"}`}
      />
      <QuantRunnerClient context={context} />
    </>
  );
}

export default function QuantAssessmentPage({
  params,
}: {
  params: Promise<{ applicationId: string }>;
}) {
  return (
    <Suspense fallback={<QuantSkeleton />}>
      <QuantAssessmentContent params={params} />
    </Suspense>
  );
}
