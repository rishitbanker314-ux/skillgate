"use client";

import Link from "next/link";
import { useState } from "react";
import {
  Briefcase,
  ClipboardList,
  FileCheck2,
  Mic,
  Sparkles,
} from "lucide-react";
import { SqlInspectorHydrator } from "@/components/inspector/SqlInspectorHydrator";
import { CertificationsCard } from "@/components/student/CertificationsCard";
import { InternshipFeedList } from "@/components/student/InternshipFeedList";
import { MyApplicationsTab } from "@/components/student/MyApplicationsTab";
import { ProfileSkillsCard } from "@/components/student/ProfileSkillsCard";
import { ResumeScannerCard } from "@/components/student/ResumeScannerCard";
import type { StudentPortalData } from "@/lib/student/data";

export function StudentPortalClient({ data }: { data: StudentPortalData }) {
  const [activeTab, setActiveTab] = useState<
    "feed" | "applications" | "integrity"
  >("feed");

  if (!data.student) {
    return null;
  }

  const latestScan = data.resumeScans[0] ?? null;

  return (
    <main className="mx-auto w-full max-w-6xl flex-1 space-y-6 px-4 py-8 sm:px-8">
      <SqlInspectorHydrator
        events={data.initialTrace}
        traceKey={`student-${data.student.student_id}-${data.feed.length}-${data.applications.length}-${data.certifications.length}-${data.resumeScans.length}`}
      />

      <header className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-[#ded3c2] bg-[#fbf8f2] p-6 shadow-2xs">
        <div>
          <div className="flex items-center gap-2 text-xs font-semibold text-[#737843]">
            <Sparkles className="h-3.5 w-3.5" />
            <span>Student Portal</span>
          </div>
          <h1 className="mt-1 font-serif text-3xl font-medium tracking-tight text-[#2c241f]">
            Welcome back, {data.student.full_name}
          </h1>
          <p className="mt-1 text-sm text-[#756b60]">
            Eligibility cutoffs, weighted match scores, and skill gaps are
            computed live by PostgreSQL{" "}
            <code className="rounded bg-[#eee6d7] px-1.5 py-0.5 font-mono text-xs text-[#2c241f]">
              v_student_internship_feed
            </code>
            .
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {latestScan && (
            <button
              type="button"
              onClick={() => setActiveTab("integrity")}
              className="cursor-pointer rounded-xl border border-[#ded3c2] bg-[#eee6d7]/70 px-3.5 py-2 text-xs font-medium text-[#2c241f] transition hover:bg-[#e9dcc8]"
            >
              Resume AI Score:{" "}
              <span className="font-mono font-semibold">
                {latestScan.ai_probability}% ({latestScan.integrity_flag})
              </span>
            </button>
          )}
          <Link
            href="/student/practice"
            className="inline-flex items-center gap-2 rounded-xl bg-[#737843] px-4 py-2.5 text-xs font-semibold text-[#fbf8f2] transition hover:bg-[#5e6335]"
          >
            <Mic className="h-4 w-4" />
            <span>Practice AI Interview</span>
          </Link>
        </div>
      </header>

      <div className="grid gap-6 lg:grid-cols-12">
        <div className="min-w-0 lg:col-span-4">
          <ProfileSkillsCard
            student={data.student}
            email={data.session?.email ?? null}
            avatarUrl={data.session?.avatarUrl ?? null}
            extendedProfile={data.extendedProfile}
            studentSkills={data.studentSkills}
            masterSkills={data.masterSkills}
          />
        </div>

        <div className="min-w-0 space-y-4 lg:col-span-8">
          <div
            role="tablist"
            aria-label="Student Portal Sections"
            className="flex flex-wrap gap-1 rounded-2xl border border-[#ded3c2] bg-[#fbf8f2] p-1.5 shadow-2xs"
          >
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === "feed"}
              onClick={() => setActiveTab("feed")}
              className={`inline-flex cursor-pointer items-center gap-2 rounded-xl px-4 py-2 text-xs font-semibold transition ${
                activeTab === "feed"
                  ? "bg-[#b9572d] text-[#fbf8f2]"
                  : "text-[#756b60] hover:bg-[#eee6d7]/60 hover:text-[#2c241f]"
              }`}
            >
              <Briefcase className="h-3.5 w-3.5" />
              <span>Live Internship Feed ({data.feed.length})</span>
            </button>

            <button
              type="button"
              role="tab"
              aria-selected={activeTab === "applications"}
              onClick={() => setActiveTab("applications")}
              className={`inline-flex cursor-pointer items-center gap-2 rounded-xl px-4 py-2 text-xs font-semibold transition ${
                activeTab === "applications"
                  ? "bg-[#b9572d] text-[#fbf8f2]"
                  : "text-[#756b60] hover:bg-[#eee6d7]/60 hover:text-[#2c241f]"
              }`}
            >
              <ClipboardList className="h-3.5 w-3.5" />
              <span>My Applications ({data.applications.length})</span>
            </button>

            <button
              type="button"
              role="tab"
              aria-selected={activeTab === "integrity"}
              onClick={() => setActiveTab("integrity")}
              className={`inline-flex cursor-pointer items-center gap-2 rounded-xl px-4 py-2 text-xs font-semibold transition ${
                activeTab === "integrity"
                  ? "bg-[#b9572d] text-[#fbf8f2]"
                  : "text-[#756b60] hover:bg-[#eee6d7]/60 hover:text-[#2c241f]"
              }`}
            >
              <FileCheck2 className="h-3.5 w-3.5" />
              <span>
                Certificates &amp; Resume AI ({data.certifications.length})
              </span>
            </button>
          </div>

          {activeTab === "feed" ? (
            <InternshipFeedList feed={data.feed} />
          ) : activeTab === "applications" ? (
            <MyApplicationsTab
              applications={data.applications}
              isPlaced={data.student.is_placed}
            />
          ) : (
            <div className="space-y-6">
              <ResumeScannerCard
                initialScans={data.resumeScans}
                currentResumeUrl={data.student.resume_url}
              />
              <CertificationsCard
                masterSkills={data.masterSkills}
                certifications={data.certifications}
              />
            </div>
          )}
        </div>
      </div>
    </main>
  );
}
