import { Suspense } from "react";
import { AdminPortalClient } from "@/components/admin/AdminPortalClient";
import { DemoRoleSwitcher } from "@/components/auth/DemoRoleSwitcher";
import { getBackgroundSupabaseAccount } from "@/lib/auth/session";
import { loadAdminPortalData } from "@/lib/admin/data";

function AdminSkeleton() {
  return (
    <main className="mx-auto flex w-full max-w-6xl flex-1 flex-col gap-6 px-4 py-8 sm:px-8">
      <div className="h-28 animate-pulse rounded-2xl border border-[#ded3c2] bg-[#fbf8f2]" />
      <div className="h-72 animate-pulse rounded-2xl border border-[#ded3c2] bg-[#fbf8f2]" />
      <div className="h-72 animate-pulse rounded-2xl border border-[#ded3c2] bg-[#fbf8f2]" />
    </main>
  );
}

async function AdminPortalContent() {
  const [data, backgroundAccount] = await Promise.all([
    loadAdminPortalData(),
    getBackgroundSupabaseAccount(),
  ]);

  if (!data.session || data.session.role !== "admin") {
    return (
      <main className="mx-auto flex w-full max-w-4xl flex-1 flex-col gap-6 px-4 py-12 sm:px-8">
        <div className="rounded-2xl border border-[#dfd0b3] bg-[#f3ead8] p-6 text-sm text-[#2c241f]">
          <h1 className="font-serif text-xl font-medium">
            Placement Admin Session Required
          </h1>
          <p className="mt-1 text-xs text-[#756b60]">
            {data.session
              ? `You are currently signed in as ${data.session.displayName} (${data.session.role}). Switch to Placement Admin below to verify certificates and inspect campus analytics.`
              : "No active session found. Choose Placement Admin below to open the Admin Portal."}
          </p>
        </div>

        <DemoRoleSwitcher
          activeSession={data.session}
          backgroundAccount={backgroundAccount}
        />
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
