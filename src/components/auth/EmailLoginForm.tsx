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
    <section className="rounded-2xl border border-zinc-200 bg-white p-6 shadow-sm dark:border-zinc-800 dark:bg-zinc-900/60">
      <div className="mb-4">
        <span className="inline-flex items-center rounded-full border border-zinc-300 bg-zinc-100 px-2.5 py-0.5 text-xs font-medium text-zinc-700 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-300">
          Standard Email Login
        </span>
        <h2 className="mt-2 text-lg font-semibold text-zinc-900 dark:text-zinc-100">
          Sign in with Email
        </h2>
        <p className="mt-1 text-sm text-zinc-600 dark:text-zinc-400">
          Supports Supabase Auth accounts and seeded{" "}
          <code className="rounded bg-zinc-100 px-1 py-0.5 font-mono text-xs dark:bg-zinc-800">
            public.users
          </code>{" "}
          credentials.
        </p>
      </div>

      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label
            htmlFor="skillgate-email"
            className="mb-1.5 block text-xs font-medium text-zinc-700 dark:text-zinc-300"
          >
            Email address
          </label>
          <div className="relative">
            <Mail className="pointer-events-none absolute top-2.5 left-3 h-4 w-4 text-zinc-400" />
            <input
              id="skillgate-email"
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="aarav.patel@vgec.edu"
              className="w-full rounded-lg border border-zinc-300 bg-white py-2 pr-3 pl-9 text-sm text-zinc-900 outline-none transition focus:border-zinc-900 dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100 dark:focus:border-zinc-400"
            />
          </div>
        </div>

        <div>
          <label
            htmlFor="skillgate-password"
            className="mb-1.5 block text-xs font-medium text-zinc-700 dark:text-zinc-300"
          >
            Password
          </label>
          <div className="relative">
            <KeyRound className="pointer-events-none absolute top-2.5 left-3 h-4 w-4 text-zinc-400" />
            <input
              id="skillgate-password"
              type="password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Enter password"
              className="w-full rounded-lg border border-zinc-300 bg-white py-2 pr-3 pl-9 text-sm text-zinc-900 outline-none transition focus:border-zinc-900 dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100 dark:focus:border-zinc-400"
            />
          </div>
        </div>

        {statusMessage && (
          <p
            className={`rounded-lg border px-3 py-2 text-xs ${
              statusMessage.type === "error"
                ? "border-red-300 bg-red-50 text-red-700 dark:border-red-900/60 dark:bg-red-950/50 dark:text-red-300"
                : "border-emerald-300 bg-emerald-50 text-emerald-700 dark:border-emerald-900/60 dark:bg-emerald-950/50 dark:text-emerald-300"
            }`}
          >
            {statusMessage.text}
          </p>
        )}

        <button
          type="submit"
          disabled={isPending}
          className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-zinc-900 px-4 py-2.5 text-sm font-medium text-white transition hover:bg-zinc-800 disabled:opacity-50 dark:bg-zinc-100 dark:text-zinc-900 dark:hover:bg-zinc-200"
        >
          {isPending && <Loader2 className="h-4 w-4 animate-spin" />}
          <span>Sign In</span>
        </button>
      </form>

      <div className="mt-4 border-t border-zinc-200 pt-3 dark:border-zinc-800">
        <p className="mb-2 text-[11px] font-medium text-zinc-500 dark:text-zinc-400">
          Quick-fill seeded credentials:
        </p>
        <div className="flex flex-wrap gap-1.5">
          {(["student", "recruiter", "admin"] as const).map((role) => (
            <button
              key={role}
              type="button"
              onClick={() => fillSeededAccount(role)}
              className="rounded-md border border-zinc-200 bg-zinc-50 px-2.5 py-1 text-[11px] font-medium capitalize text-zinc-700 transition hover:bg-zinc-100 dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-300 dark:hover:bg-zinc-800"
            >
              {role}
            </button>
          ))}
        </div>
      </div>
    </section>
  );
}
