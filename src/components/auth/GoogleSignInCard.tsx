"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition, type FormEvent } from "react";
import { ChevronDown, KeyRound, Loader2, Mail } from "lucide-react";
import { signInWithEmailAction } from "@/app/actions/auth";
import { useSqlInspector } from "@/components/inspector/SqlInspectorProvider";
import { createTraceEvent } from "@/lib/inspector/trace";
import { createClient as createBrowserSupabase } from "@/lib/supabase/client";
import { DEMO_PERSONAS } from "@/types/auth";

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
}: {
  initialAuthError?: string | null;
}) {
  const router = useRouter();
  const { logEvents } = useSqlInspector();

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
  const [isEmailPending, startEmailTransition] = useTransition();

  const handleGoogleSignIn = async () => {
    setStatusMessage(null);
    setIsGooglePending(true);

    try {
      const supabase = createBrowserSupabase();
      const redirectTo = `${window.location.origin}/auth/callback`;

      logEvents([
        createTraceEvent(
          "AUTH",
          "supabase.auth.oauth",
          "SIGN_IN_GOOGLE",
          "Initiating Google OAuth PKCE sign-in flow",
          "provider=google"
        ),
      ]);

      const { data, error } = await supabase.auth.signInWithOAuth({
        provider: "google",
        options: {
          redirectTo,
          queryParams: {
            prompt: "select_account",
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

  const handleEmailSubmit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setStatusMessage(null);

    startEmailTransition(async () => {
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

  const fillSeededAccount = (role: "student" | "recruiter" | "admin") => {
    const persona = DEMO_PERSONAS[role];
    setEmail(persona.email);
    setPassword(persona.samplePasswordHint);
    setStatusMessage(null);
  };

  return (
    <section className="rounded-2xl border border-[#ded3c2] bg-[#fbf8f2] p-6 shadow-2xs">
      <div className="mb-5">
        <span className="inline-flex items-center rounded-full border border-[#c1d0db] bg-[#dce5eb] px-2.5 py-0.5 text-xs font-medium text-[#455b6c]">
          Google OAuth Sign-In
        </span>
        <h2 className="mt-2 font-serif text-xl font-medium text-[#2c241f]">
          Sign in with Google
        </h2>
        <p className="mt-1 text-sm text-[#756b60]">
          Authenticate with your Google account via Supabase Auth to link or
          create your SkillGate profile.
        </p>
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

      <button
        type="button"
        disabled={isGooglePending}
        onClick={() => void handleGoogleSignIn()}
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

      <div className="mt-5 border-t border-[#ded3c2] pt-3.5">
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
                disabled={isEmailPending}
                className="inline-flex w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-[#b9572d] px-4 py-2 text-xs font-semibold text-[#fbf8f2] transition hover:bg-[#93401f] disabled:opacity-50"
              >
                {isEmailPending && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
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
    </section>
  );
}
