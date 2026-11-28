"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition, type FormEvent } from "react";
import {
  ArrowRight,
  CheckCircle2,
  KeyRound,
  Loader2,
  ShieldAlert,
} from "lucide-react";
import { markUserPasswordManagedAction } from "@/app/actions/auth";
import { createClient as createBrowserSupabase } from "@/lib/supabase/client";

export function ResetPasswordClient({
  email,
  initialError = null,
}: {
  email: string | null;
  initialError?: string | null;
}) {
  const router = useRouter();
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [statusMessage, setStatusMessage] = useState<{
    type: "error" | "success";
    text: string;
  } | null>(initialError ? { type: "error", text: initialError } : null);
  const [isDone, setIsDone] = useState(false);
  const [isPending, startTransition] = useTransition();

  const handleSubmit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setStatusMessage(null);

    if (newPassword.length < 6) {
      setStatusMessage({
        type: "error",
        text: "Password must be at least 6 characters.",
      });
      return;
    }

    if (newPassword !== confirmPassword) {
      setStatusMessage({
        type: "error",
        text: "Passwords do not match.",
      });
      return;
    }

    startTransition(async () => {
      try {
        const supabase = createBrowserSupabase();
        const { error } = await supabase.auth.updateUser({
          password: newPassword,
        });

        if (error) {
          setStatusMessage({ type: "error", text: error.message });
          return;
        }

        await markUserPasswordManagedAction();
        setIsDone(true);
        setStatusMessage({
          type: "success",
          text: "Your password has been updated. You are now signed in with your new password.",
        });
        router.refresh();
      } catch (err) {
        setStatusMessage({
          type: "error",
          text:
            err instanceof Error ? err.message : "Failed to update password.",
        });
      }
    });
  };

  if (!email) {
    return (
      <section className="mx-auto max-w-md rounded-2xl border border-[#dfc0b2] bg-[#fbf8f2] p-6 shadow-2xs">
        <div className="flex items-start gap-3">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#f6e4dc] text-[#93401f]">
            <ShieldAlert className="h-5 w-5" />
          </span>
          <div>
            <h1 className="font-serif text-xl font-medium text-[#2c241f]">
              Reset Link Required
            </h1>
            <p className="mt-1 text-xs text-[#756b60]">
              {initialError ??
                "This password reset link is missing or has expired. Request a fresh Forgot Password link to recreate your password."}
            </p>
          </div>
        </div>

        <div className="mt-5">
          <Link
            href="/#auth-switcher"
            className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl bg-[#b9572d] px-4 py-2.5 text-xs font-semibold text-[#fbf8f2] transition hover:bg-[#93401f]"
          >
            <span>Return to Sign In &amp; Forgot Password</span>
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>
      </section>
    );
  }

  return (
    <section className="mx-auto max-w-md rounded-2xl border border-[#ded3c2] bg-[#fbf8f2] p-6 shadow-2xs">
      <div className="mb-5">
        <span className="inline-flex items-center rounded-full border border-[#c1d0db] bg-[#dce5eb] px-2.5 py-0.5 text-xs font-medium text-[#455b6c]">
          Password Recovery
        </span>
        <h1 className="mt-2 font-serif text-2xl font-medium text-[#2c241f]">
          Recreate Your Password
        </h1>
        <p className="mt-1 text-xs text-[#756b60]">
          Set a new password for{" "}
          <strong className="text-[#2c241f]">{email}</strong>.
        </p>
      </div>

      {statusMessage && (
        <div
          className={`mb-4 rounded-xl border px-3.5 py-2.5 text-xs ${
            statusMessage.type === "error"
              ? "border-[#dfc0b2] bg-[#f6e4dc] text-[#93401f]"
              : "border-[#c2c8a3] bg-[#d9ddc2]/70 text-[#535931]"
          }`}
        >
          {statusMessage.text}
        </div>
      )}

      {isDone ? (
        <div className="space-y-3">
          <div className="flex items-center gap-2 rounded-xl border border-[#c2c8a3] bg-[#d9ddc2]/40 px-3.5 py-3 text-xs font-medium text-[#535931]">
            <CheckCircle2 className="h-4 w-4 shrink-0" />
            <span>Password saved successfully.</span>
          </div>

          <Link
            href="/profile"
            className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl bg-[#b9572d] px-4 py-2.5 text-xs font-semibold text-[#fbf8f2] transition hover:bg-[#93401f]"
          >
            <span>Continue to My Profile</span>
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label
              htmlFor="new-password"
              className="mb-1 block text-xs font-medium text-[#756b60]"
            >
              New Password (min 6 characters)
            </label>
            <div className="relative">
              <KeyRound className="pointer-events-none absolute top-2.5 left-3 h-4 w-4 text-[#756b60]" />
              <input
                id="new-password"
                type="password"
                minLength={6}
                required
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                placeholder="Enter new password"
                className="w-full rounded-xl border border-[#ded3c2] bg-[#f7f1e8]/70 py-2 pr-3 pl-9 text-sm text-[#2c241f] outline-none focus:border-[#b9572d]"
              />
            </div>
          </div>

          <div>
            <label
              htmlFor="confirm-password"
              className="mb-1 block text-xs font-medium text-[#756b60]"
            >
              Confirm New Password
            </label>
            <div className="relative">
              <KeyRound className="pointer-events-none absolute top-2.5 left-3 h-4 w-4 text-[#756b60]" />
              <input
                id="confirm-password"
                type="password"
                minLength={6}
                required
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="Re-enter new password"
                className="w-full rounded-xl border border-[#ded3c2] bg-[#f7f1e8]/70 py-2 pr-3 pl-9 text-sm text-[#2c241f] outline-none focus:border-[#b9572d]"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={isPending}
            className="inline-flex w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-[#b9572d] px-4 py-2.5 text-xs font-semibold text-[#fbf8f2] transition hover:bg-[#93401f] disabled:opacity-50"
          >
            {isPending && <Loader2 className="h-4 w-4 animate-spin" />}
            <span>Save New Password</span>
          </button>
        </form>
      )}
    </section>
  );
}
