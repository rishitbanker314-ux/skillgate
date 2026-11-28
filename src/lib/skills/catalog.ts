import { cacheLife } from "next/cache";
import { createAdminClient } from "@/lib/supabase/admin";
import type { SkillRow } from "@/types/database";

/**
 * Cached master skills catalog (read-only reference data across Student & Recruiter portals).
 */
export async function getMasterSkillsCatalog(): Promise<SkillRow[]> {
  "use cache";
  cacheLife("hours");

  const admin = createAdminClient();
  const { data } = await admin
    .from("skills")
    .select("*")
    .order("skill_id", { ascending: true });

  return data ?? [];
}
