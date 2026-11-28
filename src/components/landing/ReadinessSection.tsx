"use client";

import Link from "next/link";
import { ArrowRight } from "lucide-react";
import {
  AnimatedCounter,
  AnimatedProgressBar,
  RevealOnScroll,
  useInViewOnce,
  usePrefersReducedMotion,
} from "@/components/landing/MotionPrimitives";

const DIMENSIONS = [
  { label: "Technical Skills", value: 8, max: 10, color: "bg-[#b9572d]" },
  { label: "Communication", value: 3, max: 5, color: "bg-[#737843]" },
  { label: "Problem Solving", value: 4, max: 5, color: "bg-[#8298aa]" },
  { label: "Teamwork", value: 4, max: 5, color: "bg-[#9c7853]" },
] as const;

export function ReadinessSection({
  overallPct = 78,
}: {
  overallPct?: number;
}) {
  const reduced = usePrefersReducedMotion();
  const { ref, inView } = useInViewOnce(0.2);

  const radius = 58;
  const circumference = 2 * Math.PI * radius;
  const clamped = Math.max(0, Math.min(100, overallPct));
  const strokeOffset = circumference - (clamped / 100) * circumference;
  const active = reduced || inView;

  return (
    <section className="border-y border-[#ded3c2]/80 bg-[#eee6d7]/40 px-4 py-20 sm:px-8 sm:py-24">
      <div className="mx-auto grid max-w-6xl items-center gap-12 lg:grid-cols-12">
        <RevealOnScroll className="min-w-0 space-y-4 lg:col-span-5">
          <p className="text-xs font-semibold tracking-wider text-[#b9572d] uppercase">
            Readiness Clarity
          </p>
          <h2 className="font-serif text-3xl font-medium tracking-tight text-[#2c241f] sm:text-4xl">
            Know where you stand.
            <span className="mt-1 block text-[#756b60]">
              Know what comes next.
            </span>
          </h2>
          <p className="text-base leading-relaxed text-[#756b60]">
            Your progress becomes clearer when every step is visible.
          </p>
          <div className="pt-2">
            <Link
              href="/student"
              className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#2c241f] underline decoration-[#ded3c2] underline-offset-4 transition hover:text-[#b9572d]"
            >
              <span>Inspect live readiness report</span>
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
          </div>
        </RevealOnScroll>

        <RevealOnScroll delayMs={120} className="min-w-0 lg:col-span-7">
          <div
            ref={ref}
            className="rounded-3xl border border-[#ded3c2] bg-[#fbf8f2] p-6 shadow-2xs sm:p-8"
          >
            <div className="flex flex-col items-center gap-8 sm:flex-row">
              <div className="relative flex h-40 w-40 shrink-0 items-center justify-center">
                <svg
                  viewBox="0 0 136 136"
                  className="-rotate-90 h-full w-full"
                  aria-hidden="true"
                >
                  <circle
                    cx="68"
                    cy="68"
                    r={radius}
                    fill="none"
                    stroke="#e9dcc8"
                    strokeWidth="12"
                  />
                  <circle
                    cx="68"
                    cy="68"
                    r={radius}
                    fill="none"
                    stroke="#b9572d"
                    strokeWidth="12"
                    strokeLinecap="round"
                    strokeDasharray={circumference}
                    strokeDashoffset={active ? strokeOffset : circumference}
                    style={
                      reduced
                        ? undefined
                        : {
                            transition:
                              "stroke-dashoffset 1100ms cubic-bezier(0.22, 1, 0.36, 1) 180ms",
                          }
                    }
                  />
                </svg>
                <div className="absolute inset-0 flex flex-col items-center justify-center">
                  <AnimatedCounter
                    target={clamped}
                    suffix="%"
                    delayMs={180}
                    className="text-3xl font-bold text-[#2c241f]"
                  />
                  <span className="mt-0.5 text-xs text-[#756b60]">
                    Overall readiness
                  </span>
                </div>
              </div>

              <div className="w-full flex-1 space-y-4">
                {DIMENSIONS.map((dim, idx) => (
                  <div key={dim.label}>
                    <div className="mb-1.5 flex items-center justify-between text-xs">
                      <span className="font-medium text-[#2c241f]">
                        {dim.label}
                      </span>
                      <span className="font-mono text-[#756b60]">
                        {dim.value} / {dim.max}
                      </span>
                    </div>
                    <AnimatedProgressBar
                      value={dim.value}
                      max={dim.max}
                      barClassName={dim.color}
                      delayMs={160 + idx * 120}
                      label={dim.label}
                    />
                  </div>
                ))}
              </div>
            </div>
          </div>
        </RevealOnScroll>
      </div>
    </section>
  );
}
