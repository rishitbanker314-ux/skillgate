"use client";

import type { ReactNode } from "react";
import {
  HeroDashboardPreview,
  type PreviewMetrics,
} from "@/components/landing/HeroDashboardPreview";
import { FadeIn, ParallaxLayer } from "@/components/landing/MotionPrimitives";

export function HeroSection({
  previewMetrics,
  ctaSlot,
}: {
  previewMetrics: PreviewMetrics;
  ctaSlot: ReactNode;
}) {
  return (
    <section
      id="why-skillgate"
      className="relative overflow-hidden px-4 pt-10 pb-16 sm:px-8 sm:pt-14 sm:pb-24"
    >
      {/* Soft Abstract Paper Panels in Background */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 overflow-hidden"
      >
        <ParallaxLayer
          speed={0.05}
          className="absolute -top-12 right-[6%] h-72 w-72 rounded-3xl border border-[#ded3c2]/70 bg-[#eee6d7]/55"
        >
          <div className="h-full w-full" />
        </ParallaxLayer>
        <ParallaxLayer
          speed={-0.04}
          className="absolute bottom-8 left-[3%] h-48 w-64 rounded-3xl border border-[#ded3c2]/60 bg-[#e9dcc8]/45"
        >
          <div className="h-full w-full" />
        </ParallaxLayer>
      </div>

      <div className="relative mx-auto grid max-w-6xl items-center gap-12 lg:grid-cols-12 lg:gap-10">
        {/* Left: Editorial Copy & CTAs */}
        <ParallaxLayer speed={-0.03} className="space-y-6 lg:col-span-6">
          <FadeIn delayMs={150} durationMs={500}>
            <span className="inline-flex items-center gap-2 rounded-full border border-[#ded3c2] bg-[#fbf8f2] px-3 py-1 text-xs font-medium text-[#756b60]">
              <span className="h-1.5 w-1.5 rounded-full bg-[#737843]" />
              University Career &amp; Placement Studio
            </span>
          </FadeIn>

          <h1 className="font-serif text-4xl font-medium tracking-tight text-[#2c241f] sm:text-5xl lg:text-[54px] lg:leading-[1.08]">
            <FadeIn delayMs={250} durationMs={650} blur>
              <span className="block">Build skills.</span>
            </FadeIn>
            <FadeIn delayMs={380} durationMs={650} blur>
              <span className="block">Find momentum.</span>
            </FadeIn>
            <FadeIn delayMs={500} durationMs={700} blur>
              <span className="mt-2 block text-2xl font-normal text-[#756b60] sm:text-3xl">
                A clearer path from learning to opportunity.
              </span>
            </FadeIn>
          </h1>

          <FadeIn delayMs={650} durationMs={650}>
            <p className="max-w-xl text-base leading-relaxed text-[#756b60]">
              SkillGate helps students build real skills, practice with
              confidence, and move from preparation to meaningful internships.
            </p>
          </FadeIn>

          <FadeIn delayMs={780} durationMs={650}>
            {ctaSlot}
          </FadeIn>

          <FadeIn delayMs={900} durationMs={600}>
            <p className="text-xs font-medium tracking-wide text-[#756b60]">
              Skills. Practice. Applications. Progress.
            </p>
          </FadeIn>
        </ParallaxLayer>

        {/* Right: Animated Warm Editorial Dashboard Preview */}
        <div className="lg:col-span-6">
          <HeroDashboardPreview metrics={previewMetrics} />
        </div>
      </div>
    </section>
  );
}
