import type { ApplicationStatus, VerificationStatus } from "@/types/database";

export type SemanticTone = "red" | "orange" | "amber" | "blue" | "green" | "neutral";

const TONE_CLASSES: Record<SemanticTone, string> = {
  red: "border-red-500/30 bg-red-500/10 text-red-700 dark:text-red-300",
  orange:
    "border-orange-500/30 bg-orange-500/10 text-orange-700 dark:text-orange-300",
  amber:
    "border-amber-500/30 bg-amber-500/10 text-amber-700 dark:text-amber-300",
  blue: "border-sky-500/30 bg-sky-500/10 text-sky-700 dark:text-sky-300",
  green:
    "border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300",
  neutral:
    "border-zinc-300 bg-zinc-100 text-zinc-700 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-300",
};

/**
 * Maps PostgreSQL pre-computed match score & cutoff failure to the UI semantic tier badge.
 */
export function getFeedTierBadge(
  matchScore: number | null,
  hardCutoffFailure: string | null
): { label: string; tone: SemanticTone } {
  if (hardCutoffFailure) {
    return { label: "Immediate Reject", tone: "red" };
  }

  const score = Number(matchScore ?? 0);
  if (score < 10) {
    return { label: "Immediate Reject (0–9%)", tone: "red" };
  }
  if (score < 40) {
    return { label: "Low Match (10–39%)", tone: "orange" };
  }
  if (score < 60) {
    return { label: "Waitlist Tier (40–59%)", tone: "amber" };
  }
  if (score < 80) {
    return { label: "Shortlisted (60–79%)", tone: "green" };
  }
  return { label: "Priority Candidate (80–100%)", tone: "green" };
}

/**
 * Maps PostgreSQL application.status values to the semantic color palette.
 */
export function getApplicationStatusBadge(status: ApplicationStatus): {
  label: string;
  tone: SemanticTone;
} {
  switch (status) {
    case "Auto_Rejected":
      return { label: "Auto Rejected", tone: "red" };
    case "Rejected_Quant":
      return { label: "Rejected (Quant)", tone: "red" };
    case "Rejected_Coding":
      return { label: "Rejected (Coding)", tone: "red" };
    case "Rejected_Mock":
      return { label: "Rejected (Mock Interview)", tone: "red" };
    case "Rejected":
      return { label: "Rejected", tone: "red" };
    case "Waitlisted":
      return { label: "Waitlisted", tone: "amber" };
    case "Quant_Round":
      return { label: "Quant Round", tone: "blue" };
    case "Coding_Round":
      return { label: "Coding Round", tone: "blue" };
    case "Mock_Interview":
      return { label: "Mock Interview", tone: "blue" };
    case "Shortlisted":
      return { label: "Shortlisted", tone: "green" };
    case "Recruiter_Ready":
      return { label: "Recruiter Ready", tone: "green" };
    case "Offered":
      return { label: "Offered", tone: "green" };
    case "Accepted":
      return { label: "Accepted", tone: "green" };
    default:
      return { label: status.replaceAll("_", " "), tone: "neutral" };
  }
}

export function getCertificationStatusBadge(status: VerificationStatus): {
  label: string;
  tone: SemanticTone;
} {
  switch (status) {
    case "Verified":
      return { label: "Verified", tone: "green" };
    case "Rejected":
      return { label: "Rejected", tone: "red" };
    case "Pending":
    default:
      return { label: "Pending Review", tone: "amber" };
  }
}

export function getResumeIntegrityBadge(flag: string): {
  label: string;
  tone: SemanticTone;
} {
  switch (flag) {
    case "Authentic":
      return { label: "Authentic", tone: "green" };
    case "AI_Assisted":
      return { label: "AI Assisted", tone: "amber" };
    case "High_AI_Risk":
      return { label: "High AI Risk", tone: "red" };
    default:
      return { label: flag.replaceAll("_", " "), tone: "neutral" };
  }
}

export function StatusPill({
  label,
  tone,
}: {
  label: string;
  tone: SemanticTone;
}) {
  return (
    <span
      className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold ${TONE_CLASSES[tone]}`}
    >
      {label}
    </span>
  );
}
