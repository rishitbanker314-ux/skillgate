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
import {
  resumeSupabaseSessionAction,
  switchDemoRoleAction,
} from "@/app/actions/auth";
import { useSqlInspector } from "@/components/inspector/SqlInspectorProvider";
import {
  DEMO_PERSONAS,
  type BackgroundAccountSummary,
  type SkillGateSession,
} from "@/types/auth";
import type { UserRole } from "@/types/database";

const ROLE_ICONS: Record<UserRole, typeof GraduationCap> = {
  student: GraduationCap,
  recruiter: Briefcase,
  admin: ShieldCheck,
};

const ROLE_ICON_BG: Record<UserRole, string> = {
  student: "bg-[#dce5eb] text-[#455b6c]",
  recruiter: "bg-[#d9ddc2] text-[#535931]",
  admin: "bg-[#f4dfd5] text-[#93401f]",
};

export function DemoRoleSwitcher({
  activeSession,
  backgroundAccount = null,
}: {
  activeSession: SkillGateSession | null;
  backgroundAccount?: BackgroundAccountSummary | null;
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

  const handleResumeBackground = () => {
    setError(null);
    startTransition(async () => {
      const result = await resumeSupabaseSessionAction();
      logEvents(result.dbTrace);
      if (!result.ok) {
        setError(result.error ?? "Failed to resume signed-in account.");
        return;
      }
      router.refresh();
    });
  };

  return (
    <section className="rounded-2xl border border-[#ded3c2] bg-[#fbf8f2] p-6 shadow-2xs">
      <div className="mb-5 flex flex-wrap items-start justify-between gap-3">
        <div>
          <span className="inline-flex items-center rounded-full border border-[#c2c8a3] bg-[#d9ddc2]/70 px-2.5 py-0.5 text-xs font-medium text-[#535931]">
            1-Click Cookie Session Switcher
          </span>
          <h2 className="mt-2 font-serif text-xl font-medium text-[#2c241f]">
            Demo Role Switcher
          </h2>
          <p className="mt-1 text-sm text-[#756b60]">
            Instantly switch between seeded PostgreSQL accounts across all three
            SkillGate portals.
          </p>
        </div>

        {activeSession && (
          <Link
            href={DEMO_PERSONAS[activeSession.role].portalHref}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#b9572d] px-3.5 py-2 text-xs font-medium text-[#fbf8f2] transition hover:bg-[#93401f]"
          >
            <span>Open {activeSession.role} portal</span>
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        )}
      </div>

      {backgroundAccount && (
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#c2c8a3] bg-[#d9ddc2]/55 px-4 py-3 text-xs">
          <div className="flex min-w-0 items-center gap-2.5">
            {backgroundAccount.avatarUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={backgroundAccount.avatarUrl}
                alt={backgroundAccount.displayName}
                referrerPolicy="no-referrer"
                className="h-7 w-7 shrink-0 rounded-full border border-[#c2c8a3] object-cover"
              />
            ) : (
              <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[#687343] font-semibold text-[#fbf8f2]">
                {backgroundAccount.displayName.charAt(0).toUpperCase()}
              </span>
            )}
            <div className="min-w-0">
              <p className="truncate font-semibold text-[#2c241f]">
                Your account ({backgroundAccount.displayName}) is still signed in
              </p>
              <p className="truncate text-[11px] text-[#535931]">
                {backgroundAccount.email} • {backgroundAccount.role}
              </p>
            </div>
          </div>

          <button
            type="button"
            disabled={isPending}
            onClick={handleResumeBackground}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-[#687343] px-3 py-1.5 text-xs font-semibold text-[#fbf8f2] transition hover:bg-[#535931] disabled:opacity-50"
          >
            <span>Resume My Account</span>
            <ArrowRight className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      {error && (
        <div className="mb-4 rounded-xl border border-[#dfc0b2] bg-[#f6e4dc] px-3.5 py-2.5 text-xs text-[#93401f]">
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
              className={`group flex cursor-pointer flex-col justify-between rounded-xl border p-4 text-left transition ${
                isCurrent
                  ? "border-[#b9572d] bg-[#eee6d7]/80 ring-1 ring-[#b9572d]"
                  : "border-[#ded3c2] bg-[#f7f1e8]/60 hover:border-[#b9572d]/60 hover:bg-[#eee6d7]/50"
              } disabled:opacity-60`}
            >
              <div>
                <div className="flex items-center justify-between gap-2">
                  <span
                    className={`flex h-9 w-9 items-center justify-center rounded-xl ${ROLE_ICON_BG[roleKey]}`}
                  >
                    <Icon className="h-4 w-4" />
                  </span>
                  {isLoading ? (
                    <Loader2 className="h-4 w-4 animate-spin text-[#756b60]" />
                  ) : isCurrent ? (
                    <span className="inline-flex items-center gap-1 rounded-full bg-[#d9ddc2] px-2 py-0.5 text-[11px] font-medium text-[#535931]">
                      <CheckCircle2 className="h-3 w-3" />
                      Active
                    </span>
                  ) : null}
                </div>

                <p className="mt-3 text-sm font-semibold text-[#2c241f]">
                  {persona.label}
                </p>
                <p className="mt-0.5 text-xs font-medium text-[#756b60]">
                  {persona.title}
                </p>
                <p className="mt-1 text-xs text-[#756b60]">
                  {persona.description}
                </p>
              </div>

              <div className="mt-4 flex items-center justify-between border-t border-[#ded3c2]/80 pt-2.5 text-[11px] font-medium text-[#756b60]">
                <span className="truncate font-mono">{persona.email}</span>
                <span className="text-[#b9572d] transition group-hover:translate-x-0.5">
                  →
                </span>
              </div>
            </button>
          );
        })}
      </div>
    </section>
  );
}
