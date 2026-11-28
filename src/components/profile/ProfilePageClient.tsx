"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition, type FormEvent } from "react";
import {
  ArrowRight,
  BadgeCheck,
  Building2,
  ExternalLink,
  Globe,
  GraduationCap,
  Loader2,
  Mail,
  Phone,
  Save,
  ShieldCheck,
  User,
} from "lucide-react";
import { saveProfileAction } from "@/app/actions/profile";
import { GitHubIcon, LinkedInIcon } from "@/components/icons/BrandIcons";
import { SqlInspectorHydrator } from "@/components/inspector/SqlInspectorHydrator";
import { useSqlInspector } from "@/components/inspector/SqlInspectorProvider";
import type { ProfilePageData } from "@/lib/profile/data";
import { DEMO_PERSONAS } from "@/types/auth";

const DEPARTMENTS = ["ICT", "CE", "IT", "CS", "EC"] as const;

export function ProfilePageClient({
  data,
  justRegistered = false,
}: {
  data: ProfilePageData;
  justRegistered?: boolean;
}) {
  const router = useRouter();
  const { logEvents } = useSqlInspector();
  const session = data.session!;
  const student = data.student;
  const company = data.company;
  const ext = data.extendedProfile;

  const [fullName, setFullName] = useState(
    student?.full_name ?? ext?.fullName ?? session.displayName
  );
  const [enrollmentNo, setEnrollmentNo] = useState(
    student?.enrollment_no ?? ""
  );
  const [department, setDepartment] = useState(student?.department ?? "ICT");
  const [semester, setSemester] = useState(String(student?.semester ?? 6));
  const [cgpa, setCgpa] = useState(String(student?.cgpa ?? "8.00"));
  const [activeBacklogs, setActiveBacklogs] = useState(
    String(student?.active_backlogs ?? 0)
  );

  const [companyName, setCompanyName] = useState(company?.company_name ?? "");
  const [industry, setIndustry] = useState(company?.industry ?? "");
  const [location, setLocation] = useState(company?.location ?? "");
  const [website, setWebsite] = useState(company?.website ?? "");

  const [designation, setDesignation] = useState(
    ext?.designation ??
      (session.role === "admin"
        ? "Training & Placement Officer"
        : session.role === "recruiter"
          ? "Campus Talent Lead"
          : "")
  );
  const [officeOrDepartment, setOfficeOrDepartment] = useState(
    ext?.officeOrDepartment ??
      (session.role === "admin" ? "Training & Placement Cell" : "")
  );

  const [phone, setPhone] = useState(ext?.phone ?? "");
  const [headline, setHeadline] = useState(ext?.headline ?? "");
  const [bio, setBio] = useState(ext?.bio ?? "");
  const [githubUrl, setGithubUrl] = useState(ext?.githubUrl ?? "");
  const [linkedinUrl, setLinkedinUrl] = useState(ext?.linkedinUrl ?? "");
  const [portfolioUrl, setPortfolioUrl] = useState(ext?.portfolioUrl ?? "");

  const [saveMessage, setSaveMessage] = useState<{
    type: "ok" | "err";
    text: string;
  } | null>(
    justRegistered
      ? {
          type: "ok",
          text: "Google account connected and your student registration has been stored in your profile.",
        }
      : null
  );

  const [isSaving, startSaving] = useTransition();

  const handleSubmit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setSaveMessage(null);

    startSaving(async () => {
      const res = await saveProfileAction({
        fullName,
        enrollmentNo: session.role === "student" ? enrollmentNo : undefined,
        department: session.role === "student" ? department : undefined,
        semester: session.role === "student" ? Number(semester) : undefined,
        cgpa: session.role === "student" ? Number(cgpa) : undefined,
        activeBacklogs:
          session.role === "student" ? Number(activeBacklogs) : undefined,
        companyName: session.role === "recruiter" ? companyName : undefined,
        industry: session.role === "recruiter" ? industry : undefined,
        location: session.role === "recruiter" ? location : undefined,
        website: session.role === "recruiter" ? website : undefined,
        designation,
        officeOrDepartment,
        phone,
        headline,
        bio,
        githubUrl,
        linkedinUrl,
        portfolioUrl,
      });

      logEvents(res.dbTrace);

      if (!res.ok) {
        setSaveMessage({
          type: "err",
          text: res.error ?? "Failed to update profile.",
        });
        return;
      }

      setSaveMessage({
        type: "ok",
        text: "Profile & social links saved across SkillGate.",
      });
      router.refresh();
    });
  };

  const initial = fullName.trim().charAt(0).toUpperCase() || "S";
  const portalHref = DEMO_PERSONAS[session.role].portalHref;

  return (
    <main className="mx-auto w-full max-w-6xl flex-1 space-y-6 px-4 py-8 sm:px-8">
      <SqlInspectorHydrator
        events={data.initialTrace}
        traceKey={`profile-${session.userId}-${session.role}-${ext?.updatedAt ?? "init"}`}
      />

      {/* Profile Hero Card */}
      <header className="rounded-2xl border border-[#ded3c2] bg-[#fbf8f2] p-6 shadow-2xs">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="flex items-center gap-4">
            {session.avatarUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={session.avatarUrl}
                alt={fullName}
                referrerPolicy="no-referrer"
                className="h-16 w-16 rounded-full border border-[#ded3c2] object-cover"
              />
            ) : (
              <span className="flex h-16 w-16 items-center justify-center rounded-full border border-[#c1d0db] bg-[#dce5eb] font-serif text-2xl font-semibold text-[#455b6c]">
                {initial}
              </span>
            )}

            <div>
              <div className="flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center gap-1 rounded-full border border-[#c1d0db] bg-[#dce5eb] px-2.5 py-0.5 text-[11px] font-medium capitalize text-[#455b6c]">
                  {session.role === "admin" ? (
                    <ShieldCheck className="h-3 w-3" />
                  ) : session.role === "recruiter" ? (
                    <Building2 className="h-3 w-3" />
                  ) : (
                    <GraduationCap className="h-3 w-3" />
                  )}
                  {session.role} Profile
                </span>

                <span className="inline-flex items-center gap-1 rounded-full border border-[#c2c8a3] bg-[#d9ddc2]/70 px-2.5 py-0.5 text-[11px] font-medium text-[#535931]">
                  <BadgeCheck className="h-3 w-3" />
                  {session.authMode === "supabase"
                    ? "Google Auth Synced"
                    : session.authMode === "email"
                      ? "Campus Email"
                      : "Demo Role Session"}
                </span>
              </div>

              <h1 className="mt-1.5 font-serif text-3xl font-medium tracking-tight text-[#2c241f]">
                {fullName || session.displayName}
              </h1>
              <p className="mt-0.5 flex flex-wrap items-center gap-3 text-xs text-[#756b60]">
                <span className="inline-flex items-center gap-1">
                  <Mail className="h-3.5 w-3.5" />
                  {session.email}
                </span>
                {student?.enrollment_no && (
                  <span className="font-mono text-[#2c241f]">
                    ID: {student.enrollment_no}
                  </span>
                )}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {githubUrl.trim() && (
              <a
                href={
                  githubUrl.startsWith("http")
                    ? githubUrl
                    : `https://${githubUrl}`
                }
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1.5 rounded-xl border border-[#ded3c2] bg-[#f7f1e8] px-3 py-2 text-xs font-medium text-[#2c241f] transition hover:border-[#b9572d]"
              >
                <GitHubIcon className="h-3.5 w-3.5" />
                <span>GitHub</span>
                <ExternalLink className="h-3 w-3 text-[#756b60]" />
              </a>
            )}
            {linkedinUrl.trim() && (
              <a
                href={
                  linkedinUrl.startsWith("http")
                    ? linkedinUrl
                    : `https://${linkedinUrl}`
                }
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1.5 rounded-xl border border-[#c1d0db] bg-[#dce5eb]/70 px-3 py-2 text-xs font-medium text-[#455b6c] transition hover:bg-[#dce5eb]"
              >
                <LinkedInIcon className="h-3.5 w-3.5" />
                <span>LinkedIn</span>
                <ExternalLink className="h-3 w-3" />
              </a>
            )}
            <Link
              href={portalHref}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#737843] px-4 py-2 text-xs font-semibold text-[#fbf8f2] transition hover:bg-[#5e6335]"
            >
              <span>Open {session.role} Portal</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
        </div>

        {/* Role Quick Metrics */}
        <div className="mt-5 grid gap-3 border-t border-[#ded3c2]/80 pt-4 sm:grid-cols-4">
          {session.role === "student" ? (
            <>
              <div className="rounded-xl border border-[#ded3c2]/80 bg-[#f7f1e8]/70 px-3.5 py-2.5">
                <p className="text-[11px] text-[#756b60]">Department &amp; Sem</p>
                <p className="mt-0.5 text-sm font-semibold text-[#2c241f]">
                  {department} • Sem {semester}
                </p>
              </div>
              <div className="rounded-xl border border-[#ded3c2]/80 bg-[#f7f1e8]/70 px-3.5 py-2.5">
                <p className="text-[11px] text-[#756b60]">CGPA &amp; Status</p>
                <p className="mt-0.5 text-sm font-semibold text-[#2c241f]">
                  {cgpa}{" "}
                  <span className="text-xs font-normal text-[#756b60]">
                    ({student?.is_cgpa_verified ? "Verified" : "Pending Admin"})
                  </span>
                </p>
              </div>
              <div className="rounded-xl border border-[#ded3c2]/80 bg-[#f7f1e8]/70 px-3.5 py-2.5">
                <p className="text-[11px] text-[#756b60]">Skills &amp; Certs</p>
                <p className="mt-0.5 text-sm font-semibold text-[#2c241f]">
                  {data.stats.skillsCount} skills •{" "}
                  {data.stats.certificationsCount} certs
                </p>
              </div>
              <div className="rounded-xl border border-[#ded3c2]/80 bg-[#f7f1e8]/70 px-3.5 py-2.5">
                <p className="text-[11px] text-[#756b60]">Applications</p>
                <p className="mt-0.5 text-sm font-semibold text-[#2c241f]">
                  {data.stats.applicationsCount} submitted
                </p>
              </div>
            </>
          ) : session.role === "admin" ? (
            <>
              <div className="rounded-xl border border-[#ded3c2]/80 bg-[#f7f1e8]/70 px-3.5 py-2.5">
                <p className="text-[11px] text-[#756b60]">Office</p>
                <p className="mt-0.5 text-sm font-semibold text-[#2c241f]">
                  {officeOrDepartment || "Training & Placement Cell"}
                </p>
              </div>
              <div className="rounded-xl border border-[#ded3c2]/80 bg-[#f7f1e8]/70 px-3.5 py-2.5">
                <p className="text-[11px] text-[#756b60]">Designation</p>
                <p className="mt-0.5 text-sm font-semibold text-[#2c241f]">
                  {designation || "Placement Admin"}
                </p>
              </div>
              <div className="rounded-xl border border-[#ded3c2]/80 bg-[#f7f1e8]/70 px-3.5 py-2.5">
                <p className="text-[11px] text-[#756b60]">Pending Certs Queue</p>
                <p className="mt-0.5 text-sm font-semibold text-[#2c241f]">
                  {data.stats.pendingCertificatesCount}
                </p>
              </div>
              <div className="rounded-xl border border-[#ded3c2]/80 bg-[#f7f1e8]/70 px-3.5 py-2.5">
                <p className="text-[11px] text-[#756b60]">Open Campus Roles</p>
                <p className="mt-0.5 text-sm font-semibold text-[#2c241f]">
                  {data.stats.openInternshipsCount}
                </p>
              </div>
            </>
          ) : (
            <>
              <div className="rounded-xl border border-[#ded3c2]/80 bg-[#f7f1e8]/70 px-3.5 py-2.5">
                <p className="text-[11px] text-[#756b60]">Organization</p>
                <p className="mt-0.5 text-sm font-semibold text-[#2c241f]">
                  {companyName || session.displayName}
                </p>
              </div>
              <div className="rounded-xl border border-[#ded3c2]/80 bg-[#f7f1e8]/70 px-3.5 py-2.5">
                <p className="text-[11px] text-[#756b60]">Industry</p>
                <p className="mt-0.5 text-sm font-semibold text-[#2c241f]">
                  {industry || "Technology"}
                </p>
              </div>
              <div className="rounded-xl border border-[#ded3c2]/80 bg-[#f7f1e8]/70 px-3.5 py-2.5">
                <p className="text-[11px] text-[#756b60]">Location</p>
                <p className="mt-0.5 text-sm font-semibold text-[#2c241f]">
                  {location || "Campus Partner"}
                </p>
              </div>
              <div className="rounded-xl border border-[#ded3c2]/80 bg-[#f7f1e8]/70 px-3.5 py-2.5">
                <p className="text-[11px] text-[#756b60]">Open Internships</p>
                <p className="mt-0.5 text-sm font-semibold text-[#2c241f]">
                  {data.stats.openInternshipsCount}
                </p>
              </div>
            </>
          )}
        </div>
      </header>

      {saveMessage && (
        <div
          className={`rounded-2xl border px-4 py-3 text-xs font-medium ${
            saveMessage.type === "err"
              ? "border-[#dfc0b2] bg-[#f6e4dc] text-[#93401f]"
              : "border-[#c2c8a3] bg-[#d9ddc2]/70 text-[#535931]"
          }`}
        >
          {saveMessage.text}
        </div>
      )}

      {/* Editable Profile & Links Form */}
      <form onSubmit={handleSubmit} className="grid gap-6 lg:grid-cols-12">
        {/* Core Information Card */}
        <section className="min-w-0 rounded-2xl border border-[#ded3c2] bg-[#fbf8f2] p-6 shadow-2xs lg:col-span-7">
          <div className="mb-5 flex items-center gap-2.5">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#eee6d7] text-[#b9572d]">
              <User className="h-4 w-4" />
            </span>
            <div>
              <h2 className="font-serif text-xl font-medium text-[#2c241f]">
                Personal &amp;{" "}
                {session.role === "student"
                  ? "Academic"
                  : session.role === "admin"
                    ? "Administration"
                    : "Company"}{" "}
                Information
              </h2>
              <p className="text-xs text-[#756b60]">
                Stored in PostgreSQL &amp; your persistent SkillGate profile.
              </p>
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label
                htmlFor="profile-fullname"
                className="mb-1 block text-xs font-medium text-[#756b60]"
              >
                Full Name *
              </label>
              <input
                id="profile-fullname"
                type="text"
                required
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                className="w-full rounded-xl border border-[#ded3c2] bg-[#f7f1e8]/70 px-3 py-2 text-sm text-[#2c241f] outline-none focus:border-[#b9572d]"
              />
            </div>

            <div>
              <label
                htmlFor="profile-email"
                className="mb-1 block text-xs font-medium text-[#756b60]"
              >
                Account Email
              </label>
              <input
                id="profile-email"
                type="email"
                readOnly
                value={session.email}
                className="w-full cursor-not-allowed rounded-xl border border-[#ded3c2]/80 bg-[#eee6d7]/60 px-3 py-2 text-sm text-[#756b60] outline-none"
              />
            </div>

            {session.role === "student" && (
              <>
                <div>
                  <label
                    htmlFor="profile-enrollment"
                    className="mb-1 block text-xs font-medium text-[#756b60]"
                  >
                    Enrollment No *
                  </label>
                  <input
                    id="profile-enrollment"
                    type="text"
                    required
                    value={enrollmentNo}
                    onChange={(e) => setEnrollmentNo(e.target.value)}
                    className="w-full rounded-xl border border-[#ded3c2] bg-[#f7f1e8]/70 px-3 py-2 font-mono text-sm text-[#2c241f] outline-none focus:border-[#b9572d]"
                  />
                </div>

                <div>
                  <label
                    htmlFor="profile-department"
                    className="mb-1 block text-xs font-medium text-[#756b60]"
                  >
                    Department *
                  </label>
                  <select
                    id="profile-department"
                    value={department}
                    onChange={(e) => setDepartment(e.target.value)}
                    className="w-full rounded-xl border border-[#ded3c2] bg-[#f7f1e8]/70 px-3 py-2 text-sm text-[#2c241f] outline-none focus:border-[#b9572d]"
                  >
                    {DEPARTMENTS.map((dept) => (
                      <option key={dept} value={dept}>
                        {dept}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label
                    htmlFor="profile-semester"
                    className="mb-1 block text-xs font-medium text-[#756b60]"
                  >
                    Semester (1–8) *
                  </label>
                  <input
                    id="profile-semester"
                    type="number"
                    min={1}
                    max={8}
                    required
                    value={semester}
                    onChange={(e) => setSemester(e.target.value)}
                    className="w-full rounded-xl border border-[#ded3c2] bg-[#f7f1e8]/70 px-3 py-2 text-sm text-[#2c241f] outline-none focus:border-[#b9572d]"
                  />
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label
                      htmlFor="profile-cgpa"
                      className="mb-1 block text-xs font-medium text-[#756b60]"
                    >
                      CGPA *
                    </label>
                    <input
                      id="profile-cgpa"
                      type="number"
                      step="0.01"
                      min={0}
                      max={10}
                      required
                      value={cgpa}
                      onChange={(e) => setCgpa(e.target.value)}
                      className="w-full rounded-xl border border-[#ded3c2] bg-[#f7f1e8]/70 px-3 py-2 text-sm text-[#2c241f] outline-none focus:border-[#b9572d]"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="profile-backlogs"
                      className="mb-1 block text-xs font-medium text-[#756b60]"
                    >
                      Backlogs
                    </label>
                    <input
                      id="profile-backlogs"
                      type="number"
                      min={0}
                      max={20}
                      value={activeBacklogs}
                      onChange={(e) => setActiveBacklogs(e.target.value)}
                      className="w-full rounded-xl border border-[#ded3c2] bg-[#f7f1e8]/70 px-3 py-2 text-sm text-[#2c241f] outline-none focus:border-[#b9572d]"
                    />
                  </div>
                </div>
              </>
            )}

            {session.role === "admin" && (
              <>
                <div>
                  <label
                    htmlFor="profile-designation"
                    className="mb-1 block text-xs font-medium text-[#756b60]"
                  >
                    Designation
                  </label>
                  <input
                    id="profile-designation"
                    type="text"
                    value={designation}
                    onChange={(e) => setDesignation(e.target.value)}
                    className="w-full rounded-xl border border-[#ded3c2] bg-[#f7f1e8]/70 px-3 py-2 text-sm text-[#2c241f] outline-none focus:border-[#b9572d]"
                  />
                </div>
                <div>
                  <label
                    htmlFor="profile-office"
                    className="mb-1 block text-xs font-medium text-[#756b60]"
                  >
                    Office / Department
                  </label>
                  <input
                    id="profile-office"
                    type="text"
                    value={officeOrDepartment}
                    onChange={(e) => setOfficeOrDepartment(e.target.value)}
                    className="w-full rounded-xl border border-[#ded3c2] bg-[#f7f1e8]/70 px-3 py-2 text-sm text-[#2c241f] outline-none focus:border-[#b9572d]"
                  />
                </div>
              </>
            )}

            {session.role === "recruiter" && (
              <>
                <div>
                  <label
                    htmlFor="profile-company"
                    className="mb-1 block text-xs font-medium text-[#756b60]"
                  >
                    Company Name
                  </label>
                  <input
                    id="profile-company"
                    type="text"
                    value={companyName}
                    onChange={(e) => setCompanyName(e.target.value)}
                    className="w-full rounded-xl border border-[#ded3c2] bg-[#f7f1e8]/70 px-3 py-2 text-sm text-[#2c241f] outline-none focus:border-[#b9572d]"
                  />
                </div>
                <div>
                  <label
                    htmlFor="profile-industry"
                    className="mb-1 block text-xs font-medium text-[#756b60]"
                  >
                    Industry
                  </label>
                  <input
                    id="profile-industry"
                    type="text"
                    value={industry}
                    onChange={(e) => setIndustry(e.target.value)}
                    className="w-full rounded-xl border border-[#ded3c2] bg-[#f7f1e8]/70 px-3 py-2 text-sm text-[#2c241f] outline-none focus:border-[#b9572d]"
                  />
                </div>
                <div>
                  <label
                    htmlFor="profile-location"
                    className="mb-1 block text-xs font-medium text-[#756b60]"
                  >
                    Location
                  </label>
                  <input
                    id="profile-location"
                    type="text"
                    value={location}
                    onChange={(e) => setLocation(e.target.value)}
                    className="w-full rounded-xl border border-[#ded3c2] bg-[#f7f1e8]/70 px-3 py-2 text-sm text-[#2c241f] outline-none focus:border-[#b9572d]"
                  />
                </div>
                <div>
                  <label
                    htmlFor="profile-website"
                    className="mb-1 block text-xs font-medium text-[#756b60]"
                  >
                    Company Website
                  </label>
                  <input
                    id="profile-website"
                    type="url"
                    value={website}
                    onChange={(e) => setWebsite(e.target.value)}
                    placeholder="https://company.com"
                    className="w-full rounded-xl border border-[#ded3c2] bg-[#f7f1e8]/70 px-3 py-2 text-sm text-[#2c241f] outline-none focus:border-[#b9572d]"
                  />
                </div>
              </>
            )}

            <div>
              <label
                htmlFor="profile-phone"
                className="mb-1 block text-xs font-medium text-[#756b60]"
              >
                Phone Number
              </label>
              <div className="relative">
                <Phone className="pointer-events-none absolute top-2.5 left-3 h-4 w-4 text-[#756b60]" />
                <input
                  id="profile-phone"
                  type="tel"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="+91 98765 43210"
                  className="w-full rounded-xl border border-[#ded3c2] bg-[#f7f1e8]/70 py-2 pr-3 pl-9 text-sm text-[#2c241f] outline-none focus:border-[#b9572d]"
                />
              </div>
            </div>

            <div>
              <label
                htmlFor="profile-headline"
                className="mb-1 block text-xs font-medium text-[#756b60]"
              >
                Headline
              </label>
              <input
                id="profile-headline"
                type="text"
                value={headline}
                onChange={(e) => setHeadline(e.target.value)}
                placeholder={
                  session.role === "student"
                    ? "Backend & Distributed Systems Intern"
                    : "Campus Placement Coordinator"
                }
                className="w-full rounded-xl border border-[#ded3c2] bg-[#f7f1e8]/70 px-3 py-2 text-sm text-[#2c241f] outline-none focus:border-[#b9572d]"
              />
            </div>

            <div className="sm:col-span-2">
              <label
                htmlFor="profile-bio"
                className="mb-1 block text-xs font-medium text-[#756b60]"
              >
                About / Summary
              </label>
              <textarea
                id="profile-bio"
                rows={3}
                value={bio}
                onChange={(e) => setBio(e.target.value)}
                placeholder="Share your academic focus, key projects, or placement oversight notes..."
                className="w-full rounded-xl border border-[#ded3c2] bg-[#f7f1e8]/70 px-3 py-2 text-sm text-[#2c241f] outline-none focus:border-[#b9572d]"
              />
            </div>
          </div>
        </section>

        {/* Dedicated Links Section */}
        <section
          id="links"
          className="flex min-w-0 flex-col justify-between rounded-2xl border border-[#ded3c2] bg-[#fbf8f2] p-6 shadow-2xs lg:col-span-5"
        >
          <div className="space-y-4">
            <div className="flex items-center gap-2.5">
              <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#dce5eb] text-[#455b6c]">
                <Globe className="h-4 w-4" />
              </span>
              <div>
                <h2 className="font-serif text-xl font-medium text-[#2c241f]">
                  Profile Links
                </h2>
                <p className="text-xs text-[#756b60]">
                  Connect your GitHub, LinkedIn, and portfolio URLs.
                </p>
              </div>
            </div>

            <div>
              <label
                htmlFor="profile-github"
                className="mb-1 block text-xs font-medium text-[#756b60]"
              >
                GitHub Link
              </label>
              <div className="relative">
                <GitHubIcon className="pointer-events-none absolute top-2.5 left-3 h-4 w-4 text-[#2c241f]" />
                <input
                  id="profile-github"
                  type="url"
                  value={githubUrl}
                  onChange={(e) => setGithubUrl(e.target.value)}
                  placeholder="https://github.com/username"
                  className="w-full rounded-xl border border-[#ded3c2] bg-[#f7f1e8]/70 py-2 pr-3 pl-9 text-sm text-[#2c241f] outline-none focus:border-[#b9572d]"
                />
              </div>
            </div>

            <div>
              <label
                htmlFor="profile-linkedin"
                className="mb-1 block text-xs font-medium text-[#756b60]"
              >
                LinkedIn Link
              </label>
              <div className="relative">
                <LinkedInIcon className="pointer-events-none absolute top-2.5 left-3 h-4 w-4 text-[#455b6c]" />
                <input
                  id="profile-linkedin"
                  type="url"
                  value={linkedinUrl}
                  onChange={(e) => setLinkedinUrl(e.target.value)}
                  placeholder="https://linkedin.com/in/username"
                  className="w-full rounded-xl border border-[#ded3c2] bg-[#f7f1e8]/70 py-2 pr-3 pl-9 text-sm text-[#2c241f] outline-none focus:border-[#b9572d]"
                />
              </div>
            </div>

            <div>
              <label
                htmlFor="profile-portfolio"
                className="mb-1 block text-xs font-medium text-[#756b60]"
              >
                Portfolio / Personal Website
              </label>
              <div className="relative">
                <Globe className="pointer-events-none absolute top-2.5 left-3 h-4 w-4 text-[#737843]" />
                <input
                  id="profile-portfolio"
                  type="url"
                  value={portfolioUrl}
                  onChange={(e) => setPortfolioUrl(e.target.value)}
                  placeholder="https://yourportfolio.dev"
                  className="w-full rounded-xl border border-[#ded3c2] bg-[#f7f1e8]/70 py-2 pr-3 pl-9 text-sm text-[#2c241f] outline-none focus:border-[#b9572d]"
                />
              </div>
            </div>

            {student?.resume_url && (
              <div className="rounded-xl border border-[#ded3c2] bg-[#f7f1e8]/70 p-3 text-xs">
                <p className="font-medium text-[#2c241f]">Stored Resume PDF</p>
                <a
                  href={student.resume_url}
                  target="_blank"
                  rel="noreferrer"
                  className="mt-1 inline-flex items-center gap-1 font-medium text-[#b9572d] underline underline-offset-2"
                >
                  <span>Open uploaded resume</span>
                  <ExternalLink className="h-3 w-3" />
                </a>
              </div>
            )}
          </div>

          <div className="mt-6 border-t border-[#ded3c2] pt-4">
            <button
              type="submit"
              disabled={isSaving}
              className="inline-flex w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-[#b9572d] px-4 py-2.5 text-xs font-semibold text-[#fbf8f2] transition hover:bg-[#93401f] disabled:opacity-50"
            >
              {isSaving ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Save className="h-4 w-4" />
              )}
              <span>Save Profile &amp; Links</span>
            </button>
          </div>
        </section>
      </form>
    </main>
  );
}
