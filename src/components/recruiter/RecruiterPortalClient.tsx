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
    <main className="mx-auto flex w-full max-w-6xl flex-1 flex-col gap-6 px-4 py-8 sm:px-8">
      <SqlInspectorHydrator
        events={data.initialTrace}
        traceKey={`recruiter-${data.company.company_id}-${data.internships.length}-${data.leaderboard.length}`}
      />

      <header className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-[#ded3c2] bg-[#fbf8f2] p-6 shadow-2xs">
        <div>
          <div className="flex items-center gap-2 text-xs font-semibold text-[#737843]">
            <Briefcase className="h-3.5 w-3.5" />
            <span>Recruiter Portal</span>
          </div>
          <h1 className="mt-1 font-serif text-3xl font-medium tracking-tight text-[#2c241f]">
            {data.company.company_name}
          </h1>
          <p className="mt-1 text-sm text-[#756b60]">
            {data.company.industry} • {data.company.location} •{" "}
            {data.internships.length} posted internship(s) •{" "}
            {data.leaderboard.length} ranked applicant(s)
          </p>
        </div>

        <button
          type="button"
          onClick={() => setShowPostForm((prev) => !prev)}
          className="inline-flex cursor-pointer items-center gap-2 rounded-xl bg-[#b9572d] px-4 py-2.5 text-xs font-semibold text-[#fbf8f2] transition hover:bg-[#93401f]"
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
            className="flex flex-col justify-between gap-3 rounded-2xl border border-[#ded3c2] bg-[#fbf8f2] p-4 shadow-2xs"
          >
            <div>
              <div className="flex items-center justify-between gap-2">
                <h3 className="truncate font-serif text-base font-medium text-[#2c241f]">
                  {internship.title}
                </h3>
                <span className="rounded-full border border-[#c2c8a3] bg-[#d9ddc2]/70 px-2 py-0.5 text-[10px] font-semibold text-[#535931]">
                  {internship.status}
                </span>
              </div>
              <p className="mt-1 text-xs text-[#756b60]">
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
                      ? "border-[#dfc0b2] bg-[#f6e4dc] text-[#93401f]"
                      : "border-[#ded3c2] bg-[#eee6d7]/80 text-[#756b60]"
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
        <div className="flex items-center gap-3 rounded-xl border border-[#ded3c2] bg-[#fbf8f2] px-4 py-3 text-xs text-[#756b60]">
          <Users className="h-4 w-4 shrink-0 text-[#756b60]" />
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
