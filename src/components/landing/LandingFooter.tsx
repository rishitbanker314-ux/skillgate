import Link from "next/link";
import { GraduationCap } from "lucide-react";

export function LandingFooter() {
  return (
    <footer className="border-t border-[#ded3c2] bg-[#fbf8f2] px-4 py-12 sm:px-8">
      <div className="mx-auto max-w-6xl">
        <div className="grid gap-10 sm:grid-cols-2 lg:grid-cols-12">
          <div className="space-y-3 lg:col-span-4">
            <Link href="/" className="inline-flex items-center gap-2.5">
              <span className="flex h-8 w-8 items-center justify-center rounded-xl border border-[#ded3c2] bg-[#f7f1e8] text-[#b9572d]">
                <GraduationCap className="h-4 w-4" aria-hidden="true" />
              </span>
              <span className="font-serif text-xl font-semibold text-[#2c241f]">
                SkillGate
              </span>
            </Link>
            <p className="max-w-xs text-xs leading-relaxed text-[#756b60]">
              Calm, structured university placement and career readiness studio
              connecting student preparation with transparent campus hiring.
            </p>
          </div>

          <div className="space-y-2.5 lg:col-span-2">
            <p className="text-xs font-semibold text-[#2c241f]">Product</p>
            <ul className="space-y-2 text-xs text-[#756b60]">
              <li>
                <a href="#why-skillgate" className="hover:text-[#2c241f]">
                  Why SkillGate
                </a>
              </li>
              <li>
                <a href="#how-it-works" className="hover:text-[#2c241f]">
                  How it works
                </a>
              </li>
              <li>
                <Link href="/dashboard" className="hover:text-[#2c241f]">
                  Overview Dashboard
                </Link>
              </li>
            </ul>
          </div>

          <div className="space-y-2.5 lg:col-span-2">
            <p className="text-xs font-semibold text-[#2c241f]">Students</p>
            <ul className="space-y-2 text-xs text-[#756b60]">
              <li>
                <Link href="/student" className="hover:text-[#2c241f]">
                  Student Portal
                </Link>
              </li>
              <li>
                <Link href="/student/practice" className="hover:text-[#2c241f]">
                  Mock Practice
                </Link>
              </li>
              <li>
                <Link href="/profile" className="hover:text-[#2c241f]">
                  Profile &amp; Links
                </Link>
              </li>
            </ul>
          </div>

          <div className="space-y-2.5 lg:col-span-2">
            <p className="text-xs font-semibold text-[#2c241f]">
              Recruiters &amp; Admin
            </p>
            <ul className="space-y-2 text-xs text-[#756b60]">
              <li>
                <Link href="/recruiter" className="hover:text-[#2c241f]">
                  Recruiter Portal
                </Link>
              </li>
              <li>
                <Link href="/admin" className="hover:text-[#2c241f]">
                  Admin Portal
                </Link>
              </li>
              <li>
                <a href="#auth-switcher" className="hover:text-[#2c241f]">
                  Role Switcher &amp; Sign In
                </a>
              </li>
            </ul>
          </div>

          <div className="space-y-2.5 lg:col-span-2">
            <p className="text-xs font-semibold text-[#2c241f]">Trust</p>
            <ul className="space-y-2 text-xs text-[#756b60]">
              <li>
                <a href="#why-skillgate" className="hover:text-[#2c241f]">
                  Privacy
                </a>
              </li>
              <li>
                <a href="#how-it-works" className="hover:text-[#2c241f]">
                  Terms
                </a>
              </li>
              <li>
                <a href="#auth-switcher" className="hover:text-[#2c241f]">
                  Contact
                </a>
              </li>
            </ul>
          </div>
        </div>

        <div className="mt-10 flex flex-wrap items-center justify-between gap-3 border-t border-[#ded3c2] pt-6 text-xs text-[#756b60]">
          <p>© 2026 SkillGate. All rights reserved.</p>
          <p>Warm Editorial Campus Placement Studio</p>
        </div>
      </div>
    </footer>
  );
}
