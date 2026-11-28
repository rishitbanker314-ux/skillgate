"use client";

import {
  RevealOnScroll,
  useInViewOnce,
  usePrefersReducedMotion,
} from "@/components/landing/MotionPrimitives";

export interface PipelineCounts {
  applied: number;
  screening: number;
  interview: number;
  offered: number;
  accepted: number;
}

export function ApplicationPipelineSection({
  counts,
}: {
  counts: PipelineCounts;
}) {
  const reduced = usePrefersReducedMotion();
  const { ref, inView } = useInViewOnce(0.2);
  const active = reduced || inView;

  const stages = [
    {
      label: "Applied",
      count: counts.applied,
      noun: counts.applied === 1 ? "application" : "applications",
      detail: "CGPA & skill eligibility checked cleanly",
      dotClass: "bg-[#b9572d]",
      pillClass: "border-[#dfc0b2] bg-[#f6e4dc] text-[#93401f]",
    },
    {
      label: "Screening",
      count: counts.screening,
      noun: counts.screening === 1 ? "application" : "applications",
      detail: "Shortlisted & quantitative round",
      dotClass: "bg-[#737843]",
      pillClass: "border-[#c2c8a3] bg-[#d9ddc2]/70 text-[#535931]",
    },
    {
      label: "Interview",
      count: counts.interview,
      noun: counts.interview === 1 ? "application" : "applications",
      detail: "Coding workspace & AI mock rubric",
      dotClass: "bg-[#8298aa]",
      pillClass: "border-[#c1d0db] bg-[#dce5eb] text-[#455b6c]",
    },
    {
      label: "Offer",
      count: counts.offered,
      noun: counts.offered === 1 ? "application" : "applications",
      detail: "Recruiter review & selection",
      dotClass: "bg-[#c8724b]",
      pillClass: "border-[#dfd0b3] bg-[#f3ead8] text-[#93401f]",
    },
    {
      label: "Accepted",
      count: counts.accepted,
      noun: counts.accepted === 1 ? "offer" : "offers",
      detail: "Confirmed placement milestone",
      dotClass: "bg-[#687343]",
      pillClass: "border-[#c2c8a3] bg-[#d9ddc2] text-[#535931]",
    },
  ];

  return (
    <section className="mx-auto max-w-6xl px-4 py-20 sm:px-8 sm:py-24">
      <RevealOnScroll className="max-w-2xl space-y-3">
        <p className="text-xs font-semibold tracking-wider text-[#737843] uppercase">
          Transparent Progression
        </p>
        <h2 className="font-serif text-3xl font-medium tracking-tight text-[#2c241f] sm:text-4xl">
          Every application has a next step.
        </h2>
        <p className="text-base text-[#756b60]">
          Follow every milestone from initial submission to accepted internship
          offer without guesswork.
        </p>
      </RevealOnScroll>

      <div ref={ref} className="relative mt-14">
        {/* Desktop Horizontal Progress Connector */}
        <div
          aria-hidden="true"
          className="absolute top-6 right-10 left-10 hidden h-0.5 overflow-hidden rounded-full bg-[#e9dcc8] lg:block"
        >
          <div
            className="h-full w-full origin-left bg-[#b9572d]/70"
            style={
              reduced
                ? { transform: "scaleX(1)" }
                : {
                    transform: active ? "scaleX(1)" : "scaleX(0)",
                    transition:
                      "transform 1100ms cubic-bezier(0.22, 1, 0.36, 1) 150ms",
                  }
            }
          />
        </div>

        <div className="relative grid gap-4 pl-6 before:absolute before:top-3 before:bottom-3 before:left-2 before:w-0.5 before:bg-[#ded3c2] lg:grid-cols-5 lg:pl-0 lg:before:hidden">
          {stages.map((stage, idx) => (
            <RevealOnScroll
              key={stage.label}
              delayMs={idx * 100}
              className="relative"
            >
              {/* Mobile Timeline Node */}
              <span
                aria-hidden="true"
                className={`absolute top-6 -left-[22px] h-3 w-3 rounded-full ring-4 ring-[#f7f1e8] lg:hidden ${stage.dotClass}`}
              />

              <div className="flex h-full flex-col justify-between rounded-2xl border border-[#ded3c2] bg-[#fbf8f2] p-5 shadow-2xs">
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span
                      aria-hidden="true"
                      className={`hidden h-3 w-3 rounded-full ring-4 ring-[#fbf8f2] lg:inline-block ${stage.dotClass}`}
                    />
                    <span
                      className={`rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${stage.pillClass}`}
                    >
                      {stage.label}
                    </span>
                  </div>

                  <p className="mt-4 font-serif text-2xl font-medium text-[#2c241f]">
                    {stage.count}{" "}
                    <span className="font-sans text-xs font-normal text-[#756b60]">
                      {stage.noun}
                    </span>
                  </p>
                </div>

                <p className="mt-3 text-xs leading-relaxed text-[#756b60]">
                  {stage.detail}
                </p>
              </div>
            </RevealOnScroll>
          ))}
        </div>
      </div>
    </section>
  );
}
