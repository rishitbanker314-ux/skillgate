"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useTransition } from "react";
import {
  Briefcase,
  Database,
  GraduationCap,
  LogOut,
  Mic,
  ShieldCheck,
  UserCheck,
} from "lucide-react";
import { signOutAction } from "@/app/actions/auth";
import { useSqlInspector } from "@/components/inspector/SqlInspectorProvider";
import type { SkillGateSession } from "@/types/auth";
import type { UserRole } from "@/types/database";

const NAV_LINKS = [
  { href: "/", label: "Overview", icon: Database },
  { href: "/student", label: "Student Portal", icon: GraduationCap },
  { href: "/student/practice", label: "Mock Practice", icon: Mic },
  { href: "/recruiter", label: "Recruiter Portal", icon: Briefcase },
  { href: "/admin", label: "Admin Portal", icon: ShieldCheck },
] as const;

const ROLE_BADGE_STYLES: Record<UserRole, string> = {
  student:
    "border-sky-500/30 bg-sky-500/10 text-sky-700 dark:text-sky-300",
  recruiter:
    "border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300",
  admin:
    "border-amber-500/30 bg-amber-500/10 text-amber-700 dark:text-amber-300",
};

export function NavbarFallback() {
  return (
    <header className="sticky top-0 z-40 border-b border-zinc-200 bg-white/85 backdrop-blur-md dark:border-zinc-800 dark:bg-zinc-950/85">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6">
        <div className="flex items-center gap-2.5">
          <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-zinc-900 text-white dark:bg-zinc-100 dark:text-zinc-900">
            <Database className="h-4 w-4" />
          </div>
          <span className="text-base font-semibold tracking-tight text-zinc-900 dark:text-zinc-100">
            SkillGate
          </span>
        </div>
        <div className="h-8 w-36 animate-pulse rounded-full bg-zinc-200 dark:bg-zinc-800" />
      </div>
    </header>
  );
}

export function TopNavbar({ session }: { session: SkillGateSession | null }) {
  const pathname = usePathname();
  const router = useRouter();
  const { logEvents } = useSqlInspector();
  const [isPending, startTransition] = useTransition();

  const handleSignOut = () => {
    startTransition(async () => {
      const result = await signOutAction();
      logEvents(result.dbTrace);
      router.refresh();
    });
  };

  return (
    <header className="sticky top-0 z-40 border-b border-zinc-200 bg-white/85 backdrop-blur-md dark:border-zinc-800 dark:bg-zinc-950/85">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-4 px-4 sm:px-6">
        <div className="flex items-center gap-6">
          <Link href="/" className="flex items-center gap-2.5">
            <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-zinc-900 text-white shadow-sm dark:bg-zinc-100 dark:text-zinc-900">
              <Database className="h-4 w-4" />
            </span>
            <span className="flex flex-col">
              <span className="text-sm font-semibold tracking-tight text-zinc-900 dark:text-zinc-100 sm:text-base">
                SkillGate
              </span>
              <span className="hidden text-[11px] text-zinc-500 dark:text-zinc-400 sm:block">
                PostgreSQL Placement Engine
              </span>
            </span>
          </Link>

          <nav
            aria-label="Primary Navigation"
            className="hidden items-center gap-1 lg:flex"
          >
            {NAV_LINKS.map((item) => {
              const Icon = item.icon;
              const isActive =
                item.href === "/"
                  ? pathname === "/"
                  : pathname.startsWith(item.href);

              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-sm font-medium transition ${
                    isActive
                      ? "bg-zinc-900 text-white dark:bg-zinc-100 dark:text-zinc-900"
                      : "text-zinc-600 hover:bg-zinc-100 hover:text-zinc-900 dark:text-zinc-400 dark:hover:bg-zinc-900 dark:hover:text-zinc-100"
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" />
                  {item.label}
                </Link>
              );
            })}
          </nav>
        </div>

        <div className="flex items-center gap-2.5">
          {session ? (
            <>
              <div className="flex items-center gap-2 rounded-full border border-zinc-200 bg-zinc-50 px-3 py-1.5 dark:border-zinc-800 dark:bg-zinc-900">
                <UserCheck className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
                <div className="flex items-center gap-2 text-xs">
                  <span className="font-medium text-zinc-900 dark:text-zinc-100">
                    {session.displayName}
                  </span>
                  <span
                    className={`rounded-full border px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider ${
                      ROLE_BADGE_STYLES[session.role]
                    }`}
                  >
                    {session.role}
                  </span>
                </div>
              </div>

              <button
                type="button"
                onClick={handleSignOut}
                disabled={isPending}
                className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-200 bg-white px-3 py-1.5 text-xs font-medium text-zinc-700 transition hover:bg-zinc-100 disabled:opacity-50 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-300 dark:hover:bg-zinc-800"
              >
                <LogOut className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">Sign Out</span>
              </button>
            </>
          ) : (
            <span className="rounded-full border border-zinc-200 bg-zinc-50 px-3 py-1.5 text-xs font-medium text-zinc-600 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-400">
              No Active Role Selected
            </span>
          )}
        </div>
      </div>
    </header>
  );
}
