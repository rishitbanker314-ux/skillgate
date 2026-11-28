import { Suspense } from "react";
import {
  LandingAuthFallback,
  LandingAuthSection,
} from "@/components/auth/LandingAuthSection";
import { OverviewDashboard } from "@/components/overview/OverviewDashboard";
import { loadOverviewDashboardData } from "@/lib/overview/data";

function OverviewSkeleton() {
  return (
    <div className="space-y-6">
      <div className="space-y-2">
        <div className="h-4 w-28 animate-pulse rounded bg-[#eee6d7]" />
        <div className="h-10 w-80 animate-pulse rounded-lg bg-[#eee6d7]" />
      </div>
      <div className="grid gap-4 sm:grid-cols-3">
        {Array.from({ length: 3 }).map((_, i) => (
          <div
            key={i}
            className="h-24 animate-pulse rounded-2xl border border-[#ded3c2] bg-[#fbf8f2]"
          />
        ))}
      </div>
      <div className="grid gap-6 lg:grid-cols-12">
        <div className="h-72 animate-pulse rounded-2xl border border-[#ded3c2] bg-[#fbf8f2] lg:col-span-7" />
        <div className="h-72 animate-pulse rounded-2xl border border-[#ded3c2] bg-[#fbf8f2] lg:col-span-5" />
      </div>
    </div>
  );
}

async function OverviewContent() {
  const data = await loadOverviewDashboardData();
  return <OverviewDashboard data={data} />;
}

async function AuthSectionLoader({
  searchParams,
}: {
  searchParams: Promise<{ auth_error?: string }>;
}) {
  const resolved = await searchParams;
  return <LandingAuthSection authError={resolved.auth_error ?? null} />;
}

export default function DashboardPage({
  searchParams,
}: {
  searchParams: Promise<{ auth_error?: string }>;
}) {
  return (
    <main className="mx-auto w-full max-w-6xl flex-1 space-y-10 px-4 py-8 sm:px-8">
      <Suspense fallback={<OverviewSkeleton />}>
        <OverviewContent />
      </Suspense>

      <Suspense fallback={<LandingAuthFallback />}>
        <AuthSectionLoader searchParams={searchParams} />
      </Suspense>
    </main>
  );
}
