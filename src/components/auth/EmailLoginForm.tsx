"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition, type FormEvent } from "react";
import { KeyRound, Loader2, Mail } from "lucide-react";
import { signInWithEmailAction } from "@/app/actions/auth";
import { useSqlInspector } from "@/components/inspector/SqlInspectorProvider";
import { DEMO_PERSONAS } from "@/types/auth";

export function EmailLoginForm() {
  const router = useRouter();
  const { logEvents } = useSqlInspector();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [statusMessage, setStatusMessage] = useState<{
    type: "error" | "success";
    text: string;
  } | null>(null);
  const [isPending, startTransition] = useTransition();

  const handleSubmit = (e: FormEvent<HTMLFormElement>) => {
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

  const fillSeededAccount = (role: "student" | "recruiter" | "admin") => {
    const persona = DEMO_PERSONAS[role];
    setEmail(persona.email);
    setPassword(persona.samplePasswordHint);
    setStatusMessage(null);
  };

  return (
    <section className="rounded-2xl border border-[#ded3c2] bg-[#fbf8f2] p-6 shadow-2xs">
      <div className="mb-4">
        <span className="inline-flex items-center rounded-full border border-[#ded3c2] bg-[#eee6d7] px-2.5 py-0.5 text-xs font-medium text-[#756b60]">
          Standard Email Login
        </span>
        <h2 className="mt-2 font-serif text-xl font-medium text-[#2c241f]">
          Sign in with Email
        </h2>
        <p className="mt-1 text-sm text-[#756b60]">
          Supports Supabase Auth accounts and seeded{" "}
          <code className="rounded bg-[#eee6d7] px-1.5 py-0.5 font-mono text-xs text-[#2c241f]">
            public.users
          </code>{" "}
          credentials.
        </p>
      </div>

      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label
            htmlFor="skillgate-email"
            className="mb-1.5 block text-xs font-medium text-[#756b60]"
          >
            Email address
          </label>
          <div className="relative">
            <Mail className="pointer-events-none absolute top-2.5 left-3 h-4 w-4 text-[#756b60]" />
            <input
              id="skillgate-email"
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="aarav.patel@vgec.edu"
              className="w-full rounded-xl border border-[#ded3c2] bg-[#f7f1e8]/60 py-2 pr-3 pl-9 text-sm text-[#2c241f] outline-none transition focus:border-[#b9572d]"
            />
          </div>
        </div>

        <div>
          <label
            htmlFor="skillgate-password"
            className="mb-1.5 block text-xs font-medium text-[#756b60]"
          >
            Password
          </label>
          <div className="relative">
            <KeyRound className="pointer-events-none absolute top-2.5 left-3 h-4 w-4 text-[#756b60]" />
            <input
              id="skillgate-password"
              type="password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Enter password"
              className="w-full rounded-xl border border-[#ded3c2] bg-[#f7f1e8]/60 py-2 pr-3 pl-9 text-sm text-[#2c241f] outline-none transition focus:border-[#b9572d]"
            />
          </div>
        </div>

        {statusMessage && (
          <p
            className={`rounded-xl border px-3 py-2 text-xs ${
              statusMessage.type === "error"
                ? "border-[#dfc0b2] bg-[#f6e4dc] text-[#93401f]"
                : "border-[#c2c8a3] bg-[#d9ddc2]/70 text-[#535931]"
            }`}
          >
            {statusMessage.text}
          </p>
        )}

        <button
          type="submit"
          disabled={isPending}
          className="inline-flex w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-[#b9572d] px-4 py-2.5 text-sm font-medium text-[#fbf8f2] transition hover:bg-[#93401f] disabled:opacity-50"
        >
          {isPending && <Loader2 className="h-4 w-4 animate-spin" />}
          <span>Sign In</span>
        </button>
      </form>

      <div className="mt-4 border-t border-[#ded3c2] pt-3">
        <p className="mb-2 text-[11px] font-medium text-[#756b60]">
          Quick-fill seeded credentials:
        </p>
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
    </section>
  );
}
