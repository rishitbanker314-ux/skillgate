"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import {
  ArrowRight,
  Briefcase,
  CheckCircle2,
  GraduationCap,
  Loader2,
  ShieldCheck,
} from "lucide-react";
import { switchDemoRoleAction } from "@/app/actions/auth";
import { useSqlInspector } from "@/components/inspector/SqlInspectorProvider";
import { DEMO_PERSONAS, type SkillGateSession } from "@/types/auth";
import type { UserRole } from "@/types/database";

const ROLE_ICONS: Record<UserRole, typeof GraduationCap> = {
  student: GraduationCap,
  recruiter: Briefcase,
  admin: ShieldCheck,
};

const ROLE_ACCENTS: Record<UserRole, string> = {
  student:
    "border-sky-200 hover:border-sky-400 dark:border-sky-900/60 dark:hover:border-sky-500/70",
  recruiter:
    "border-emerald-200 hover:border-emerald-400 dark:border-emerald-900/60 dark:hover:border-emerald-500/70",
  admin:
    "border-amber-200 hover:border-amber-400 dark:border-amber-900/60 dark:hover:border-amber-500/70",
};

const ROLE_ICON_BG: Record<UserRole, string> = {
  student: "bg-sky-500/10 text-sky-600 dark:text-sky-400",
  recruiter: "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400",
  admin: "bg-amber-500/10 text-amber-600 dark:text-amber-400",
};

export function DemoRoleSwitcher({
  activeSession,
}: {
  activeSession: SkillGateSession | null;
}) {
  const router = useRouter();
  const { logEvents } = useSqlInspector();
  const [pendingRole, setPendingRole] = useState<UserRole | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  const handleSwitch = (role: UserRole) => {
    setError(null);
    setPendingRole(role);

    startTransition(async () => {
      const result = await switchDemoRoleAction(role);
      logEvents(result.dbTrace);
      setPendingRole(null);

      if (!result.ok) {
        setError(result.error ?? "Failed to switch demo role.");
        return;
      }

      router.refresh();
    });
  };

  return (
    <section className="rounded-2xl border border-zinc-200 bg-white p-6 shadow-sm dark:border-zinc-800 dark:bg-zinc-900/60">
      <div className="mb-5 flex flex-wrap items-start justify-between gap-3">
        <div>
          <span className="inline-flex items-center rounded-full border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-0.5 text-xs font-medium text-emerald-700 dark:text-emerald-300">
            1-Click Cookie Session Switcher
          </span>
          <h2 className="mt-2 text-lg font-semibold text-zinc-900 dark:text-zinc-100">
            Demo Role Switcher
          </h2>
          <p className="mt-1 text-sm text-zinc-600 dark:text-zinc-400">
            Instantly impersonate seeded PostgreSQL accounts across all three
            SkillGate portals.
          </p>
        </div>

        {activeSession && (
          <Link
            href={DEMO_PERSONAS[activeSession.role].portalHref}
            className="inline-flex items-center gap-1.5 rounded-lg bg-zinc-900 px-3.5 py-2 text-xs font-medium text-white transition hover:bg-zinc-700 dark:bg-zinc-100 dark:text-zinc-900 dark:hover:bg-zinc-300"
          >
            <span>Open {activeSession.role} portal</span>
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        )}
      </div>

      {error && (
        <div className="mb-4 rounded-lg border border-red-300 bg-red-50 px-3.5 py-2.5 text-xs text-red-700 dark:border-red-900/60 dark:bg-red-950/50 dark:text-red-300">
          {error}
        </div>
      )}

      <div className="grid gap-3 sm:grid-cols-3">
        {(Object.keys(DEMO_PERSONAS) as UserRole[]).map((roleKey) => {
          const persona = DEMO_PERSONAS[roleKey];
          const Icon = ROLE_ICONS[roleKey];
          const isCurrent =
            activeSession?.role === roleKey &&
            activeSession?.email === persona.email;
          const isLoading = isPending && pendingRole === roleKey;

          return (
            <button
              key={roleKey}
              type="button"
              disabled={isPending}
              onClick={() => handleSwitch(roleKey)}
              className={`group flex flex-col justify-between rounded-xl border p-4 text-left transition ${
                isCurrent
                  ? "border-zinc-900 bg-zinc-50 ring-1 ring-zinc-900 dark:border-zinc-100 dark:bg-zinc-900 dark:ring-zinc-100"
                  : `bg-white dark:bg-zinc-950/60 ${ROLE_ACCENTS[roleKey]}`
              } disabled:opacity-60`}
            >
              <div>
                <div className="flex items-center justify-between gap-2">
                  <span
                    className={`flex h-9 w-9 items-center justify-center rounded-lg ${ROLE_ICON_BG[roleKey]}`}
                  >
                    <Icon className="h-4 w-4" />
                  </span>
                  {isLoading ? (
                    <Loader2 className="h-4 w-4 animate-spin text-zinc-500" />
                  ) : isCurrent ? (
                    <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/15 px-2 py-0.5 text-[11px] font-medium text-emerald-700 dark:text-emerald-300">
                      <CheckCircle2 className="h-3 w-3" />
                      Active
                    </span>
                  ) : null}
                </div>

                <p className="mt-3 text-sm font-semibold text-zinc-900 dark:text-zinc-100">
                  {persona.label}
                </p>
                <p className="mt-0.5 text-xs font-medium text-zinc-700 dark:text-zinc-300">
                  {persona.title}
                </p>
                <p className="mt-1 text-xs text-zinc-500 dark:text-zinc-400">
                  {persona.description}
                </p>
              </div>

              <p className="mt-3 truncate font-mono text-[11px] text-zinc-500 dark:text-zinc-400">
                {persona.email}
              </p>
            </button>
          );
        })}
      </div>
    </section>
  );
}
