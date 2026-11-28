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
    <main className="mx-auto w-full max-w-7xl flex-1 space-y-6 px-4 py-8 sm:px-6">
      <SqlInspectorHydrator
        events={data.initialTrace}
        traceKey={`student-${data.student.student_id}-${data.feed.length}-${data.applications.length}-${data.certifications.length}-${data.resumeScans.length}`}
      />

      <header className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-zinc-200 bg-white p-6 shadow-sm dark:border-zinc-800 dark:bg-zinc-900/60">
        <div>
          <div className="flex items-center gap-2 text-xs font-medium text-sky-600 dark:text-sky-400">
            <Sparkles className="h-3.5 w-3.5" />
            <span>Student Portal</span>
          </div>
          <h1 className="mt-1 text-2xl font-bold tracking-tight text-zinc-900 dark:text-zinc-50">
            Welcome back, {data.student.full_name}
          </h1>
          <p className="mt-1 text-sm text-zinc-600 dark:text-zinc-400">
            All eligibility cutoffs, weighted match scores, and skill gaps are
            computed live by PostgreSQL{" "}
            <code className="rounded bg-zinc-100 px-1.5 py-0.5 font-mono text-xs dark:bg-zinc-800">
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
              className="cursor-pointer rounded-xl border border-zinc-200 bg-zinc-50 px-3 py-2 text-xs font-medium text-zinc-700 transition hover:bg-zinc-100 dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-300 dark:hover:bg-zinc-800"
            >
              Resume AI Score:{" "}
              <span className="font-mono font-semibold">
                {latestScan.ai_probability}% ({latestScan.integrity_flag})
              </span>
            </button>
          )}
          <Link
            href="/student/practice"
            className="inline-flex items-center gap-2 rounded-xl border border-zinc-300 bg-zinc-50 px-4 py-2.5 text-xs font-semibold text-zinc-800 transition hover:bg-zinc-100 dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-200 dark:hover:bg-zinc-800"
          >
            <Mic className="h-4 w-4 text-sky-600 dark:text-sky-400" />
            <span>Practice AI Interview</span>
          </Link>
        </div>
      </header>

      <div className="grid gap-6 lg:grid-cols-12">
        <div className="lg:col-span-4">
          <ProfileSkillsCard
            student={data.student}
            studentSkills={data.studentSkills}
            masterSkills={data.masterSkills}
          />
        </div>

        <div className="space-y-4 lg:col-span-8">
          <div
            role="tablist"
            aria-label="Student Portal Sections"
            className="flex flex-wrap gap-1 rounded-xl border border-zinc-200 bg-white p-1 shadow-sm dark:border-zinc-800 dark:bg-zinc-900/60"
          >
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === "feed"}
              onClick={() => setActiveTab("feed")}
              className={`inline-flex cursor-pointer items-center gap-2 rounded-lg px-4 py-2 text-xs font-semibold transition ${
                activeTab === "feed"
                  ? "bg-zinc-900 text-white dark:bg-zinc-100 dark:text-zinc-900"
                  : "text-zinc-600 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-100"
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
              className={`inline-flex cursor-pointer items-center gap-2 rounded-lg px-4 py-2 text-xs font-semibold transition ${
                activeTab === "applications"
                  ? "bg-zinc-900 text-white dark:bg-zinc-100 dark:text-zinc-900"
                  : "text-zinc-600 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-100"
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
              className={`inline-flex cursor-pointer items-center gap-2 rounded-lg px-4 py-2 text-xs font-semibold transition ${
                activeTab === "integrity"
                  ? "bg-zinc-900 text-white dark:bg-zinc-100 dark:text-zinc-900"
                  : "text-zinc-600 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-100"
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
