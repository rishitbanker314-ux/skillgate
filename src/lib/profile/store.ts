import { cache } from "react";
import { createAdminClient } from "@/lib/supabase/admin";
import type {
  ExtendedProfileData,
  PendingRegistrationData,
} from "@/types/auth";

const PROFILES_BUCKET = "profiles";

let bucketEnsured = false;

async function ensureProfilesBucket() {
  if (bucketEnsured) return;
  const admin = createAdminClient();
  const { error: getErr } = await admin.storage.getBucket(PROFILES_BUCKET);
  if (!getErr) {
    bucketEnsured = true;
    return;
  }

  const { error: createErr } = await admin.storage.createBucket(
    PROFILES_BUCKET,
    {
      public: false,
    }
  );
  if (!createErr || createErr.message.toLowerCase().includes("already")) {
    bucketEnsured = true;
  }
}

export function normalizeProfileUrl(
  raw: string | undefined | null,
  platform?: "github" | "linkedin"
): string {
  const trimmed = (raw ?? "").trim();
  if (!trimmed) return "";

  const withScheme =
    trimmed.startsWith("http://") || trimmed.startsWith("https://")
      ? trimmed
      : `https://${trimmed}`;

  let parsed: URL;
  try {
    parsed = new URL(withScheme);
  } catch {
    throw new Error(
      `Please enter a valid ${platform ? `${platform} ` : ""}URL starting with https://.`
    );
  }

  if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
    throw new Error("Profile links must use http:// or https://.");
  }

  const host = parsed.hostname.toLowerCase();
  if (platform === "github" && host !== "github.com" && !host.endsWith(".github.com")) {
    throw new Error("GitHub link must be a github.com URL (e.g. https://github.com/username).");
  }
  if (
    platform === "linkedin" &&
    host !== "linkedin.com" &&
    !host.endsWith(".linkedin.com")
  ) {
    throw new Error(
      "LinkedIn link must be a linkedin.com URL (e.g. https://linkedin.com/in/username)."
    );
  }

  return parsed.toString();
}

export const getExtendedProfile = cache(async function getExtendedProfile(
  userId: string
): Promise<ExtendedProfileData | null> {
  try {
    const admin = createAdminClient();
    const { data, error } = await admin.storage
      .from(PROFILES_BUCKET)
      .download(`${userId}.json`);

    if (error || !data) {
      return null;
    }

    const text = await data.text();
    const parsed = JSON.parse(text) as ExtendedProfileData;
    return parsed && typeof parsed === "object" ? parsed : null;
  } catch {
    return null;
  }
});

export async function saveExtendedProfile(
  userId: string,
  patch: Partial<ExtendedProfileData>
): Promise<ExtendedProfileData> {
  await ensureProfilesBucket();
  const existing = (await getExtendedProfile(userId)) ?? {};

  const merged: ExtendedProfileData = {
    ...existing,
    ...patch,
    updatedAt: new Date().toISOString(),
  };

  const admin = createAdminClient();
  const { error } = await admin.storage
    .from(PROFILES_BUCKET)
    .upload(`${userId}.json`, Buffer.from(JSON.stringify(merged), "utf8"), {
      contentType: "application/json",
      upsert: true,
    });

  if (error) {
    throw new Error(`Failed to store profile metadata: ${error.message}`);
  }

  return merged;
}

export async function syncAuthUserMetadata(
  userId: string,
  metadata: Record<string, string | null | undefined>
): Promise<void> {
  try {
    const admin = createAdminClient();
    const { data: userRes } = await admin.auth.admin.getUserById(userId);
    if (!userRes?.user) return;

    const currentMeta =
      (userRes.user.user_metadata as Record<string, unknown> | undefined) ?? {};

    await admin.auth.admin.updateUserById(userId, {
      user_metadata: {
        ...currentMeta,
        ...metadata,
      },
    });
  } catch {
    // Non-fatal if user is a seeded public.users demo row with no auth.users record
  }
}

function pendingKeyForEmail(email: string): string {
  const safe = email.trim().toLowerCase().replace(/[^a-z0-9._-]/g, "_");
  return `pending/${safe}.json`;
}

export async function savePendingRegistrationDraft(
  email: string,
  reg: PendingRegistrationData
): Promise<void> {
  const cleanEmail = email.trim().toLowerCase();
  if (!cleanEmail) return;
  try {
    await ensureProfilesBucket();
    const admin = createAdminClient();
    await admin.storage
      .from(PROFILES_BUCKET)
      .upload(
        pendingKeyForEmail(cleanEmail),
        Buffer.from(JSON.stringify(reg), "utf8"),
        { contentType: "application/json", upsert: true }
      );
  } catch {
    // Cookie store remains primary fallback
  }
}

export async function consumePendingRegistrationDraft(
  email: string
): Promise<PendingRegistrationData | null> {
  const cleanEmail = email.trim().toLowerCase();
  if (!cleanEmail) return null;
  try {
    const admin = createAdminClient();
    const path = pendingKeyForEmail(cleanEmail);
    const { data, error } = await admin.storage
      .from(PROFILES_BUCKET)
      .download(path);

    if (error || !data) return null;
    const parsed = JSON.parse(await data.text()) as PendingRegistrationData;
    await admin.storage.from(PROFILES_BUCKET).remove([path]);
    return parsed;
  } catch {
    return null;
  }
}
