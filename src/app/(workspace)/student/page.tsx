import { Suspense } from "react";
import { DemoRoleSwitcher } from "@/components/auth/DemoRoleSwitcher";
import { StudentPortalClient } from "@/components/student/StudentPortalClient";
import { getBackgroundSupabaseAccount } from "@/lib/auth/session";
import { loadStudentPortalData } from "@/lib/student/data";

function StudentPortalSkeleton() {
  return (
    <main className="mx-auto w-full max-w-6xl flex-1 space-y-6 px-4 py-8 sm:px-8">
      <div className="h-28 animate-pulse rounded-2xl border border-[#ded3c2] bg-[#fbf8f2]" />
      <div className="grid gap-6 lg:grid-cols-12">
        <div className="h-96 animate-pulse rounded-2xl border border-[#ded3c2] bg-[#fbf8f2] lg:col-span-4" />
        <div className="h-96 animate-pulse rounded-2xl border border-[#ded3c2] bg-[#fbf8f2] lg:col-span-8" />
      </div>
    </main>
  );
}

async function StudentPortalContent() {
  const [data, backgroundAccount] = await Promise.all([
    loadStudentPortalData(),
    getBackgroundSupabaseAccount(),
  ]);

  if (!data.session || data.session.role !== "student" || !data.student) {
    return (
      <main className="mx-auto w-full max-w-4xl flex-1 space-y-6 px-4 py-12 sm:px-8">
        <div className="rounded-2xl border border-[#dfd0b3] bg-[#f3ead8] p-6 text-sm text-[#2c241f]">
          <h1 className="font-serif text-xl font-medium">
            Student Session Required
          </h1>
          <p className="mt-1 text-xs text-[#756b60]">
            {data.session
              ? `You are currently viewing as ${data.session.displayName} (${data.session.role}). ${
                  backgroundAccount
                    ? `Click "Resume My Account" below to return to ${backgroundAccount.displayName}, or switch to Sample Student.`
                    : "Switch to the Sample Student role below to inspect the Student Portal."
                }`
              : "No active session found. Choose Sample Student below to open the Student Portal."}
          </p>
        </div>

        <DemoRoleSwitcher
          activeSession={data.session}
          backgroundAccount={backgroundAccount}
        />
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
