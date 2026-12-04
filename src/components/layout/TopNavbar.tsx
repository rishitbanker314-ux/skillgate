"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef, useState, useTransition } from "react";
import {
  Briefcase,
  Check,
  ChevronDown,
  GraduationCap,
  Home,
  LogOut,
  Menu,
  Mic,
  Search,
  Settings,
  ShieldCheck,
  User,
  X,
} from "lucide-react";
import {
  resumeSupabaseSessionAction,
  signOutAction,
  switchDemoRoleAction,
} from "@/app/actions/auth";
import { useSqlInspector } from "@/components/inspector/SqlInspectorProvider";
import { createTraceEvent } from "@/lib/inspector/trace";
import { createClient as createBrowserSupabase } from "@/lib/supabase/client";
import {
  DEMO_PERSONAS,
  type BackgroundAccountSummary,
  type SkillGateSession,
} from "@/types/auth";
import type { UserRole } from "@/types/database";

const NAV_LINKS = [
  { href: "/dashboard", label: "Overview", icon: Home },
  { href: "/student", label: "Student Portal", icon: GraduationCap },
  { href: "/student/practice", label: "Mock Practice", icon: Mic },
  { href: "/recruiter", label: "Recruiter Portal", icon: Briefcase },
  { href: "/admin", label: "Admin Portal", icon: ShieldCheck },
  { href: "/profile", label: "Profile", icon: User },
] as const;

const ROLE_LABELS: Record<UserRole, string> = {
  student: "Student",
  recruiter: "Recruiter",
  admin: "Admin",
};

export function NavbarFallback() {
  return (
    <>
      <aside className="fixed inset-y-0 left-0 z-40 hidden w-60 flex-col border-r border-[#ded3c2] bg-[#f5efe5] px-4 py-5 lg:flex">
        <div className="flex items-center gap-2.5 px-2">
          <GraduationCap className="h-5 w-5 text-[#2c241f]" />
          <span className="font-serif text-xl font-semibold tracking-tight text-[#2c241f]">
            SkillGate
          </span>
        </div>
        <div className="mt-8 space-y-2">
          {Array.from({ length: 5 }).map((_, i) => (
            <div
              key={i}
              className="h-9 animate-pulse rounded-xl bg-[#eee6d7]"
            />
          ))}
        </div>
      </aside>
      <header className="sticky top-0 z-30 border-b border-[#ded3c2]/80 bg-[#f7f1e8]/95 backdrop-blur-sm lg:pl-60">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-8">
          <div className="h-9 w-56 animate-pulse rounded-full bg-[#eee6d7]" />
          <div className="h-9 w-28 animate-pulse rounded-full bg-[#eee6d7]" />
        </div>
      </header>
    </>
  );
}

