"use client";

import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { RevealOnScroll } from "@/components/landing/MotionPrimitives";

const CARDS = [
  {
    number: "01",
    title: "Build your skills",
    description:
      "Track the abilities that matter for the roles you want.",
    href: "/student",
    surfaceClass: "border-[#dfc0b2] bg-[#f6ebe4]",
    badgeClass: "bg-[#b9572d]/12 text-[#93401f]",
    linkLabel: "Explore skills profile",
  },
  {
    number: "02",
    title: "Practice with confidence",
    description:
      "Prepare through realistic mock interviews and assessments.",
    href: "/student/practice",
    surfaceClass: "border-[#c9cfad] bg-[#eef0e1]",
    badgeClass: "bg-[#737843]/15 text-[#535931]",
    linkLabel: "Try mock practice",
  },
  {
    number: "03",
    title: "Move toward opportunity",
    description:
      "Discover internships and follow every application step.",
    href: "/dashboard",
    surfaceClass: "border-[#c1d0db] bg-[#e9eff3]",
    badgeClass: "bg-[#8298aa]/20 text-[#455b6c]",
    linkLabel: "View internship feed",
  },
] as const;

export function HowItWorksSection() {
  return (
    <section
      id="how-it-works"
      className="mx-auto max-w-6xl px-4 py-20 sm:px-8 sm:py-24"
    >
      <RevealOnScroll className="max-w-2xl space-y-3">
        <p className="text-xs font-semibold tracking-wider text-[#737843] uppercase">
          How SkillGate works
        </p>
        <h2 className="font-serif text-3xl font-medium tracking-tight text-[#2c241f] sm:text-4xl">
          From preparation to opportunity.
        </h2>
        <p className="text-base leading-relaxed text-[#756b60]">
          Everything students need to become more confident, more prepared, and
          more visible to the right opportunities.
        </p>
      </RevealOnScroll>

      <div className="mt-12 grid gap-6 md:grid-cols-3">
        {CARDS.map((card, idx) => (
          <RevealOnScroll key={card.number} delayMs={idx * 110}>
            <Link
              href={card.href}
              className={`group flex h-full flex-col justify-between rounded-3xl border p-7 shadow-2xs transition-all duration-300 hover:-translate-y-1 hover:shadow-md ${card.surfaceClass}`}
            >
              <div>
                <span
                  className={`inline-flex rounded-full px-2.5 py-0.5 font-mono text-xs font-semibold ${card.badgeClass}`}
                >
                  {card.number}
                </span>
                <h3 className="mt-5 font-serif text-2xl font-medium text-[#2c241f]">
                  {card.title}
                </h3>
                <p className="mt-3 text-sm leading-relaxed text-[#756b60]">
                  {card.description}
                </p>
              </div>

              <div className="mt-8 inline-flex items-center gap-1.5 text-xs font-semibold text-[#2c241f]">
                <span>{card.linkLabel}</span>
                <ArrowRight
                  className="h-3.5 w-3.5 transition-transform duration-300 group-hover:translate-x-1"
                  aria-hidden="true"
                />
              </div>
            </Link>
          </RevealOnScroll>
        ))}
      </div>
    </section>
  );
}
