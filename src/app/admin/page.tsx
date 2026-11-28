import { Suspense } from "react";
import { AdminPortalClient } from "@/components/admin/AdminPortalClient";
import { DemoRoleSwitcher } from "@/components/auth/DemoRoleSwitcher";
import { loadAdminPortalData } from "@/lib/admin/data";

function AdminSkeleton() {
  return (
    <main className="mx-auto flex w-full max-w-7xl flex-1 flex-col gap-6 px-4 py-8 sm:px-6">
      <div className="h-28 animate-pulse rounded-2xl border border-zinc-200 bg-zinc-100 dark:border-zinc-800 dark:bg-zinc-900" />
      <div className="h-72 animate-pulse rounded-2xl border border-zinc-200 bg-zinc-100 dark:border-zinc-800 dark:bg-zinc-900" />
      <div className="h-72 animate-pulse rounded-2xl border border-zinc-200 bg-zinc-100 dark:border-zinc-800 dark:bg-zinc-900" />
    </main>
  );
}

async function AdminPortalContent() {
  const data = await loadAdminPortalData();

  if (!data.session || data.session.role !== "admin") {
    return (
      <main className="mx-auto flex w-full max-w-4xl flex-1 flex-col gap-6 px-4 py-12 sm:px-6">
        <div className="rounded-2xl border border-amber-300 bg-amber-50 p-6 text-sm text-amber-900 dark:border-amber-900/60 dark:bg-amber-950/40 dark:text-amber-200">
          <h1 className="text-lg font-semibold">
            Placement Admin Session Required
          </h1>
          <p className="mt-1 text-xs opacity-90">
            {data.session
              ? `You are currently signed in as ${data.session.displayName} (${data.session.role}). Switch to Placement Admin below to verify certificates and inspect campus analytics.`
              : "No active session found. Choose Placement Admin below to open the Admin Portal."}
          </p>
        </div>

        <DemoRoleSwitcher activeSession={data.session} />
      </main>
    );
  }

  return <AdminPortalClient data={data} />;
}

export default function AdminPortalPage() {
  return (
    <Suspense fallback={<AdminSkeleton />}>
      <AdminPortalContent />
    </Suspense>
  );
}
