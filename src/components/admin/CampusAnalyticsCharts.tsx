"use client";

import { useSyncExternalStore } from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import type { RejectionBreakdownItem } from "@/lib/admin/data";
import type { CampusSkillGapRow } from "@/types/database";

const PIE_COLORS = ["#ef4444", "#f97316", "#f59e0b", "#0ea5e9", "#10b981"];

function useIsMounted(): boolean {
  return useSyncExternalStore(
    () => () => {},
    () => true,
    () => false
  );
}

export function CampusAnalyticsCharts({
  skillGapData,
  rejectionBreakdown,
  applicationSummary,
}: {
  skillGapData: CampusSkillGapRow[];
  rejectionBreakdown: RejectionBreakdownItem[];
  applicationSummary: {
    total: number;
    rejected: number;
    waitlisted: number;
    activeRounds: number;
    shortlistedOrOffered: number;
  };
}) {
  const mounted = useIsMounted();

  const chartSkills = skillGapData
    .filter(
      (s) =>
        Number(s.internship_demand ?? 0) > 0 ||
        Number(s.student_supply ?? 0) > 0
    )
    .slice(0, 10)
    .map((s) => ({
      name: s.skill_name ?? "Skill",
      demand: Number(s.internship_demand ?? 0),
      supply: Number(s.student_supply ?? 0),
      verified: Number(s.verified_supply ?? 0),
      gap: Number(s.skill_gap ?? 0),
    }));

  const fallbackFunnelPie = [
    { name: "Shortlisted / Offered", value: applicationSummary.shortlistedOrOffered },
    { name: "In Assessments", value: applicationSummary.activeRounds },
    { name: "Waitlisted", value: applicationSummary.waitlisted },
    { name: "Rejected", value: applicationSummary.rejected },
  ].filter((d) => d.value > 0);

  const pieData =
    rejectionBreakdown.length > 0
      ? rejectionBreakdown.map((item) => ({
          name: item.reason,
          value: item.count,
        }))
      : fallbackFunnelPie;

  return (
    <section className="grid gap-6 lg:grid-cols-12">
      <div className="flex flex-col gap-3 rounded-2xl border border-zinc-200 bg-white p-6 shadow-sm lg:col-span-7 dark:border-zinc-800 dark:bg-zinc-900/60">
        <div>
          <h2 className="text-base font-semibold text-zinc-900 dark:text-zinc-100">
            Top Demanded vs. Missing Skills
          </h2>
          <p className="text-xs text-zinc-500 dark:text-zinc-400">
            Powered by PostgreSQL View{" "}
            <code className="font-mono">v_campus_skill_gap</code>.
          </p>
        </div>

        <div className="h-72 w-full">
          {!mounted ? (
            <div className="h-full w-full animate-pulse rounded-xl bg-zinc-100 dark:bg-zinc-800" />
          ) : chartSkills.length === 0 ? (
            <div className="flex h-full items-center justify-center rounded-xl border border-dashed border-zinc-300 text-xs text-zinc-500 dark:border-zinc-700">
              No skill gap data available yet.
            </div>
          ) : (
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={chartSkills}
                margin={{ top: 10, right: 12, left: -12, bottom: 20 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="#52525b33" />
                <XAxis
                  dataKey="name"
                  tick={{ fontSize: 11 }}
                  interval={0}
                  angle={-20}
                  textAnchor="end"
                  height={50}
                />
                <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                <Tooltip />
                <Legend wrapperStyle={{ fontSize: 11 }} />
                <Bar
                  dataKey="demand"
                  name="Internship Demand"
                  fill="#0ea5e9"
                  radius={[4, 4, 0, 0]}
                />
                <Bar
                  dataKey="supply"
                  name="Student Supply"
                  fill="#10b981"
                  radius={[4, 4, 0, 0]}
                />
                <Bar
                  dataKey="gap"
                  name="Skill Gap"
                  fill="#ef4444"
                  radius={[4, 4, 0, 0]}
                />
              </BarChart>
            </ResponsiveContainer>
          )}
        </div>
      </div>

      <div className="flex flex-col gap-3 rounded-2xl border border-zinc-200 bg-white p-6 shadow-sm lg:col-span-5 dark:border-zinc-800 dark:bg-zinc-900/60">
        <div>
          <h2 className="text-base font-semibold text-zinc-900 dark:text-zinc-100">
            Rejection Reason Breakdown
          </h2>
          <p className="text-xs text-zinc-500 dark:text-zinc-400">
            {rejectionBreakdown.length > 0
              ? "Aggregated from trigger-computed rejection reasons."
              : `No rejections recorded across ${applicationSummary.total} application(s) yet.`}
          </p>
        </div>

        <div className="h-56 w-full">
          {!mounted ? (
            <div className="h-full w-full animate-pulse rounded-xl bg-zinc-100 dark:bg-zinc-800" />
          ) : pieData.length === 0 ? (
            <div className="flex h-full items-center justify-center rounded-xl border border-dashed border-zinc-300 px-4 text-center text-xs text-zinc-500 dark:border-zinc-700">
              Submit applications from the Student Portal to populate rejection
              and funnel distributions.
            </div>
          ) : (
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={pieData}
                  dataKey="value"
                  nameKey="name"
                  cx="50%"
                  cy="50%"
                  innerRadius={45}
                  outerRadius={78}
                  paddingAngle={3}
                >
                  {pieData.map((entry, idx) => (
                    <Cell
                      key={entry.name}
                      fill={PIE_COLORS[idx % PIE_COLORS.length]}
                    />
                  ))}
                </Pie>
                <Tooltip />
                <Legend wrapperStyle={{ fontSize: 11 }} />
              </PieChart>
            </ResponsiveContainer>
          )}
        </div>

        {rejectionBreakdown.length > 0 && (
          <ul className="flex flex-col gap-1.5 border-t border-zinc-200 pt-3 text-xs dark:border-zinc-800">
            {rejectionBreakdown.slice(0, 4).map((item, idx) => (
              <li
                key={item.reason}
                className="flex items-center justify-between gap-2"
              >
                <span className="flex min-w-0 items-center gap-2 truncate text-zinc-700 dark:text-zinc-300">
                  <span
                    className="size-2 shrink-0 rounded-full"
                    style={{
                      backgroundColor: PIE_COLORS[idx % PIE_COLORS.length],
                    }}
                  />
                  <span className="truncate">{item.reason}</span>
                </span>
                <span className="font-mono font-semibold text-zinc-900 dark:text-zinc-100">
                  {item.count}
                </span>
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  );
}
