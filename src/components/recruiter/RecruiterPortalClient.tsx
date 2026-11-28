"use client";

import { useState } from "react";
import { Briefcase, PlusCircle, Users } from "lucide-react";
import { SqlInspectorHydrator } from "@/components/inspector/SqlInspectorHydrator";
import { ApplicantLeaderboard } from "@/components/recruiter/ApplicantLeaderboard";
import { PostInternshipForm } from "@/components/recruiter/PostInternshipForm";
import type { RecruiterPortalData } from "@/lib/recruiter/data";

export function RecruiterPortalClient({ data }: { data: RecruiterPortalData }) {
  const [showPostForm, setShowPostForm] = useState(false);

  if (!data.company) {
    return null;
  }

  return (
    <main className="mx-auto flex w-full max-w-7xl flex-1 flex-col gap-6 px-4 py-8 sm:px-6">
      <SqlInspectorHydrator
        events={data.initialTrace}
        traceKey={`recruiter-${data.company.company_id}-${data.internships.length}-${data.leaderboard.length}`}
      />

      <header className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-zinc-200 bg-white p-6 shadow-sm dark:border-zinc-800 dark:bg-zinc-900/60">
        <div>
          <div className="flex items-center gap-2 text-xs font-medium text-emerald-600 dark:text-emerald-400">
            <Briefcase className="h-3.5 w-3.5" />
            <span>Recruiter Portal</span>
          </div>
          <h1 className="mt-1 text-2xl font-bold tracking-tight text-zinc-900 dark:text-zinc-50">
            {data.company.company_name}
          </h1>
          <p className="mt-1 text-sm text-zinc-600 dark:text-zinc-400">
            {data.company.industry} • {data.company.location} •{" "}
            {data.internships.length} posted internship(s) •{" "}
            {data.leaderboard.length} ranked applicant(s)
          </p>
        </div>

        <button
          type="button"
          onClick={() => setShowPostForm((prev) => !prev)}
          className="inline-flex cursor-pointer items-center gap-2 rounded-xl bg-zinc-900 px-4 py-2.5 text-xs font-semibold text-white transition hover:bg-zinc-800 dark:bg-zinc-100 dark:text-zinc-900 dark:hover:bg-zinc-200"
        >
          <PlusCircle className="h-4 w-4" />
          <span>{showPostForm ? "Hide Post Form" : "Post Internship"}</span>
        </button>
      </header>

      {showPostForm && (
        <PostInternshipForm
          masterSkills={data.masterSkills}
          onSuccess={() => setShowPostForm(false)}
        />
      )}

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {data.internships.map((internship) => (
          <div
            key={internship.internship_id}
            className="flex flex-col justify-between gap-3 rounded-2xl border border-zinc-200 bg-white p-4 shadow-sm dark:border-zinc-800 dark:bg-zinc-900/60"
          >
            <div>
              <div className="flex items-center justify-between gap-2">
                <h3 className="truncate text-sm font-semibold text-zinc-900 dark:text-zinc-100">
                  {internship.title}
                </h3>
                <span className="rounded-full border border-emerald-500/30 bg-emerald-500/10 px-2 py-0.5 text-[10px] font-semibold text-emerald-700 dark:text-emerald-300">
                  {internship.status}
                </span>
              </div>
              <p className="mt-1 text-xs text-zinc-500 dark:text-zinc-400">
                CGPA ≥ {internship.min_cgpa} • Backlogs ≤{" "}
                {internship.max_backlogs} • {internship.mode}
              </p>
            </div>

            <div className="flex flex-wrap gap-1">
              {internship.required_skills.map((sk) => (
                <span
                  key={sk.skill_id}
                  className={`rounded-md border px-2 py-0.5 text-[10px] font-medium ${
                    sk.is_mandatory
                      ? "border-red-300 bg-red-50 text-red-700 dark:border-red-900/60 dark:bg-red-950/40 dark:text-red-300"
                      : "border-zinc-200 bg-zinc-50 text-zinc-700 dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-300"
                  }`}
                >
                  {sk.skill_name} (w:{sk.weight})
                </span>
              ))}
            </div>
          </div>
        ))}
      </div>

      {data.leaderboard.length === 0 && (
        <div className="flex items-center gap-3 rounded-xl border border-zinc-200 bg-white px-4 py-3 text-xs text-zinc-600 dark:border-zinc-800 dark:bg-zinc-900/60 dark:text-zinc-400">
          <Users className="h-4 w-4 shrink-0 text-zinc-500" />
          <span>
            No applications have been submitted to {data.company.company_name}{" "}
            yet. Switch to Sample Student in another tab or `/` and click Apply
            to see candidates ranked live here.
          </span>
        </div>
      )}

      <ApplicantLeaderboard
        leaderboard={data.leaderboard}
        internships={data.internships}
      />
    </main>
  );
}
