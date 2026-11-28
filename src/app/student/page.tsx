import { Suspense } from "react";
import { DemoRoleSwitcher } from "@/components/auth/DemoRoleSwitcher";
import { StudentPortalClient } from "@/components/student/StudentPortalClient";
import { loadStudentPortalData } from "@/lib/student/data";

function StudentPortalSkeleton() {
  return (
    <main className="mx-auto w-full max-w-7xl flex-1 space-y-6 px-4 py-8 sm:px-6">
      <div className="h-28 animate-pulse rounded-2xl border border-zinc-200 bg-zinc-100 dark:border-zinc-800 dark:bg-zinc-900" />
      <div className="grid gap-6 lg:grid-cols-12">
        <div className="h-96 animate-pulse rounded-2xl border border-zinc-200 bg-zinc-100 lg:col-span-4 dark:border-zinc-800 dark:bg-zinc-900" />
        <div className="h-96 animate-pulse rounded-2xl border border-zinc-200 bg-zinc-100 lg:col-span-8 dark:border-zinc-800 dark:bg-zinc-900" />
      </div>
    </main>
  );
}

async function StudentPortalContent() {
  const data = await loadStudentPortalData();

  if (!data.session || data.session.role !== "student" || !data.student) {
    return (
      <main className="mx-auto w-full max-w-4xl flex-1 space-y-6 px-4 py-12 sm:px-6">
        <div className="rounded-2xl border border-amber-300 bg-amber-50 p-6 text-sm text-amber-900 dark:border-amber-900/60 dark:bg-amber-950/40 dark:text-amber-200">
          <h1 className="text-lg font-semibold">Student Session Required</h1>
          <p className="mt-1 text-xs opacity-90">
            {data.session
              ? `You are currently signed in as ${data.session.displayName} (${data.session.role}). Switch to the Sample Student role below to inspect the Student Portal.`
              : "No active session found. Choose Sample Student below to open the Student Portal."}
          </p>
        </div>

        <DemoRoleSwitcher activeSession={data.session} />
      </main>
    );
  }

  return <StudentPortalClient data={data} />;
}

export default function StudentPortalPage() {
  return (
    <Suspense fallback={<StudentPortalSkeleton />}>
      <StudentPortalContent />
    </Suspense>
  );
}