export function TopNavbar({
  session,
  backgroundAccount = null,
}: {
  session: SkillGateSession | null;
  backgroundAccount?: BackgroundAccountSummary | null;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const { logEvents, toggleOpen } = useSqlInspector();

  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [roleMenuOpen, setRoleMenuOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [searchFocused, setSearchFocused] = useState(false);
  const [isPending, startTransition] = useTransition();

  const searchRef = useRef<HTMLInputElement | null>(null);
  const roleMenuRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        searchRef.current?.focus();
      }
      if (e.key === "Escape") {
        setRoleMenuOpen(false);
        setSearchFocused(false);
        setMobileMenuOpen(false);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (
        roleMenuRef.current &&
        !roleMenuRef.current.contains(e.target as Node)
      ) {
        setRoleMenuOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const handleSwitchRole = (role: UserRole) => {
    setRoleMenuOpen(false);
    startTransition(async () => {
      const result = await switchDemoRoleAction(role);
      logEvents(result.dbTrace);
      router.refresh();
    });
  };

  const handleSignOut = () => {
    setRoleMenuOpen(false);
    startTransition(async () => {
      const result = await signOutAction();
      logEvents(result.dbTrace);
      router.refresh();
    });
  };

  const handleResumeGoogle = () => {
    setRoleMenuOpen(false);
    startTransition(async () => {
      const result = await resumeSupabaseSessionAction();
      logEvents(result.dbTrace);
      router.refresh();
    });
  };

  const handleGoogleSignIn = async () => {
    setRoleMenuOpen(false);
    try {
      const supabase = createBrowserSupabase();
      logEvents([
        createTraceEvent(
          "AUTH",
          "supabase.auth.oauth",
          "SIGN_IN_GOOGLE",
          "Initiated Google OAuth sign-in from header menu"
        ),
      ]);
      const { data, error } = await supabase.auth.signInWithOAuth({
        provider: "google",
        options: {
          redirectTo: `${window.location.origin}/auth/callback?next=/profile`,
          queryParams: { prompt: "select_account" },
        },
      });
      if (error) {
        router.push(`/?auth_error=${encodeURIComponent(error.message)}#auth-switcher`);
        return;
      }
      if (data?.url) {
        window.location.assign(data.url);
      }
    } catch {
      router.push("/#auth-switcher");
    }
  };

  const isNavItemActive = (href: string) => {
    if (href === "/dashboard") return pathname === "/dashboard";
    if (href === "/student") {
      return pathname === "/student";
    }
    return pathname.startsWith(href);
  };

  const matchingNav = NAV_LINKS.filter((item) =>
    item.label.toLowerCase().includes(searchQuery.trim().toLowerCase())
  );

  const initials = session
    ? session.displayName.trim().charAt(0).toUpperCase() ||
      ROLE_LABELS[session.role].charAt(0)
    : "?";

  return (
    <>
      {/* Desktop Warm Editorial Sidebar */}
      <aside className="fixed inset-y-0 left-0 z-40 hidden w-60 flex-col justify-between border-r border-[#ded3c2] bg-[#f5efe5] px-4 py-6 lg:flex">
        <div>
          <Link href="/" className="flex items-center gap-2.5 px-2">
            <GraduationCap className="h-5 w-5 text-[#2c241f]" />
            <span className="font-serif text-xl font-semibold tracking-tight text-[#2c241f]">
              SkillGate
            </span>
          </Link>

          <div className="mt-8">
            <p className="px-3 text-[11px] font-medium tracking-wide text-[#756b60]">
              Today
            </p>
            <nav aria-label="Primary Navigation" className="mt-2 space-y-1">
              {NAV_LINKS.map((item) => {
                const Icon = item.icon;
                const active = isNavItemActive(item.href);

                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    className={`flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition ${
                      active
                        ? "bg-[#b9572d] text-[#fbf8f2] shadow-xs"
                        : "text-[#2c241f] hover:bg-[#eee6d7]"
                    }`}
                  >
                    <Icon
                      className={`h-4 w-4 ${
                        active ? "text-[#fbf8f2]" : "text-[#756b60]"
                      }`}
                    />
                    <span>{item.label}</span>
                  </Link>
                );
              })}
            </nav>
          </div>
        </div>

        <div className="space-y-1 border-t border-[#ded3c2]/70 pt-4">
          <Link
            href="/#auth-switcher"
            className="flex items-center gap-3 rounded-xl px-3 py-2 text-sm font-medium text-[#756b60] transition hover:bg-[#eee6d7] hover:text-[#2c241f]"
          >
            <Settings className="h-4 w-4" />
            <span>Settings &amp; Roles</span>
          </Link>
        </div>
      </aside>

      {/* Mobile Slide-Over Sidebar */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-[#2c241f]/30"
            onClick={() => setMobileMenuOpen(false)}
          />
          <aside className="relative z-10 flex w-64 flex-col justify-between border-r border-[#ded3c2] bg-[#f5efe5] px-4 py-6">
            <div>
              <div className="flex items-center justify-between px-2">
                <Link
                  href="/"
                  onClick={() => setMobileMenuOpen(false)}
                  className="flex items-center gap-2.5"
                >
                  <GraduationCap className="h-5 w-5 text-[#2c241f]" />
                  <span className="font-serif text-xl font-semibold text-[#2c241f]">
                    SkillGate
                  </span>
                </Link>
                <button
                  type="button"
                  onClick={() => setMobileMenuOpen(false)}
                  aria-label="Close navigation menu"
                  className="rounded-lg p-1 text-[#756b60] hover:bg-[#eee6d7]"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <nav className="mt-7 space-y-1">
                {NAV_LINKS.map((item) => {
                  const Icon = item.icon;
                  const active = isNavItemActive(item.href);
                  return (
                    <Link
                      key={item.href}
                      href={item.href}
                      onClick={() => setMobileMenuOpen(false)}
                      className={`flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition ${
                        active
                          ? "bg-[#b9572d] text-[#fbf8f2]"
                          : "text-[#2c241f] hover:bg-[#eee6d7]"
                      }`}
                    >
                      <Icon className="h-4 w-4" />
                      <span>{item.label}</span>
                    </Link>
                  );
                })}
              </nav>
            </div>

            <div className="border-t border-[#ded3c2] pt-3">
              <button
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  toggleOpen();
                }}
                className="flex w-full items-center gap-2 rounded-xl px-3 py-2 text-xs font-medium text-[#756b60] hover:bg-[#eee6d7]"
              >
                <Settings className="h-4 w-4" />
                <span>Toggle SQL Inspector</span>
              </button>
            </div>
          </aside>
        </div>
      )}

      {/* Top Utility Header */}
      <header className="sticky top-0 z-30 border-b border-[#ded3c2]/75 bg-[#f7f1e8]/95 backdrop-blur-sm lg:pl-60">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-3 px-4 sm:px-8">
          {/* Left: Mobile Trigger or Desktop Context */}
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Open menu"
              className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-[#ded3c2] bg-[#fbf8f2] text-[#2c241f] hover:bg-[#eee6d7] lg:hidden"
            >
              <Menu className="h-4 w-4" />
            </button>
            <Link
              href="/"
              className="flex items-center gap-2 font-serif text-lg font-semibold text-[#2c241f] lg:hidden"
            >
              <GraduationCap className="h-4 w-4" />
              <span>SkillGate</span>
            </Link>
          </div>

          {/* Right: Quick Search Pill & Role Menu */}
          <div className="flex flex-1 items-center justify-end gap-3">
            <div className="relative hidden w-64 sm:block">
              <Search className="pointer-events-none absolute top-2.5 left-3.5 h-3.5 w-3.5 text-[#756b60]" />
              <input
                ref={searchRef}
                type="search"
                value={searchQuery}
                onFocus={() => setSearchFocused(true)}
                onBlur={() => setTimeout(() => setSearchFocused(false), 150)}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search portals..."
                className="w-full rounded-full border border-[#ded3c2] bg-[#fbf8f2] py-1.5 pr-12 pl-9 text-xs text-[#2c241f] placeholder:text-[#756b60] focus:border-[#b9572d] focus:outline-none"
              />
              <span className="pointer-events-none absolute top-1.5 right-2.5 rounded-md border border-[#ded3c2] bg-[#eee6d7] px-1.5 py-0.5 font-mono text-[10px] text-[#756b60]">
                ⌘K
              </span>

              {searchFocused && (
                <div className="absolute right-0 left-0 z-50 mt-1.5 rounded-2xl border border-[#ded3c2] bg-[#fbf8f2] p-1.5 shadow-lg">
                  {matchingNav.length === 0 ? (
                    <p className="px-3 py-2 text-xs text-[#756b60]">
                      No matching portal route.
                    </p>
                  ) : (
                    matchingNav.map((item) => {
                      const Icon = item.icon;
                      return (
                        <Link
                          key={item.href}
                          href={item.href}
                          onMouseDown={() => router.push(item.href)}
                          className="flex items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-medium text-[#2c241f] hover:bg-[#eee6d7]"
                        >
                          <Icon className="h-3.5 w-3.5 text-[#756b60]" />
                          <span>{item.label}</span>
                        </Link>
                      );
                    })
                  )}
                </div>
              )}
            </div>

            {/* Active User / Role Switcher Dropdown */}
            <div ref={roleMenuRef} className="relative flex items-center gap-2">
              <button
                type="button"
                disabled={isPending}
                onClick={() => setRoleMenuOpen((prev) => !prev)}
                className="inline-flex cursor-pointer items-center gap-2 rounded-full border border-[#ded3c2] bg-[#fbf8f2] py-1 pr-3 pl-1.5 text-xs font-medium text-[#2c241f] shadow-2xs transition hover:bg-[#eee6d7] disabled:opacity-50"
              >
                {session?.avatarUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={session.avatarUrl}
                    alt={session.displayName}
                    referrerPolicy="no-referrer"
                    className="h-7 w-7 rounded-full object-cover"
                  />
                ) : (
                  <span className="flex h-7 w-7 items-center justify-center rounded-full bg-[#e9dcc8] font-semibold text-[#2c241f]">
                    {initials}
                  </span>
                )}
                <span className="max-w-[140px] truncate">
                  {session ? session.displayName : "Sign In"}
                </span>
                {session && (
                  <span className="hidden rounded-full bg-[#eee6d7] px-1.5 py-0.5 text-[10px] text-[#756b60] md:inline">
                    {ROLE_LABELS[session.role]}
                  </span>
                )}
                <ChevronDown className="h-3.5 w-3.5 text-[#756b60]" />
              </button>

              {session && (
                <button
                  type="button"
                  disabled={isPending}
                  onClick={handleSignOut}
                  className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-[#dfc0b2] bg-[#fbf8f2] px-3 py-1.5 text-xs font-medium text-[#93401f] shadow-2xs transition hover:bg-[#f6e4dc] disabled:opacity-50"
                >
                  <LogOut className="h-3.5 w-3.5" />
                  <span className="hidden sm:inline">Sign Out</span>
                </button>
              )}

              {roleMenuOpen && (
                <div className="absolute top-full right-0 z-50 mt-2 w-68 rounded-2xl border border-[#ded3c2] bg-[#fbf8f2] p-2 shadow-lg">
                  {session && (
                    <div className="mb-1.5 border-b border-[#ded3c2] px-3 py-2">
                      <p className="truncate text-xs font-semibold text-[#2c241f]">
                        {session.displayName}
                      </p>
                      <p className="truncate text-[11px] text-[#756b60]">
                        {session.email}
                      </p>
                      <Link
                        href="/profile"
                        onClick={() => setRoleMenuOpen(false)}
                        className="mt-1.5 inline-flex items-center gap-1 text-[11px] font-semibold text-[#b9572d] underline underline-offset-2"
                      >
                        <User className="h-3 w-3" />
                        <span>View Profile &amp; Links</span>
                      </Link>
                    </div>
                  )}

                  {backgroundAccount && (
                    <div className="mb-1.5 border-b border-[#ded3c2] pb-1.5">
                      <button
                        type="button"
                        onClick={handleResumeGoogle}
                        className="flex w-full cursor-pointer items-center gap-2 rounded-xl border border-[#c2c8a3] bg-[#d9ddc2]/55 px-3 py-2 text-left text-xs transition hover:bg-[#d9ddc2]"
                      >
                        {backgroundAccount.avatarUrl ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img
                            src={backgroundAccount.avatarUrl}
                            alt={backgroundAccount.displayName}
                            referrerPolicy="no-referrer"
                            className="h-6 w-6 shrink-0 rounded-full object-cover"
                          />
                        ) : (
                          <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#687343] text-[10px] font-bold text-[#fbf8f2]">
                            {backgroundAccount.displayName.charAt(0).toUpperCase()}
                          </span>
                        )}
                        <div className="min-w-0 flex-1">
                          <p className="truncate font-semibold text-[#2c241f]">
                            Resume {backgroundAccount.displayName}
                          </p>
                          <p className="truncate text-[10px] text-[#535931]">
                            Your signed-in {backgroundAccount.role} account
                          </p>
                        </div>
                      </button>
                    </div>
                  )}

                  <p className="px-3 py-1 text-[10px] font-semibold tracking-wider text-[#756b60] uppercase">
                    Demo Role Switcher
                  </p>
                  {(Object.keys(DEMO_PERSONAS) as UserRole[]).map((roleKey) => {
                    const persona = DEMO_PERSONAS[roleKey];
                    const isCurrent = session?.role === roleKey;
                    return (
                      <button
                        key={roleKey}
                        type="button"
                        onClick={() => handleSwitchRole(roleKey)}
                        className="flex w-full cursor-pointer items-center justify-between rounded-xl px-3 py-2 text-left text-xs transition hover:bg-[#eee6d7]"
                      >
                        <div>
                          <p className="font-medium text-[#2c241f]">
                            {persona.label}
                          </p>
                          <p className="text-[11px] text-[#756b60]">
                            {persona.title}
                          </p>
                        </div>
                        {isCurrent && (
                          <Check className="h-3.5 w-3.5 text-[#687343]" />
                        )}
                      </button>
                    );
                  })}

                  <div className="mt-1.5 border-t border-[#ded3c2] pt-1.5">
                    <button
                      type="button"
                      onClick={() => void handleGoogleSignIn()}
                      className="flex w-full cursor-pointer items-center gap-2 rounded-xl px-3 py-2 text-xs font-semibold text-[#2c241f] transition hover:bg-[#eee6d7]"
                    >
                      <span className="flex h-4 w-4 items-center justify-center rounded-full bg-[#e9dcc8] text-[10px] font-bold text-[#b9572d]">
                        G
                      </span>
                      <span>Sign in with Google</span>
                    </button>
                  </div>

                  {session && (
                    <div className="mt-1 border-t border-[#ded3c2] pt-1">
                      <button
                        type="button"
                        onClick={handleSignOut}
                        className="flex w-full cursor-pointer items-center gap-2 rounded-xl px-3 py-2 text-xs font-medium text-[#93401f] transition hover:bg-[#f6e4dc]"
                      >
                        <LogOut className="h-3.5 w-3.5" />
                        <span>Sign Out</span>
                      </button>
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>
      </header>
    </>
  );
}
