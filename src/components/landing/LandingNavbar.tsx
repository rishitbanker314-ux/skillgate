"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { ArrowRight, GraduationCap, Menu, X } from "lucide-react";
import { DEMO_PERSONAS, type SkillGateSession } from "@/types/auth";

const SECTION_LINKS = [
  { href: "#why-skillgate", label: "Why SkillGate" },
  { href: "#how-it-works", label: "How it works" },
  { href: "#roles", label: "For students" },
  { href: "#for-recruiters", label: "For recruiters" },
] as const;

export function LandingNavbar({
  session,
}: {
  session: SkillGateSession | null;
}) {
  const [scrolled, setScrolled] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 24);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setMobileOpen(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  const portalHref = session
    ? DEMO_PERSONAS[session.role].portalHref
    : "/dashboard";

  return (
    <header
      className={`sticky top-0 z-50 transition-all duration-300 ${
        scrolled
          ? "border-b border-[#ded3c2] bg-[#fbf8f2]/95 py-2.5 shadow-2xs backdrop-blur-sm"
          : "border-b border-transparent bg-[#f7f1e8]/80 py-3.5 backdrop-blur-xs"
      }`}
    >
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 sm:px-8">
        {/* Brand */}
        <Link
          href="/"
          className="flex items-center gap-2.5 rounded-lg focus:outline-none focus-visible:ring-2 focus-visible:ring-[#b9572d]"
        >
          <span className="flex h-8 w-8 items-center justify-center rounded-xl border border-[#ded3c2] bg-[#fbf8f2] text-[#b9572d]">
            <GraduationCap className="h-4 w-4" aria-hidden="true" />
          </span>
          <span className="font-serif text-xl font-semibold tracking-tight text-[#2c241f]">
            SkillGate
          </span>
        </Link>

        {/* Desktop Links */}
        <nav
          aria-label="Landing Navigation"
          className="hidden items-center gap-7 md:flex"
        >
          {SECTION_LINKS.map((item) => (
            <a
              key={item.href}
              href={item.href}
              className="text-xs font-medium text-[#756b60] transition-colors hover:text-[#2c241f] focus:outline-none focus-visible:text-[#b9572d]"
            >
              {item.label}
            </a>
          ))}
        </nav>

        {/* Desktop Actions */}
        <div className="hidden items-center gap-2.5 md:flex">
          {session ? (
            <>
              <Link
                href="/profile"
                className="inline-flex items-center gap-2 rounded-full border border-[#ded3c2] bg-[#fbf8f2] py-1 pr-3 pl-1.5 text-xs font-medium text-[#2c241f] transition hover:bg-[#eee6d7]"
              >
                {session.avatarUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={session.avatarUrl}
                    alt={session.displayName}
                    referrerPolicy="no-referrer"
                    className="h-6 w-6 rounded-full object-cover"
                  />
                ) : (
                  <span className="flex h-6 w-6 items-center justify-center rounded-full bg-[#e9dcc8] text-[11px] font-semibold text-[#2c241f]">
                    {session.displayName.trim().charAt(0).toUpperCase() || "S"}
                  </span>
                )}
                <span className="max-w-[120px] truncate">
                  {session.displayName}
                </span>
              </Link>
              <Link
                href="/dashboard"
                className="inline-flex items-center gap-1.5 rounded-full bg-[#b9572d] px-4 py-2 text-xs font-semibold text-[#fbf8f2] transition hover:bg-[#93401f]"
              >
                <span>Go to dashboard</span>
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </Link>
            </>
          ) : (
            <>
              <a
                href="#auth-switcher"
                className="rounded-full px-3.5 py-2 text-xs font-semibold text-[#2c241f] transition hover:bg-[#eee6d7]"
              >
                Sign in
              </a>
              <Link
                href="/dashboard"
                className="rounded-full border border-[#ded3c2] bg-[#fbf8f2] px-3.5 py-2 text-xs font-semibold text-[#2c241f] transition hover:border-[#b9572d]/50 hover:bg-[#eee6d7]"
              >
                Dashboard
              </Link>
              <a
                href="#auth-switcher"
                className="inline-flex items-center gap-1.5 rounded-full bg-[#b9572d] px-4 py-2 text-xs font-semibold text-[#fbf8f2] transition hover:bg-[#93401f]"
              >
                <span>Get started</span>
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </a>
            </>
          )}
        </div>

        {/* Mobile Menu Trigger */}
        <button
          type="button"
          aria-expanded={mobileOpen}
          aria-controls="landing-mobile-menu"
          aria-label={mobileOpen ? "Close navigation menu" : "Open navigation menu"}
          onClick={() => setMobileOpen((prev) => !prev)}
          className="inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-xl border border-[#ded3c2] bg-[#fbf8f2] text-[#2c241f] transition hover:bg-[#eee6d7] md:hidden"
        >
          {mobileOpen ? (
            <X className="h-4 w-4" aria-hidden="true" />
          ) : (
            <Menu className="h-4 w-4" aria-hidden="true" />
          )}
        </button>
      </div>

      {/* Mobile Dropdown Panel */}
      {mobileOpen && (
        <div
          id="landing-mobile-menu"
          className="border-t border-[#ded3c2] bg-[#fbf8f2] px-4 py-4 shadow-md md:hidden"
        >
          <nav aria-label="Mobile Navigation" className="space-y-1">
            {SECTION_LINKS.map((item) => (
              <a
                key={item.href}
                href={item.href}
                onClick={() => setMobileOpen(false)}
                className="block rounded-xl px-3 py-2.5 text-sm font-medium text-[#2c241f] hover:bg-[#eee6d7]"
              >
                {item.label}
              </a>
            ))}
          </nav>

          <div className="mt-4 flex flex-col gap-2 border-t border-[#ded3c2] pt-4">
            {session ? (
              <>
                <Link
                  href="/dashboard"
                  onClick={() => setMobileOpen(false)}
                  className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[#b9572d] px-4 py-2.5 text-xs font-semibold text-[#fbf8f2]"
                >
                  <span>Go to dashboard</span>
                  <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                </Link>
                <Link
                  href={portalHref}
                  onClick={() => setMobileOpen(false)}
                  className="inline-flex w-full items-center justify-center rounded-xl border border-[#ded3c2] bg-[#f7f1e8] px-4 py-2.5 text-xs font-semibold text-[#2c241f]"
                >
                  Open {session.role} portal
                </Link>
              </>
            ) : (
              <>
                <a
                  href="#auth-switcher"
                  onClick={() => setMobileOpen(false)}
                  className="inline-flex w-full items-center justify-center rounded-xl border border-[#ded3c2] bg-[#f7f1e8] px-4 py-2.5 text-xs font-semibold text-[#2c241f]"
                >
                  Sign in
                </a>
                <a
                  href="#auth-switcher"
                  onClick={() => setMobileOpen(false)}
                  className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[#b9572d] px-4 py-2.5 text-xs font-semibold text-[#fbf8f2]"
                >
                  <span>Get started</span>
                  <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                </a>
                <Link
                  href="/dashboard"
                  onClick={() => setMobileOpen(false)}
                  className="inline-flex w-full items-center justify-center rounded-xl px-4 py-2 text-xs font-medium text-[#756b60]"
                >
                  Explore Dashboard
                </Link>
              </>
            )}
          </div>
        </div>
      )}
    </header>
  );
}
