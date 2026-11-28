"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition, type FormEvent } from "react";
import {
  ArrowRight,
  ChevronDown,
  ExternalLink,
  Globe,
  KeyRound,
  Loader2,
  LogOut,
  Mail,
  UserCheck,
  UserPlus,
} from "lucide-react";
import { GitHubIcon, LinkedInIcon } from "@/components/icons/BrandIcons";
import {
  clearPendingRegistrationAction,
  prepareRegistrationAction,
  signInWithEmailAction,
  signOutAction,
} from "@/app/actions/auth";
import { useSqlInspector } from "@/components/inspector/SqlInspectorProvider";
import { createTraceEvent } from "@/lib/inspector/trace";
import { createClient as createBrowserSupabase } from "@/lib/supabase/client";
import {
  DEMO_PERSONAS,
  type ExtendedProfileData,
  type PendingRegistrationData,
  type SkillGateSession,
} from "@/types/auth";

const DEPARTMENTS = ["ICT", "CE", "IT", "CS", "EC"] as const;

function GoogleLogoIcon() {
  return (
    <svg viewBox="0 0 24 24" className="h-4 w-4 shrink-0" aria-hidden="true">
      <path
        fill="#4285F4"
        d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z"
      />
      <path
        fill="#34A853"
        d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24Z"
      />
      <path
        fill="#FBBC05"
        d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14Z"
      />
      <path
        fill="#EA4335"
        d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96Z"
      />
    </svg>
  );
}

