import { Suspense } from "react";
import {
  LandingAuthFallback,
  LandingAuthSection,
} from "@/components/auth/LandingAuthSection";
import { ApplicationPipelineSection } from "@/components/landing/ApplicationPipelineSection";
import { FinalCTASection } from "@/components/landing/FinalCTASection";
import {
  HeroCtaFallback,
  HeroCtaSlot,
} from "@/components/landing/HeroCtaSlot";
import type { PreviewMetrics } from "@/components/landing/HeroDashboardPreview";
import { HeroSection } from "@/components/landing/HeroSection";
import { HowItWorksSection } from "@/components/landing/HowItWorksSection";
import { LandingFooter } from "@/components/landing/LandingFooter";
import { LandingNavbar } from "@/components/landing/LandingNavbar";
import { MarqueeSection } from "@/components/landing/MarqueeSection";
import { ReadinessSection } from "@/components/landing/ReadinessSection";
import { RoleSection } from "@/components/landing/RoleSection";
import { TestimonialSection } from "@/components/landing/TestimonialSection";
import { getActiveSession } from "@/lib/auth/session";

const REPRESENTATIVE_PREVIEW: PreviewMetrics = {
  readinessPct: 78,
  technicalNumerator: 8,
  technicalDenominator: 10,
  communicationNumerator: 3,
  communicationDenominator: 5,
  pipeline: {
    applied: 7,
    screening: 5,
    interview: 3,
    offered: 2,
    accepted: 1,
  },
  activities: [
    {
      title: "Verified Skill Credential",
      subtitle: "PostgreSQL & Distributed Systems • Admin Verified",
      time: "2h ago",
      dot: "bg-[#737843]",
    },
    {
      title: "Mock Interview Completed",
      subtitle: "Backend Engineering • Gemini AI Rubric",
      time: "1d ago",
      dot: "bg-[#b9572d]",
    },
  ],
};

async function LandingNavbarLoader() {
  const session = await getActiveSession();
  return <LandingNavbar session={session} />;
}

async function FinalCtaLoader() {
  const session = await getActiveSession();
  return <FinalCTASection session={session} />;
}

async function LandingAuthLoader({
  searchParams,
}: {
  searchParams: Promise<{ auth_error?: string }>;
}) {
  const resolved = await searchParams;
  return <LandingAuthSection authError={resolved.auth_error ?? null} />;
}

export function LandingPage({
  searchParams,
}: {
  searchParams: Promise<{ auth_error?: string }>;
}) {
  return (
    <div className="flex min-h-screen w-full min-w-0 flex-col overflow-x-clip bg-[#f7f1e8] text-[#2c241f]">
      <Suspense fallback={<LandingNavbar session={null} />}>
        <LandingNavbarLoader />
      </Suspense>

      <main className="w-full min-w-0 flex-1 overflow-x-clip">
        <HeroSection
          previewMetrics={REPRESENTATIVE_PREVIEW}
          ctaSlot={
            <Suspense fallback={<HeroCtaFallback />}>
              <HeroCtaSlot />
            </Suspense>
          }
        />

        <MarqueeSection />

        <HowItWorksSection />

        <ReadinessSection overallPct={REPRESENTATIVE_PREVIEW.readinessPct} />

        <ApplicationPipelineSection counts={REPRESENTATIVE_PREVIEW.pipeline} />

        <RoleSection />

        <TestimonialSection />

        <Suspense fallback={<FinalCTASection session={null} />}>
          <FinalCtaLoader />
        </Suspense>

        {/* Live Account, Registration, Role Switcher & Google Sign-In Section */}
        <section className="mx-auto max-w-6xl px-4 pb-20 sm:px-8">
          <div className="mb-6 max-w-2xl space-y-2">
            <p className="text-xs font-semibold tracking-wider text-[#737843] uppercase">
              Enter Your Workspace
            </p>
            <h2 className="font-serif text-2xl font-medium text-[#2c241f] sm:text-3xl">
              Sign in, register, or switch demo roles.
            </h2>
            <p className="text-sm text-[#756b60]">
              Continue with your Google account, create a custom Student,
              Recruiter, or Admin login, or explore all three portals instantly.
            </p>
          </div>

          <Suspense fallback={<LandingAuthFallback />}>
            <LandingAuthLoader searchParams={searchParams} />
          </Suspense>
        </section>
      </main>

      <LandingFooter />
    </div>
  );
}
