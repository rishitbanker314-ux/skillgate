import Link from "next/link";
import {
  Award,
  Briefcase,
  Calendar,
  ChevronRight,
  Clock,
  FolderKanban,
  GraduationCap,
  Mic,
  PhoneCall,
} from "lucide-react";
import { GitHubIcon, LinkedInIcon } from "@/components/icons/BrandIcons";
import { SqlInspectorHydrator } from "@/components/inspector/SqlInspectorHydrator";
import type { OverviewDashboardData } from "@/lib/overview/data";

function formatRelativeTime(iso: string): string {
  const ms = Date.now() - new Date(iso).getTime();
  if (Number.isNaN(ms) || ms < 0) return "just now";
  const mins = Math.floor(ms / 60000);
  if (mins < 60) return `${Math.max(1, mins)}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  const days = Math.floor(hrs / 24);
  return `${days}d ago`;
}

export function OverviewDashboard({ data }: { data: OverviewDashboardData }) {
  const skillsProgressPct = Math.min(
    100,
    Math.round((data.skillsDone / Math.max(1, data.skillsTotal)) * 100)
  );

  // SVG Donut ring geometry (r = 54, circumference ~= 339.29)
  const radius = 54;
  const circumference = 2 * Math.PI * radius;
  const clampedReadiness = Math.max(0, Math.min(100, data.overallReadinessPct));
  const strokeOffset =
    circumference - (clampedReadiness / 100) * circumference;

  const pipelineStages = [
    {
      label: "Applied",
      value: data.pipeline.applied,
      color: "bg-[#b9572d]",
      heightClass: "h-10",
    },
    {
      label: "Screening",
      value: data.pipeline.screening,
      color: "bg-[#737843]",
      heightClass: "h-9",
    },
    {
      label: "Interview",
      value: data.pipeline.interview,
      color: "bg-[#8298aa]",
      heightClass: "h-8",
    },
    {
      label: "Offer",
      value: data.pipeline.offered,
      color: "bg-[#c8724b]",
      heightClass: "h-7",
    },
    {
      label: "Accepted",
      value: data.pipeline.accepted,
      color: "bg-[#8a905b]",
      heightClass: "h-6",
    },
  ];

  const timelineDots = [
    "bg-[#b9572d]",
    "bg-[#737843]",
    "bg-[#8298aa]",
    "bg-[#9c7853]",
  ];

  return (
    <div className="space-y-8">
      <SqlInspectorHydrator
        events={data.initialTrace}
        traceKey={`overview-${data.session?.userId ?? "guest"}-${data.applicationsCount}-${data.timeline.length}`}
      />

      {/* Editorial Hero Heading */}
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div className="space-y-1.5">
          <p className="text-sm font-medium text-[#756b60]">{data.greeting}</p>
          <h1 className="font-serif text-3xl font-medium tracking-tight text-[#2c241f] sm:text-[42px] sm:leading-[1.12]">
            Build skills. Find momentum.
          </h1>
          <p className="text-sm text-[#756b60]">
            Practice. Apply. Get hired — backed live by PostgreSQL Views, Triggers
            &amp; RPCs.
          </p>
        </div>

        {data.session && (
          <div className="flex flex-wrap items-center gap-3 rounded-2xl border border-[#ded3c2] bg-[#fbf8f2] px-4 py-2.5 shadow-2xs">
            {data.session.avatarUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={data.session.avatarUrl}
                alt={data.session.displayName}
                referrerPolicy="no-referrer"
                className="h-9 w-9 rounded-full border border-[#ded3c2] object-cover"
              />
            ) : (
              <span className="flex h-9 w-9 items-center justify-center rounded-full bg-[#dce5eb] font-serif text-sm font-semibold text-[#455b6c]">
                {data.session.displayName.trim().charAt(0).toUpperCase() || "S"}
              </span>
            )}
            <div className="min-w-0">
              <p className="truncate text-xs font-semibold text-[#2c241f]">
                {data.session.displayName}
              </p>
              <p className="truncate text-[11px] text-[#756b60]">
                {data.session.email}
              </p>
            </div>
            <div className="flex items-center gap-1.5 pl-1">
              {data.extendedProfile?.githubUrl && (
                <a
                  href={data.extendedProfile.githubUrl}
                  target="_blank"
                  rel="noreferrer"
                  aria-label="GitHub profile"
                  className="rounded-lg border border-[#ded3c2] bg-[#f7f1e8] p-1.5 text-[#2c241f] hover:border-[#b9572d]"
                >
                  <GitHubIcon className="h-3.5 w-3.5" />
                </a>
              )}
              {data.extendedProfile?.linkedinUrl && (
                <a
                  href={data.extendedProfile.linkedinUrl}
                  target="_blank"
                  rel="noreferrer"
                  aria-label="LinkedIn profile"
                  className="rounded-lg border border-[#c1d0db] bg-[#dce5eb]/60 p-1.5 text-[#455b6c] hover:bg-[#dce5eb]"
                >
                  <LinkedInIcon className="h-3.5 w-3.5" />
                </a>
              )}
              <Link
                href="/profile"
                className="rounded-lg bg-[#eee6d7] px-2.5 py-1.5 text-[11px] font-semibold text-[#2c241f] transition hover:bg-[#e9dcc8]"
              >
                Profile
              </Link>
            </div>
          </div>
        )}
      </header>

      {/* Top 3 KPI Summary Cards */}
      <section className="grid gap-4 sm:grid-cols-3">
        <div className="flex items-center gap-4 rounded-2xl border border-[#ded3c2] bg-[#fbf8f2] px-5 py-4 shadow-2xs">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#eee6d7] text-[#737843]">
            <Award className="h-5 w-5" />
          </div>
          <div className="min-w-0 flex-1">
            <p className="text-xs font-medium text-[#756b60]">
              Skills Profiled
            </p>
            <div className="mt-0.5 flex items-baseline gap-2">
              <span className="text-xl font-semibold text-[#2c241f]">
                {data.skillsDone} / {data.skillsTotal}
              </span>
              <span className="text-[11px] text-[#756b60]">
                {data.skillsVerifiedCount} verified
              </span>
            </div>
            <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-[#e9dcc8]">
              <div
                className="h-full rounded-full bg-[#737843]"
                style={{ width: `${skillsProgressPct}%` }}
              />
            </div>
          </div>
        </div>

        <div className="flex items-center gap-4 rounded-2xl border border-[#ded3c2] bg-[#fbf8f2] px-5 py-4 shadow-2xs">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#eee6d7] text-[#737843]">
            <PhoneCall className="h-5 w-5" />
          </div>
          <div className="min-w-0 flex-1">
            <p className="text-xs font-medium text-[#756b60]">Interviews</p>
            <div className="mt-0.5 flex items-baseline gap-2">
              <span className="text-xl font-semibold text-[#2c241f]">
                {data.interviewsCount}
              </span>
              <span className="text-xs text-[#756b60]">
                {data.upcomingRoundsCount} active round
                {data.upcomingRoundsCount === 1 ? "" : "s"}
              </span>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-4 rounded-2xl border border-[#ded3c2] bg-[#fbf8f2] px-5 py-4 shadow-2xs">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#eee6d7] text-[#737843]">
            <FolderKanban className="h-5 w-5" />
          </div>
          <div className="min-w-0 flex-1">
            <p className="text-xs font-medium text-[#756b60]">Applications</p>
            <div className="mt-0.5 flex items-baseline gap-2">
              <span className="text-xl font-semibold text-[#2c241f]">
                {data.applicationsCount}
              </span>
              <span className="text-xs text-[#756b60]">
                {data.inProgressAppsCount} in progress •{" "}
                {data.openInternshipsCount} open roles
              </span>
            </div>
          </div>
        </div>
      </section>

      {/* Main 2-Column Editorial Grid */}
      <section className="grid gap-6 lg:grid-cols-12">
        {/* Left Column */}
        <div className="min-w-0 space-y-6 lg:col-span-7">
          {/* Readiness Progress */}
          <div className="space-y-3">
            <h2 className="text-base font-semibold text-[#2c241f]">
              Readiness Progress
            </h2>
            <div className="rounded-2xl border border-[#ded3c2] bg-[#fbf8f2] p-6 shadow-2xs">
              <div className="flex flex-col items-center gap-6 sm:flex-row">
                <div className="relative flex h-36 w-36 shrink-0 items-center justify-center">
                  <svg
                    viewBox="0 0 128 128"
                    className="-rotate-90 h-full w-full"
                    aria-hidden="true"
                  >
                    <circle
                      cx="64"
                      cy="64"
                      r={radius}
                      fill="none"
                      stroke="#e9dcc8"
                      strokeWidth="12"
                    />
                    <circle
                      cx="64"
                      cy="64"
                      r={radius}
                      fill="none"
                      stroke="#b9572d"
                      strokeWidth="12"
                      strokeLinecap="round"
                      strokeDasharray={circumference}
                      strokeDashoffset={strokeOffset}
                    />
                  </svg>
                  <div className="absolute inset-0 flex flex-col items-center justify-center">
                    <span className="text-2xl font-bold text-[#2c241f]">
                      {clampedReadiness}%
                    </span>
                    <span className="text-xs text-[#756b60]">Ready</span>
                  </div>
                </div>

                <div className="w-full flex-1 space-y-4">
                  <div>
                    <div className="mb-1.5 flex items-center justify-between text-xs">
                      <span className="font-medium text-[#2c241f]">
                        Technical Skills &amp; Match
                      </span>
                      <span className="font-mono text-[#756b60]">
                        {data.technicalNumerator} / {data.technicalDenominator}
                      </span>
                    </div>
                    <div className="h-2 w-full overflow-hidden rounded-full bg-[#e9dcc8]">
                      <div
                        className="h-full rounded-full bg-[#b9572d]"
                        style={{ width: `${data.technicalPct}%` }}
                      />
                    </div>
                  </div>

                  <div>
                    <div className="mb-1.5 flex items-center justify-between text-xs">
                      <span className="font-medium text-[#2c241f]">
                        Verification &amp; Communication
                      </span>
                      <span className="font-mono text-[#756b60]">
                        {data.communicationNumerator} /{" "}
                        {data.communicationDenominator}
                      </span>
                    </div>
                    <div className="h-2 w-full overflow-hidden rounded-full bg-[#e9dcc8]">
                      <div
                        className="h-full rounded-full bg-[#737843]"
                        style={{ width: `${data.communicationPct}%` }}
                      />
                    </div>
                  </div>

                  <div className="pt-1">
                    <p className="text-xs font-semibold text-[#2c241f]">
                      Overall Readiness
                    </p>
                    <p className="mt-0.5 text-xs text-[#756b60]">
                      Computed from verified credentials, feed alignment, and AI
                      interview rubrics.
                    </p>
                    <Link
                      href="/student"
                      className="mt-2 inline-flex items-center gap-1 text-xs font-medium text-[#2c241f] underline decoration-[#ded3c2] underline-offset-4 transition hover:text-[#b9572d]"
                    >
                      <span>View Detailed Report</span>
                      <ChevronRight className="h-3.5 w-3.5" />
                    </Link>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Internship Pipeline */}
          <div className="rounded-2xl border border-[#ded3c2] bg-[#fbf8f2] p-6 shadow-2xs">
            <h2 className="text-base font-semibold text-[#2c241f]">
              Internship Pipeline
            </h2>

            <div className="mt-4 grid grid-cols-2 items-end gap-3 sm:grid-cols-5 sm:gap-1.5">
              {pipelineStages.map((stage) => (
                <div key={stage.label} className="space-y-2">
                  <div>
                    <p className="text-[11px] font-medium text-[#756b60]">
                      {stage.label}
                    </p>
                    <p className="mt-0.5 text-xl font-semibold text-[#2c241f]">
                      {stage.value}
                    </p>
                  </div>
                  <div
                    className={`flex w-full items-center justify-center rounded-sm text-xs font-semibold text-[#fbf8f2] ${stage.color} ${stage.heightClass}`}
                  >
                    {stage.value}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Right Column */}
        <div className="min-w-0 space-y-6 lg:col-span-5">
          {/* Upcoming Mock Interview / Next Round */}
          <div className="space-y-3">
            <h2 className="text-base font-semibold text-[#2c241f]">
              Upcoming Mock Interview
            </h2>
            <div className="rounded-2xl border border-[#ded3c2] bg-[#fbf8f2] p-5 shadow-2xs">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <p className="font-serif text-lg font-medium text-[#2c241f]">
                    {data.spotlight.title}
                  </p>
                  <p className="mt-0.5 text-xs text-[#756b60]">
                    {data.spotlight.subtitle}
                  </p>
                </div>

                <div className="flex items-center gap-3 text-xs text-[#756b60]">
                  <span className="inline-flex items-center gap-1 rounded-full bg-[#eee6d7] px-2.5 py-1 font-medium text-[#2c241f]">
                    <Calendar className="h-3 w-3 text-[#756b60]" />
                    {data.spotlight.metaLabel}
                  </span>
                </div>
              </div>

              <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-[#ded3c2]/80 pt-3.5">
                <span className="inline-flex items-center gap-1.5 text-xs text-[#756b60]">
                  <Clock className="h-3.5 w-3.5" />
                  5 Questions • Gemini AI Rubric
                </span>

                <div className="flex items-center gap-2.5">
                  <Link
                    href={data.spotlight.href}
                    className="inline-flex items-center rounded-lg bg-[#737843] px-3.5 py-2 text-xs font-semibold text-[#fbf8f2] transition hover:bg-[#5e6335]"
                  >
                    {data.spotlight.ctaLabel}
                  </Link>
                  <Link
                    href={data.spotlight.detailsHref}
                    className="rounded-lg border border-[#ded3c2] bg-[#eee6d7]/70 px-3 py-2 text-xs font-medium text-[#2c241f] transition hover:bg-[#e9dcc8]"
                  >
                    View Details
                  </Link>
                </div>
              </div>
            </div>
          </div>

          {/* Activity Timeline (from live PostgreSQL audit_logs) */}
          <div className="rounded-2xl border border-[#ded3c2] bg-[#fbf8f2] p-5 shadow-2xs">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-semibold text-[#2c241f]">
                Activity Timeline
              </h2>
              <Link
                href="/admin"
                className="text-xs font-medium text-[#756b60] hover:text-[#2c241f]"
              >
                Audit logs
              </Link>
            </div>

            {data.timeline.length === 0 ? (
              <p className="mt-4 rounded-xl border border-dashed border-[#ded3c2] px-4 py-6 text-center text-xs text-[#756b60]">
                No PostgreSQL trigger activity recorded yet. Apply to a role or
                complete an assessment to stream live timeline events.
              </p>
            ) : (
              <div className="relative mt-4 space-y-4 pl-4 before:absolute before:top-2 before:bottom-2 before:left-[5px] before:w-px before:bg-[#ded3c2]">
                {data.timeline.map((log, idx) => (
                  <div
                    key={log.log_id}
                    className="relative flex items-start justify-between gap-3 border-b border-[#ded3c2]/50 pb-3 last:border-0 last:pb-0"
                  >
                    <span
                      className={`absolute top-1.5 -left-4 h-2.5 w-2.5 rounded-full ring-2 ring-[#fbf8f2] ${
                        timelineDots[idx % timelineDots.length]
                      }`}
                    />
                    <div className="min-w-0 flex-1">
                      <p className="text-xs font-semibold text-[#2c241f]">
                        {log.action} on{" "}
                        <span className="font-mono font-medium text-[#737843]">
                          {log.table_name}
                        </span>
                      </p>
                      <p className="mt-0.5 truncate text-xs text-[#756b60]">
                        {log.notes ??
                          `${log.old_status ?? "init"} → ${log.new_status ?? "updated"}`}
                      </p>
                    </div>
                    <span className="shrink-0 text-[11px] text-[#756b60]">
                      {formatRelativeTime(log.changed_at)}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </section>

      {/* Quick Portal Access Row */}
      <section className="space-y-3">
        <h2 className="text-base font-semibold text-[#2c241f]">
          Quick Portal Access
        </h2>
        <div className="grid gap-4 sm:grid-cols-3">
          <Link
            href="/student"
            className="group flex items-center justify-between rounded-2xl border border-[#ded3c2] bg-[#fbf8f2] p-4 shadow-2xs transition hover:border-[#b9572d]/50"
          >
            <div className="flex items-center gap-3.5">
              <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#f4dfd5] text-[#b9572d]">
                <GraduationCap className="h-5 w-5" />
              </span>
              <div>
                <p className="text-sm font-semibold text-[#2c241f]">
                  Student Portal
                </p>
                <p className="text-xs text-[#756b60]">Manage applications</p>
              </div>
            </div>
            <span className="text-xs font-medium text-[#756b60] transition group-hover:text-[#b9572d]">
              Open
            </span>
          </Link>

          <Link
            href="/student/practice"
            className="group flex items-center justify-between rounded-2xl border border-[#ded3c2] bg-[#fbf8f2] p-4 shadow-2xs transition hover:border-[#737843]/50"
          >
            <div className="flex items-center gap-3.5">
              <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#d9ddc2] text-[#687343]">
                <Mic className="h-5 w-5" />
              </span>
              <div>
                <p className="text-sm font-semibold text-[#2c241f]">
                  Mock Practice
                </p>
                <p className="text-xs text-[#756b60]">Practice interviews</p>
              </div>
            </div>
            <span className="text-xs font-medium text-[#756b60] transition group-hover:text-[#737843]">
              Open
            </span>
          </Link>

          <Link
            href="/recruiter"
            className="group flex items-center justify-between rounded-2xl border border-[#ded3c2] bg-[#fbf8f2] p-4 shadow-2xs transition hover:border-[#8298aa]"
          >
            <div className="flex items-center gap-3.5">
              <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#dce5eb] text-[#455b6c]">
                <Briefcase className="h-5 w-5" />
              </span>
              <div>
                <p className="text-sm font-semibold text-[#2c241f]">
                  Recruiter Portal
                </p>
                <p className="text-xs text-[#756b60]">Explore openings</p>
              </div>
            </div>
            <span className="text-xs font-medium text-[#756b60] transition group-hover:text-[#455b6c]">
              Open
            </span>
          </Link>
        </div>
      </section>
    </div>
  );
}
