"use client";

import Link from "next/link";
import { ArrowRight, Briefcase, GraduationCap, ShieldCheck } from "lucide-react";
import { RevealOnScroll } from "@/components/landing/MotionPrimitives";

export function RoleSection() {
  return (
    <section
      id="roles"
      className="border-y border-[#ded3c2]/80 bg-[#fbf8f2]/65 px-4 py-20 sm:px-8 sm:py-24"
    >
      <div className="mx-auto max-w-6xl">
        <RevealOnScroll className="max-w-2xl space-y-3">
          <p className="text-xs font-semibold tracking-wider text-[#b9572d] uppercase">
            Built for the Entire Campus
          </p>
          <h2 className="font-serif text-3xl font-medium tracking-tight text-[#2c241f] sm:text-4xl">
            One platform.
            <span className="mt-1 block text-[#756b60]">
              Three connected experiences.
            </span>
          </h2>
        </RevealOnScroll>

        <div className="mt-12 grid gap-6 lg:grid-cols-3">
          {/* Student Card */}
          <RevealOnScroll delayMs={0}>
            <div className="group flex h-full flex-col justify-between rounded-3xl border border-[#ded3c2] bg-[#fbf8f2] p-7 shadow-2xs transition-all duration-300 hover:-translate-y-1 hover:shadow-md">
              <div>
                <div className="flex items-center justify-between">
                  <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-[#f4dfd5] text-[#b9572d]">
                    <GraduationCap className="h-5 w-5" aria-hidden="true" />
                  </span>
                  <span className="rounded-full border border-[#ded3c2] bg-[#f7f1e8] px-2.5 py-0.5 text-[11px] font-medium text-[#756b60]">
                    For Students
                  </span>
                </div>

                {/* Subtle Interface Shape Illustration */}
                <div
                  aria-hidden="true"
                  className="mt-5 space-y-2 rounded-2xl border border-[#ded3c2]/75 bg-[#f7f1e8]/80 p-3.5"
                >
                  <div className="flex items-center justify-between text-[11px] text-[#756b60]">
                    <span>Profile &amp; Skills</span>
                    <span className="font-mono text-[#b9572d]">88% match</span>
                  </div>
                  <div className="h-2 w-4/5 rounded-full bg-[#e9dcc8]">
                    <div className="h-full w-3/4 rounded-full bg-[#b9572d]" />
                  </div>
                  <div className="flex gap-1.5 pt-1">
                    <span className="h-4 w-14 rounded-md bg-[#d9ddc2]" />
                    <span className="h-4 w-12 rounded-md bg-[#dce5eb]" />
                  </div>
                </div>

                <h3 className="mt-6 font-serif text-2xl font-medium text-[#2c241f]">
                  Student
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-[#756b60]">
                  Build your profile, practice your skills, and manage every
                  opportunity in one place.
                </p>
              </div>

              <div className="mt-7">
                <Link
                  href="/student"
                  className="inline-flex items-center gap-1.5 rounded-full bg-[#b9572d] px-4 py-2.5 text-xs font-semibold text-[#fbf8f2] transition hover:bg-[#93401f]"
                >
                  <span>Explore Student Portal</span>
                  <ArrowRight
                    className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5"
                    aria-hidden="true"
                  />
                </Link>
              </div>
            </div>
          </RevealOnScroll>

          {/* Recruiter Card */}
          <RevealOnScroll delayMs={110}>
            <div
              id="for-recruiters"
              className="group flex h-full scroll-mt-24 flex-col justify-between rounded-3xl border border-[#ded3c2] bg-[#fbf8f2] p-7 shadow-2xs transition-all duration-300 hover:-translate-y-1 hover:shadow-md"
            >
              <div>
                <div className="flex items-center justify-between">
                  <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-[#dce5eb] text-[#455b6c]">
                    <Briefcase className="h-5 w-5" aria-hidden="true" />
                  </span>
                  <span className="rounded-full border border-[#c1d0db] bg-[#dce5eb]/60 px-2.5 py-0.5 text-[11px] font-medium text-[#455b6c]">
                    For Recruiters
                  </span>
                </div>

                {/* Subtle Interface Shape Illustration */}
                <div
                  aria-hidden="true"
                  className="mt-5 space-y-2 rounded-2xl border border-[#ded3c2]/75 bg-[#f7f1e8]/80 p-3.5"
                >
                  <div className="flex items-center justify-between text-[11px] text-[#756b60]">
                    <span>Candidate Leaderboard</span>
                    <span className="font-mono text-[#455b6c]">Priority</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="h-4 w-4 rounded-full bg-[#dce5eb]" />
                    <span className="h-2 flex-1 rounded-full bg-[#8298aa]/70" />
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="h-4 w-4 rounded-full bg-[#d9ddc2]" />
                    <span className="h-2 w-2/3 rounded-full bg-[#737843]/60" />
                  </div>
                </div>

                <h3 className="mt-6 font-serif text-2xl font-medium text-[#2c241f]">
                  Recruiter
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-[#756b60]">
                  Discover prepared candidates and manage your hiring pipeline
                  with clarity.
                </p>
              </div>

              <div className="mt-7">
                <Link
                  href="/recruiter"
                  className="inline-flex items-center gap-1.5 rounded-full border border-[#c1d0db] bg-[#dce5eb]/70 px-4 py-2.5 text-xs font-semibold text-[#2c241f] transition hover:bg-[#dce5eb]"
                >
                  <span>Explore Recruiter Portal</span>
                  <ArrowRight
                    className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5"
                    aria-hidden="true"
                  />
                </Link>
              </div>
            </div>
          </RevealOnScroll>

          {/* Admin Card */}
          <RevealOnScroll delayMs={220}>
            <div className="group flex h-full flex-col justify-between rounded-3xl border border-[#ded3c2] bg-[#fbf8f2] p-7 shadow-2xs transition-all duration-300 hover:-translate-y-1 hover:shadow-md">
              <div>
                <div className="flex items-center justify-between">
                  <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-[#d9ddc2] text-[#535931]">
                    <ShieldCheck className="h-5 w-5" aria-hidden="true" />
                  </span>
                  <span className="rounded-full border border-[#c2c8a3] bg-[#d9ddc2]/60 px-2.5 py-0.5 text-[11px] font-medium text-[#535931]">
                    For Campus Admin
                  </span>
                </div>

                {/* Subtle Interface Shape Illustration */}
                <div
                  aria-hidden="true"
                  className="mt-5 space-y-2 rounded-2xl border border-[#ded3c2]/75 bg-[#f7f1e8]/80 p-3.5"
                >
                  <div className="flex items-center justify-between text-[11px] text-[#756b60]">
                    <span>Verification &amp; Analytics</span>
                    <span className="font-mono text-[#535931]">Verified</span>
                  </div>
                  <div className="grid grid-cols-3 gap-1.5 pt-0.5">
                    <span className="h-6 rounded-md bg-[#d9ddc2]" />
                    <span className="h-6 rounded-md bg-[#e9dcc8]" />
                    <span className="h-6 rounded-md bg-[#dce5eb]" />
                  </div>
                </div>

                <h3 className="mt-6 font-serif text-2xl font-medium text-[#2c241f]">
                  Admin
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-[#756b60]">
                  Oversee placements, permissions, and the entire campus
                  ecosystem.
                </p>
              </div>

              <div className="mt-7">
                <Link
                  href="/admin"
                  className="inline-flex items-center gap-1.5 rounded-full border border-[#c2c8a3] bg-[#d9ddc2]/70 px-4 py-2.5 text-xs font-semibold text-[#2c241f] transition hover:bg-[#d9ddc2]"
                >
                  <span>Explore Admin Portal</span>
                  <ArrowRight
                    className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5"
                    aria-hidden="true"
                  />
                </Link>
              </div>
            </div>
          </RevealOnScroll>
        </div>
      </div>
    </section>
  );
}
