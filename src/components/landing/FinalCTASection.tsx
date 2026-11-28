import Link from "next/link";
import { ArrowRight, LayoutDashboard } from "lucide-react";
import { RevealOnScroll } from "@/components/landing/MotionPrimitives";
import { DEMO_PERSONAS, type SkillGateSession } from "@/types/auth";

export function FinalCTASection({
  session,
}: {
  session: SkillGateSession | null;
}) {
  const portalHref = session
    ? DEMO_PERSONAS[session.role].portalHref
    : "/student";

  return (
    <section className="mx-auto max-w-6xl px-4 pb-16 sm:px-8">
      <RevealOnScroll>
        <div className="rounded-3xl bg-[#b9572d] px-6 py-12 text-[#fbf8f2] shadow-sm sm:px-12 sm:py-16">
          <div className="flex flex-col justify-between gap-8 lg:flex-row lg:items-center">
            <div className="max-w-2xl space-y-3">
              <h2 className="font-serif text-3xl font-medium tracking-tight sm:text-4xl">
                Your next opportunity starts with the next step.
              </h2>
              <p className="text-sm leading-relaxed text-[#fbf8f2]/85 sm:text-base">
                Build your skills, practice with confidence, and make your
                progress visible.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              {session ? (
                <Link
                  href={portalHref}
                  className="inline-flex items-center gap-2 rounded-full bg-[#fbf8f2] px-6 py-3 text-sm font-semibold text-[#2c241f] transition hover:bg-[#eee6d7]"
                >
                  <span>Open {session.role} portal</span>
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </Link>
              ) : (
                <a
                  href="#auth-switcher"
                  className="inline-flex items-center gap-2 rounded-full bg-[#fbf8f2] px-6 py-3 text-sm font-semibold text-[#2c241f] transition hover:bg-[#eee6d7]"
                >
                  <span>Get started</span>
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </a>
              )}

              <Link
                href="/dashboard"
                className="inline-flex items-center gap-2 rounded-full border border-[#fbf8f2]/40 bg-[#93401f]/40 px-5 py-3 text-sm font-semibold text-[#fbf8f2] transition hover:bg-[#93401f]"
              >
                <LayoutDashboard className="h-4 w-4" aria-hidden="true" />
                <span>Go to dashboard</span>
              </Link>
            </div>
          </div>
        </div>
      </RevealOnScroll>
    </section>
  );
}
