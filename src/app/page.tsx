import { Suspense } from "react";
import {
  Code2,
  Database,
  FileSearch,
  GitBranch,
  Layers,
  ShieldCheck,
} from "lucide-react";
import {
  LandingAuthFallback,
  LandingAuthSection,
} from "@/components/auth/LandingAuthSection";

const STATUS_TIERS = [
  {
    color: "bg-red-500",
    label: "Auto-Rejected / Cutoff Fail",
    description:
      "0–9% No Alignment, CGPA/backlog/department mismatch, missing mandatory skill, or strict AI resume flag.",
  },
  {
    color: "bg-orange-500",
    label: "Low Match (10–39%)",
    description:
      "Below company threshold with an automated Skill Gap breakdown returned from PostgreSQL.",
  },
  {
    color: "bg-amber-500",
    label: "Borderline / Waitlisted (40–59%)",
    description:
      "Eligible candidates placed on waitlist pending recruiter review or skill upgrades.",
  },
  {
    color: "bg-sky-500",
    label: "Active Rounds",
    description:
      "Quant_Round, Coding_Round, and Mock_Interview progression recorded in assessment_attempts.",
  },
  {
    color: "bg-emerald-500",
    label: "Shortlisted / Priority / Offered",
    description:
      "60–100% match tiers, Recruiter_Ready, Offered, and atomic Accepted status via RPC.",
  },
];

const DB_ARTIFACTS = [
  {
    icon: Layers,
    name: "v_student_internship_feed",
    kind: "SQL View",
    detail:
      "Computes Stage 1 hard cutoffs, weighted skill match %, missing skills JSON, and latest AI resume score.",
  },
  {
    icon: ShieldCheck,
    name: "v_recruiter_leaderboard",
    kind: "SQL View",
    detail:
      "Auto-ranks applicants per internship with Priority pinning, verified skill counts, and round scores.",
  },
  {
    icon: GitBranch,
    name: "v_campus_skill_gap",
    kind: "SQL View",
    detail:
      "Aggregates internship demand vs. student supply and admin-verified supply across the campus.",
  },
  {
    icon: Database,
    name: "accept_internship_offer",
    kind: "Atomic RPC",
    detail:
      "Executes transactional offer acceptance, updates placement lock, and writes audit_logs.",
  },
];

export default function HomePage() {
  return (
    <main className="mx-auto w-full max-w-7xl flex-1 space-y-10 px-4 py-10 sm:px-6">
      <section className="rounded-2xl border border-zinc-200 bg-white p-8 shadow-sm dark:border-zinc-800 dark:bg-zinc-900/60">
        <div className="flex flex-wrap items-center gap-2 text-xs font-medium text-zinc-600 dark:text-zinc-400">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-zinc-200 bg-zinc-50 px-3 py-1 dark:border-zinc-800 dark:bg-zinc-950">
            <Database className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
            14 Tables • 4 Triggers • 3 Views • 2 RPCs
          </span>
          <span className="inline-flex items-center gap-1.5 rounded-full border border-zinc-200 bg-zinc-50 px-3 py-1 dark:border-zinc-800 dark:bg-zinc-950">
            <FileSearch className="h-3.5 w-3.5 text-sky-600 dark:text-sky-400" />
            Gemini 3.5 Flash-Lite Resume &amp; Interview AI
          </span>
          <span className="inline-flex items-center gap-1.5 rounded-full border border-zinc-200 bg-zinc-50 px-3 py-1 dark:border-zinc-800 dark:bg-zinc-950">
            <Code2 className="h-3.5 w-3.5 text-amber-600 dark:text-amber-400" />
            Monaco + Piston Coding Sandbox
          </span>
        </div>

        <h1 className="mt-5 max-w-3xl text-3xl font-bold tracking-tight text-zinc-900 sm:text-4xl dark:text-zinc-50">
          SkillGate: Database-Driven Student Skills &amp; Internship Management
        </h1>
        <p className="mt-3 max-w-2xl text-base leading-7 text-zinc-600 dark:text-zinc-400">
          Eligibility cutoffs, weighted skill matching, assessment round
          advancement, and atomic offer acceptance are enforced directly inside
          PostgreSQL. Switch roles below to inspect every query, view, and
          trigger live in the bottom drawer.
        </p>
      </section>

      <Suspense fallback={<LandingAuthFallback />}>
        <LandingAuthSection />
      </Suspense>

      <section className="grid gap-6 lg:grid-cols-12">
        <div className="rounded-2xl border border-zinc-200 bg-white p-6 shadow-sm lg:col-span-7 dark:border-zinc-800 dark:bg-zinc-900/60">
          <h2 className="text-base font-semibold text-zinc-900 dark:text-zinc-100">
            Authoritative PostgreSQL Views &amp; RPCs
          </h2>
          <p className="mt-1 text-xs text-zinc-500 dark:text-zinc-400">
            Zero frontend rule duplication — UI portals read directly from
            these database objects.
          </p>
          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            {DB_ARTIFACTS.map((item) => {
              const Icon = item.icon;
              return (
                <div
                  key={item.name}
                  className="rounded-xl border border-zinc-200 bg-zinc-50/70 p-4 dark:border-zinc-800 dark:bg-zinc-950/60"
                >
                  <div className="flex items-center justify-between gap-2">
                    <Icon className="h-4 w-4 text-zinc-700 dark:text-zinc-300" />
                    <span className="rounded bg-zinc-200/80 px-2 py-0.5 font-mono text-[10px] font-medium text-zinc-700 dark:bg-zinc-800 dark:text-zinc-300">
                      {item.kind}
                    </span>
                  </div>
                  <p className="mt-2.5 font-mono text-xs font-semibold text-zinc-900 dark:text-zinc-100">
                    {item.name}
                  </p>
                  <p className="mt-1 text-xs leading-5 text-zinc-600 dark:text-zinc-400">
                    {item.detail}
                  </p>
                </div>
              );
            })}
          </div>
        </div>

        <div className="rounded-2xl border border-zinc-200 bg-white p-6 shadow-sm lg:col-span-5 dark:border-zinc-800 dark:bg-zinc-900/60">
          <h2 className="text-base font-semibold text-zinc-900 dark:text-zinc-100">
            Semantic Status Palette
          </h2>
          <p className="mt-1 text-xs text-zinc-500 dark:text-zinc-400">
            Shared status system enforced across Student, Recruiter, and Admin
            portals.
          </p>
          <ul className="mt-4 space-y-3">
            {STATUS_TIERS.map((tier) => (
              <li
                key={tier.label}
                className="flex items-start gap-3 rounded-lg border border-zinc-200/80 bg-zinc-50/60 p-3 dark:border-zinc-800 dark:bg-zinc-950/50"
              >
                <span
                  className={`mt-1 h-2.5 w-2.5 shrink-0 rounded-full ${tier.color}`}
                />
                <div>
                  <p className="text-xs font-semibold text-zinc-900 dark:text-zinc-100">
                    {tier.label}
                  </p>
                  <p className="mt-0.5 text-xs text-zinc-600 dark:text-zinc-400">
                    {tier.description}
                  </p>
                </div>
              </li>
            ))}
          </ul>
        </div>
      </section>
    </main>
  );
}
