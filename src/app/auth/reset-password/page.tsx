import { Suspense } from "react";
import { ResetPasswordClient } from "@/components/auth/ResetPasswordClient";
import { createClient } from "@/lib/supabase/server";

function ResetPasswordFallback() {
  return (
    <div className="mx-auto h-72 max-w-md animate-pulse rounded-2xl border border-[#ded3c2] bg-[#fbf8f2]" />
  );
}

async function ResetPasswordLoader({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const [resolved, supabase] = await Promise.all([searchParams, createClient()]);
  const {
    data: { user },
  } = await supabase.auth.getUser();

  return (
    <ResetPasswordClient
      email={user?.email ?? null}
      initialError={resolved.error ?? null}
    />
  );
}

export default function ResetPasswordPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  return (
    <main className="mx-auto w-full max-w-4xl flex-1 px-4 py-12 sm:px-8">
      <Suspense fallback={<ResetPasswordFallback />}>
        <ResetPasswordLoader searchParams={searchParams} />
      </Suspense>
    </main>
  );
}