export function GoogleSignInCard({
  initialAuthError = null,
  activeSession = null,
  extendedProfile = null,
  initialRegistration = null,
}: {
  initialAuthError?: string | null;
  activeSession?: SkillGateSession | null;
  extendedProfile?: ExtendedProfileData | null;
  initialRegistration?: PendingRegistrationData | null;
}) {
  const router = useRouter();
  const { logEvents } = useSqlInspector();

  const [authTab, setAuthTab] = useState<"register" | "signin">(
    initialAuthError ? "signin" : "register"
  );
  const [stagedRegistration, setStagedRegistration] =
    useState<PendingRegistrationData | null>(initialRegistration);

  // Registration form fields (before Google sign-in)
  const [fullName, setFullName] = useState(
    initialRegistration?.fullName ?? ""
  );
  const [regEmail, setRegEmail] = useState(initialRegistration?.email ?? "");
  const [enrollmentNo, setEnrollmentNo] = useState(
    initialRegistration?.enrollmentNo ?? ""
  );
  const [department, setDepartment] = useState(
    initialRegistration?.department ?? "ICT"
  );
  const [semester, setSemester] = useState(
    String(initialRegistration?.semester ?? 6)
  );
  const [cgpa, setCgpa] = useState(String(initialRegistration?.cgpa ?? "8.25"));
  const [activeBacklogs, setActiveBacklogs] = useState(
    String(initialRegistration?.activeBacklogs ?? 0)
  );
  const [phone, setPhone] = useState(initialRegistration?.phone ?? "");
  const [headline, setHeadline] = useState(initialRegistration?.headline ?? "");
  const [githubUrl, setGithubUrl] = useState(
    initialRegistration?.githubUrl ?? ""
  );
  const [linkedinUrl, setLinkedinUrl] = useState(
    initialRegistration?.linkedinUrl ?? ""
  );
  const [portfolioUrl, setPortfolioUrl] = useState(
    initialRegistration?.portfolioUrl ?? ""
  );

  // Email fallback fields
  const [isGooglePending, setIsGooglePending] = useState(false);
  const [showEmailFallback, setShowEmailFallback] = useState(false);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [statusMessage, setStatusMessage] = useState<{
    type: "error" | "success";
    text: string;
  } | null>(
    initialAuthError ? { type: "error", text: initialAuthError } : null
  );
  const [isActionPending, startTransition] = useTransition();

  const launchGoogleOAuth = async (opts?: {
    nextPath?: string;
    loginHint?: string;
  }) => {
    setIsGooglePending(true);
    try {
      const supabase = createBrowserSupabase();
      const nextParam = encodeURIComponent(opts?.nextPath ?? "/profile");
      const redirectTo = `${window.location.origin}/auth/callback?next=${nextParam}`;

      logEvents([
        createTraceEvent(
          "AUTH",
          "supabase.auth.oauth",
          "SIGN_IN_GOOGLE",
          "Initiating Google OAuth PKCE sign-in flow",
          `redirectTo=${redirectTo}`
        ),
      ]);

      const { data, error } = await supabase.auth.signInWithOAuth({
        provider: "google",
        options: {
          redirectTo,
          queryParams: {
            prompt: "select_account",
            ...(opts?.loginHint ? { login_hint: opts.loginHint } : {}),
          },
        },
      });

      if (error) {
        const providerHint = error.message.toLowerCase().includes("provider")
          ? " Enable Google under Supabase Dashboard → Authentication → Providers → Google."
          : "";
        setStatusMessage({
          type: "error",
          text: `${error.message}${providerHint}`,
        });
        setIsGooglePending(false);
        return;
      }

      if (data?.url) {
        window.location.assign(data.url);
      }
    } catch (err) {
      setStatusMessage({
        type: "error",
        text:
          err instanceof Error
            ? err.message
            : "Failed to start Google sign-in.",
      });
      setIsGooglePending(false);
    }
  };

  const handleRegisterAndGoogle = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setStatusMessage(null);

    startTransition(async () => {
      const res = await prepareRegistrationAction({
        fullName,
        email: regEmail || undefined,
        enrollmentNo,
        department,
        semester: Number(semester),
        cgpa: Number(cgpa),
        activeBacklogs: Number(activeBacklogs),
        phone: phone || undefined,
        headline: headline || undefined,
        githubUrl: githubUrl || undefined,
        linkedinUrl: linkedinUrl || undefined,
        portfolioUrl: portfolioUrl || undefined,
      });

      logEvents(res.dbTrace);

      if (!res.ok || !res.registration) {
        setStatusMessage({
          type: "error",
          text: res.error ?? "Please verify all registration fields.",
        });
        return;
      }

      setStagedRegistration(res.registration);
      setStatusMessage({
        type: "success",
        text: `Registration prepared for ${res.registration.fullName}. Redirecting to Google...`,
      });

      await launchGoogleOAuth({
        nextPath: "/profile?registered=1",
        loginHint: res.registration.email,
      });
    });
  };

  const handleResetRegistration = () => {
    startTransition(async () => {
      await clearPendingRegistrationAction();
      setStagedRegistration(null);
      setStatusMessage(null);
    });
  };

  const handleEmailSubmit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setStatusMessage(null);

    startTransition(async () => {
      const result = await signInWithEmailAction(email, password);
      logEvents(result.dbTrace);

      if (!result.ok || !result.session) {
        setStatusMessage({
          type: "error",
          text: result.error ?? "Authentication failed.",
        });
        return;
      }

      setStatusMessage({
        type: "success",
        text: `Signed in as ${result.session.displayName} (${result.session.role}).`,
      });
      router.refresh();
    });
  };

  const handleSignOut = () => {
    startTransition(async () => {
      const result = await signOutAction();
      logEvents(result.dbTrace);
      setStatusMessage(null);
      router.refresh();
    });
  };

  const fillSeededAccount = (role: "student" | "recruiter" | "admin") => {
    const persona = DEMO_PERSONAS[role];
    setEmail(persona.email);
    setPassword(persona.samplePasswordHint);
    setStatusMessage(null);
  };

  // Signed-in state: show fetched Google/profile details & links instead of "Continue with Google"
  if (activeSession) {
    const displayInitial =
      activeSession.displayName.trim().charAt(0).toUpperCase() || "S";
    const portalHref = DEMO_PERSONAS[activeSession.role].portalHref;
    const savedGithub = extendedProfile?.githubUrl;
    const savedLinkedin = extendedProfile?.linkedinUrl;
    const savedPortfolio = extendedProfile?.portfolioUrl;

    return (
      <section className="rounded-2xl border border-[#ded3c2] bg-[#fbf8f2] p-6 shadow-2xs">
        <div className="flex items-start justify-between gap-3">
          <div className="flex min-w-0 items-center gap-3.5">
            {activeSession.avatarUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={activeSession.avatarUrl}
                alt={activeSession.displayName}
                referrerPolicy="no-referrer"
                className="h-12 w-12 shrink-0 rounded-full border border-[#ded3c2] object-cover"
              />
            ) : (
              <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full border border-[#c1d0db] bg-[#dce5eb] font-serif text-lg font-semibold text-[#455b6c]">
                {displayInitial}
              </span>
            )}

            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="inline-flex items-center gap-1 rounded-full border border-[#c2c8a3] bg-[#d9ddc2]/70 px-2 py-0.5 text-[11px] font-medium text-[#535931]">
                  <UserCheck className="h-3 w-3" />
                  {activeSession.authMode === "supabase"
                    ? "Google Account"
                    : activeSession.authMode === "email"
                      ? "Campus Email"
                      : "Demo Session"}
                </span>
                <span className="rounded-full border border-[#ded3c2] bg-[#eee6d7] px-2 py-0.5 text-[11px] font-medium capitalize text-[#2c241f]">
                  {activeSession.role}
                </span>
              </div>

              <h2 className="mt-1.5 truncate font-serif text-xl font-medium text-[#2c241f]">
                {activeSession.displayName}
              </h2>
              <p className="truncate text-xs text-[#756b60]">
                {activeSession.email}
              </p>
            </div>
          </div>
        </div>

        <p className="mt-3 rounded-xl border border-[#ded3c2]/80 bg-[#f7f1e8]/70 px-3 py-2 text-xs text-[#756b60]">
          {activeSession.subtitle}
        </p>

        <div className="mt-3 flex flex-wrap items-center gap-2">
          {savedGithub && (
            <a
              href={savedGithub}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#ded3c2] bg-[#f7f1e8] px-2.5 py-1 text-xs font-medium text-[#2c241f] transition hover:border-[#b9572d]"
            >
              <GitHubIcon className="h-3.5 w-3.5" />
              <span>GitHub</span>
              <ExternalLink className="h-3 w-3 text-[#756b60]" />
            </a>
          )}
          {savedLinkedin && (
            <a
              href={savedLinkedin}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#c1d0db] bg-[#dce5eb]/60 px-2.5 py-1 text-xs font-medium text-[#455b6c] transition hover:bg-[#dce5eb]"
            >
              <LinkedInIcon className="h-3.5 w-3.5" />
              <span>LinkedIn</span>
              <ExternalLink className="h-3 w-3" />
            </a>
          )}
          {savedPortfolio && (
            <a
              href={savedPortfolio}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#ded3c2] bg-[#f7f1e8] px-2.5 py-1 text-xs font-medium text-[#2c241f] transition hover:border-[#737843]"
            >
              <Globe className="h-3.5 w-3.5 text-[#737843]" />
              <span>Portfolio</span>
            </a>
          )}
          {!savedGithub && !savedLinkedin && (
            <Link
              href="/profile#links"
              className="text-xs font-medium text-[#b9572d] underline underline-offset-4 hover:text-[#93401f]"
            >
              + Add GitHub &amp; LinkedIn links to profile
            </Link>
          )}
        </div>

        <div className="mt-5 flex flex-wrap items-center gap-2.5 border-t border-[#ded3c2] pt-4">
          <Link
            href="/profile"
            className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-[#b9572d] px-3.5 py-2 text-xs font-semibold text-[#fbf8f2] transition hover:bg-[#93401f]"
          >
            <span>My Profile &amp; Links</span>
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>

          <Link
            href={portalHref}
            className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-[#ded3c2] bg-[#eee6d7] px-3.5 py-2 text-xs font-semibold text-[#2c241f] transition hover:bg-[#e9dcc8]"
          >
            <span>Open Portal</span>
          </Link>

          <button
            type="button"
            disabled={isActionPending}
            onClick={handleSignOut}
            className="inline-flex cursor-pointer items-center justify-center gap-1.5 rounded-xl border border-[#dfc0b2] bg-[#fbf8f2] px-3 py-2 text-xs font-medium text-[#93401f] transition hover:bg-[#f6e4dc] disabled:opacity-50"
          >
            {isActionPending ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <LogOut className="h-3.5 w-3.5" />
            )}
            <span>Sign Out</span>
          </button>
        </div>
      </section>
    );
  }

  return (
    <section className="rounded-2xl border border-[#ded3c2] bg-[#fbf8f2] p-6 shadow-2xs">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <div>
          <span className="inline-flex items-center rounded-full border border-[#c1d0db] bg-[#dce5eb] px-2.5 py-0.5 text-xs font-medium text-[#455b6c]">
            Student Onboarding &amp; Google Auth
          </span>
          <h2 className="mt-2 font-serif text-xl font-medium text-[#2c241f]">
            {authTab === "register"
              ? "Register & Link Google"
              : "Sign in with Google"}
          </h2>
        </div>

        <div
          role="tablist"
          aria-label="Authentication Mode"
          className="flex rounded-xl border border-[#ded3c2] bg-[#f7f1e8] p-1"
        >
          <button
            type="button"
            role="tab"
            aria-selected={authTab === "register"}
            onClick={() => setAuthTab("register")}
            className={`cursor-pointer rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
              authTab === "register"
                ? "bg-[#b9572d] text-[#fbf8f2]"
                : "text-[#756b60] hover:text-[#2c241f]"
            }`}
          >
            Register
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={authTab === "signin"}
            onClick={() => setAuthTab("signin")}
            className={`cursor-pointer rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
              authTab === "signin"
                ? "bg-[#b9572d] text-[#fbf8f2]"
                : "text-[#756b60] hover:text-[#2c241f]"
            }`}
          >
            Sign In
          </button>
        </div>
      </div>

      {statusMessage && (
        <p
          className={`mb-4 rounded-xl border px-3 py-2 text-xs ${
            statusMessage.type === "error"
              ? "border-[#dfc0b2] bg-[#f6e4dc] text-[#93401f]"
              : "border-[#c2c8a3] bg-[#d9ddc2]/70 text-[#535931]"
          }`}
        >
          {statusMessage.text}
        </p>
      )}

      {authTab === "register" ? (
        <div className="space-y-4">
          <p className="text-xs text-[#756b60]">
            Complete your student profile and social links first, then sign in
            with Google to save everything directly to your SkillGate profile.
          </p>

          {stagedRegistration && (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#c2c8a3] bg-[#d9ddc2]/50 px-3 py-2 text-xs text-[#535931]">
              <span>
                Staged for <strong>{stagedRegistration.fullName}</strong> (
                {stagedRegistration.enrollmentNo})
              </span>
              <button
                type="button"
                onClick={handleResetRegistration}
                className="cursor-pointer font-semibold underline underline-offset-2"
              >
                Clear
              </button>
            </div>
          )}

          <form onSubmit={handleRegisterAndGoogle} className="space-y-3">
            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              <div className="sm:col-span-2">
                <label
                  htmlFor="reg-fullname"
                  className="mb-1 block text-[11px] font-medium text-[#756b60]"
                >
                  Full Name *
                </label>
                <input
                  id="reg-fullname"
                  type="text"
                  required
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="Rishit Banker"
                  className="w-full rounded-xl border border-[#ded3c2] bg-[#f7f1e8]/70 px-3 py-2 text-xs text-[#2c241f] outline-none focus:border-[#b9572d]"
                />
              </div>

              <div>
                <label
                  htmlFor="reg-email"
                  className="mb-1 block text-[11px] font-medium text-[#756b60]"
                >
                  Google / Campus Email
                </label>
                <input
                  id="reg-email"
                  type="email"
                  value={regEmail}
                  onChange={(e) => setRegEmail(e.target.value)}
                  placeholder="name@gmail.com"
                  className="w-full rounded-xl border border-[#ded3c2] bg-[#f7f1e8]/70 px-3 py-2 text-xs text-[#2c241f] outline-none focus:border-[#b9572d]"
                />
              </div>

              <div>
                <label
                  htmlFor="reg-enrollment"
                  className="mb-1 block text-[11px] font-medium text-[#756b60]"
                >
                  Enrollment No *
                </label>
                <input
                  id="reg-enrollment"
                  type="text"
                  required
                  value={enrollmentNo}
                  onChange={(e) => setEnrollmentNo(e.target.value)}
                  placeholder="240170132015"
                  className="w-full rounded-xl border border-[#ded3c2] bg-[#f7f1e8]/70 px-3 py-2 text-xs text-[#2c241f] outline-none focus:border-[#b9572d]"
                />
              </div>

              <div>
                <label
                  htmlFor="reg-department"
                  className="mb-1 block text-[11px] font-medium text-[#756b60]"
                >
                  Department *
                </label>
                <select
                  id="reg-department"
                  value={department}
                  onChange={(e) => setDepartment(e.target.value)}
                  className="w-full rounded-xl border border-[#ded3c2] bg-[#f7f1e8]/70 px-3 py-2 text-xs text-[#2c241f] outline-none focus:border-[#b9572d]"
                >
                  {DEPARTMENTS.map((dept) => (
                    <option key={dept} value={dept}>
                      {dept}
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-3 gap-2">
                <div>
                  <label
                    htmlFor="reg-semester"
                    className="mb-1 block text-[11px] font-medium text-[#756b60]"
                  >
                    Sem *
                  </label>
                  <input
                    id="reg-semester"
                    type="number"
                    min={1}
                    max={8}
                    required
                    value={semester}
                    onChange={(e) => setSemester(e.target.value)}
                    className="w-full rounded-xl border border-[#ded3c2] bg-[#f7f1e8]/70 px-2.5 py-2 text-xs text-[#2c241f] outline-none focus:border-[#b9572d]"
                  />
                </div>
                <div>
                  <label
                    htmlFor="reg-cgpa"
                    className="mb-1 block text-[11px] font-medium text-[#756b60]"
                  >
                    CGPA *
                  </label>
                  <input
                    id="reg-cgpa"
                    type="number"
                    step="0.01"
                    min={0}
                    max={10}
                    required
                    value={cgpa}
                    onChange={(e) => setCgpa(e.target.value)}
                    className="w-full rounded-xl border border-[#ded3c2] bg-[#f7f1e8]/70 px-2.5 py-2 text-xs text-[#2c241f] outline-none focus:border-[#b9572d]"
                  />
                </div>
                <div>
                  <label
                    htmlFor="reg-backlogs"
                    className="mb-1 block text-[11px] font-medium text-[#756b60]"
                  >
                    Backlogs
                  </label>
                  <input
                    id="reg-backlogs"
                    type="number"
                    min={0}
                    max={20}
                    value={activeBacklogs}
                    onChange={(e) => setActiveBacklogs(e.target.value)}
                    className="w-full rounded-xl border border-[#ded3c2] bg-[#f7f1e8]/70 px-2.5 py-2 text-xs text-[#2c241f] outline-none focus:border-[#b9572d]"
                  />
                </div>
              </div>

              <div>
                <label
                  htmlFor="reg-phone"
                  className="mb-1 block text-[11px] font-medium text-[#756b60]"
                >
                  Phone
                </label>
                <input
                  id="reg-phone"
                  type="tel"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="+91 98765 43210"
                  className="w-full rounded-xl border border-[#ded3c2] bg-[#f7f1e8]/70 px-3 py-2 text-xs text-[#2c241f] outline-none focus:border-[#b9572d]"
                />
              </div>

              <div>
                <label
                  htmlFor="reg-headline"
                  className="mb-1 block text-[11px] font-medium text-[#756b60]"
                >
                  Headline / Track
                </label>
                <input
                  id="reg-headline"
                  type="text"
                  value={headline}
                  onChange={(e) => setHeadline(e.target.value)}
                  placeholder="Full-Stack & ML Intern"
                  className="w-full rounded-xl border border-[#ded3c2] bg-[#f7f1e8]/70 px-3 py-2 text-xs text-[#2c241f] outline-none focus:border-[#b9572d]"
                />
              </div>
            </div>

            {/* Links Section */}
            <div className="space-y-2 rounded-xl border border-[#ded3c2] bg-[#f7f1e8]/60 p-3">
              <p className="text-[11px] font-semibold tracking-wide text-[#756b60] uppercase">
                Profile Links
              </p>

              <div className="relative">
                <GitHubIcon className="pointer-events-none absolute top-2.5 left-3 h-3.5 w-3.5 text-[#756b60]" />
                <input
                  id="reg-github"
                  type="url"
                  value={githubUrl}
                  onChange={(e) => setGithubUrl(e.target.value)}
                  placeholder="https://github.com/username"
                  aria-label="GitHub profile link"
                  className="w-full rounded-lg border border-[#ded3c2] bg-[#fbf8f2] py-1.5 pr-3 pl-8 text-xs text-[#2c241f] outline-none focus:border-[#b9572d]"
                />
              </div>

              <div className="relative">
                <LinkedInIcon className="pointer-events-none absolute top-2.5 left-3 h-3.5 w-3.5 text-[#455b6c]" />
                <input
                  id="reg-linkedin"
                  type="url"
                  value={linkedinUrl}
                  onChange={(e) => setLinkedinUrl(e.target.value)}
                  placeholder="https://linkedin.com/in/username"
                  aria-label="LinkedIn profile link"
                  className="w-full rounded-lg border border-[#ded3c2] bg-[#fbf8f2] py-1.5 pr-3 pl-8 text-xs text-[#2c241f] outline-none focus:border-[#b9572d]"
                />
              </div>

              <div className="relative">
                <Globe className="pointer-events-none absolute top-2.5 left-3 h-3.5 w-3.5 text-[#737843]" />
                <input
                  id="reg-portfolio"
                  type="url"
                  value={portfolioUrl}
                  onChange={(e) => setPortfolioUrl(e.target.value)}
                  placeholder="Portfolio link (optional)"
                  aria-label="Portfolio website link"
                  className="w-full rounded-lg border border-[#ded3c2] bg-[#fbf8f2] py-1.5 pr-3 pl-8 text-xs text-[#2c241f] outline-none focus:border-[#b9572d]"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={isActionPending || isGooglePending}
              className="inline-flex w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-[#b9572d] px-4 py-2.5 text-xs font-semibold text-[#fbf8f2] shadow-2xs transition hover:bg-[#93401f] disabled:opacity-50"
            >
              {isActionPending || isGooglePending ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <UserPlus className="h-4 w-4" />
              )}
              <span>
                {isGooglePending
                  ? "Redirecting to Google..."
                  : "Register & Continue with Google"}
              </span>
            </button>
          </form>

          <p className="text-center text-[11px] text-[#756b60]">
            Already registered?{" "}
            <button
              type="button"
              onClick={() => setAuthTab("signin")}
              className="cursor-pointer font-semibold text-[#b9572d] underline underline-offset-2"
            >
              Sign in directly with Google
            </button>
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          <p className="text-sm text-[#756b60]">
            Sign in with your Google account via Supabase Auth to load your
            SkillGate profile, links, and applications.
          </p>

          <button
            type="button"
            disabled={isGooglePending}
            onClick={() => void launchGoogleOAuth({ nextPath: "/profile" })}
            className="inline-flex w-full cursor-pointer items-center justify-center gap-2.5 rounded-xl border border-[#ded3c2] bg-[#f7f1e8] px-4 py-3 text-sm font-semibold text-[#2c241f] shadow-2xs transition hover:border-[#b9572d] hover:bg-[#eee6d7] disabled:opacity-50"
          >
            {isGooglePending ? (
              <Loader2 className="h-4 w-4 animate-spin text-[#b9572d]" />
            ) : (
              <GoogleLogoIcon />
            )}
            <span>
              {isGooglePending
                ? "Redirecting to Google..."
                : "Continue with Google"}
            </span>
          </button>

          <div className="border-t border-[#ded3c2] pt-3.5">
            <button
              type="button"
              onClick={() => setShowEmailFallback((prev) => !prev)}
              className="inline-flex cursor-pointer items-center gap-1.5 text-xs font-medium text-[#756b60] transition hover:text-[#2c241f]"
            >
              <ChevronDown
                className={`h-3.5 w-3.5 transition-transform ${
                  showEmailFallback ? "rotate-180" : ""
                }`}
              />
              <span>Or sign in with seeded campus email</span>
            </button>

            {showEmailFallback && (
              <div className="mt-3 space-y-3">
                <form onSubmit={handleEmailSubmit} className="space-y-3">
                  <div className="relative">
                    <Mail className="pointer-events-none absolute top-2.5 left-3 h-4 w-4 text-[#756b60]" />
                    <input
                      type="email"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="aarav.patel@vgec.edu"
                      className="w-full rounded-xl border border-[#ded3c2] bg-[#f7f1e8]/60 py-2 pr-3 pl-9 text-sm text-[#2c241f] outline-none transition focus:border-[#b9572d]"
                    />
                  </div>

                  <div className="relative">
                    <KeyRound className="pointer-events-none absolute top-2.5 left-3 h-4 w-4 text-[#756b60]" />
                    <input
                      type="password"
                      required
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="Enter password"
                      className="w-full rounded-xl border border-[#ded3c2] bg-[#f7f1e8]/60 py-2 pr-3 pl-9 text-sm text-[#2c241f] outline-none transition focus:border-[#b9572d]"
                    />
                  </div>

                  <button
                    type="submit"
                    disabled={isActionPending}
                    className="inline-flex w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-[#b9572d] px-4 py-2 text-xs font-semibold text-[#fbf8f2] transition hover:bg-[#93401f] disabled:opacity-50"
                  >
                    {isActionPending && (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    )}
                    <span>Sign In with Email</span>
                  </button>
                </form>

                <div className="flex flex-wrap gap-1.5">
                  {(["student", "recruiter", "admin"] as const).map((role) => (
                    <button
                      key={role}
                      type="button"
                      onClick={() => fillSeededAccount(role)}
                      className="cursor-pointer rounded-lg border border-[#ded3c2] bg-[#eee6d7]/70 px-2.5 py-1 text-[11px] font-medium capitalize text-[#2c241f] transition hover:bg-[#e9dcc8]"
                    >
                      {role}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </section>
  );
}
