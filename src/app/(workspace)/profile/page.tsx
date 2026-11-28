import Link from "next/link";
import { Suspense } from "react";
import { DemoRoleSwitcher } from "@/components/auth/DemoRoleSwitcher";
import { ProfilePageClient } from "@/components/profile/ProfilePageClient";
import { loadProfilePageData } from "@/lib/profile/data";

function ProfileSkeleton() {
  return (
    <main className="mx-auto w-full max-w-6xl flex-1 space-y-6 px-4 py-8 sm:px-8">
      <div className="h-40 animate-pulse rounded-2xl border border-[#ded3c2] bg-[#fbf8f2]" />
      <div className="grid gap-6 lg:grid-cols-12">
        <div className="h-96 animate-pulse rounded-2xl border border-[#ded3c2] bg-[#fbf8f2] lg:col-span-7" />
        <div className="h-96 animate-pulse rounded-2xl border border-[#ded3c2] bg-[#fbf8f2] lg:col-span-5" />
      </div>
    </main>
  );
}

async function ProfileContent({
  searchParams,
}: {
  searchParams: Promise<{ registered?: string }>;
}) {
  const [data, resolvedParams] = await Promise.all([
    loadProfilePageData(),
    searchParams,
  ]);

  if (!data.session) {
    return (
      <main className="mx-auto w-full max-w-4xl flex-1 space-y-6 px-4 py-12 sm:px-8">
        <div className="rounded-2xl border border-[#dfd0b3] bg-[#f3ead8] p-6 text-sm text-[#2c241f]">
          <h1 className="font-serif text-xl font-medium">
            Sign In or Register to View Your Profile
          </h1>
          <p className="mt-1 text-xs text-[#756b60]">
            Register as a student and sign in with Google on the Overview page,
            or select a demo role below to inspect and edit stored profile
            information and social links.
          </p>
          <div className="mt-4">
            <Link
              href="/#auth-switcher"
              className="inline-flex items-center rounded-xl bg-[#b9572d] px-4 py-2 text-xs font-semibold text-[#fbf8f2] transition hover:bg-[#93401f]"
            >
              Register &amp; Sign In with Google →
            </Link>
          </div>
        </div>

        <DemoRoleSwitcher activeSession={null} />
      </main>
    );
  }

  return (
    <ProfilePageClient
      data={data}
      justRegistered={resolvedParams.registered === "1"}
    />
  );
}

export default function ProfilePage({
  searchParams,
}: {
  searchParams: Promise<{ registered?: string }>;
}) {
  return (
    <Suspense fallback={<ProfileSkeleton />}>
      <ProfileContent searchParams={searchParams} />
    </Suspense>
  );
}
