import Link from "next/link";
import { ArrowRight, Compass, LayoutDashboard } from "lucide-react";
import { getActiveSession } from "@/lib/auth/session";
import { DEMO_PERSONAS } from "@/types/auth";

export function HeroCtaFallback() {
  return (
    <div className="flex flex-wrap items-center gap-3 pt-1">
      <a
        href="#auth-switcher"
        className="inline-flex items-center gap-2 rounded-full bg-[#b9572d] px-6 py-3 text-sm font-semibold text-[#fbf8f2] shadow-2xs transition hover:bg-[#93401f]"
      >
        <span>Get started</span>
        <ArrowRight className="h-4 w-4" aria-hidden="true" />
      </a>
      <Link
        href="/dashboard"
        className="inline-flex items-center gap-2 rounded-full border border-[#ded3c2] bg-[#fbf8f2] px-5 py-3 text-sm font-semibold text-[#2c241f] transition hover:border-[#b9572d]/60 hover:bg-[#eee6d7]"
      >
        <Compass className="h-4 w-4 text-[#737843]" aria-hidden="true" />
        <span>Explore the platform</span>
      </Link>
    </div>
  );
}

export async function HeroCtaSlot() {
  const session = await getActiveSession();

  if (!session) {
    return <HeroCtaFallback />;
  }

  const portalHref = DEMO_PERSONAS[session.role].portalHref;

  return (
    <div className="flex flex-wrap items-center gap-3 pt-1">
      <Link
        href="/dashboard"
        className="inline-flex items-center gap-2 rounded-full bg-[#b9572d] px-6 py-3 text-sm font-semibold text-[#fbf8f2] shadow-2xs transition hover:bg-[#93401f]"
      >
        <LayoutDashboard className="h-4 w-4" aria-hidden="true" />
        <span>Go to dashboard</span>
      </Link>
      <Link
        href={portalHref}
        className="inline-flex items-center gap-2 rounded-full border border-[#ded3c2] bg-[#fbf8f2] px-5 py-3 text-sm font-semibold text-[#2c241f] transition hover:border-[#b9572d]/60 hover:bg-[#eee6d7]"
      >
        <span>Open {session.role} portal</span>
        <ArrowRight className="h-4 w-4" aria-hidden="true" />
      </Link>
    </div>
  );
}
