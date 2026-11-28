import { getActiveSession } from "@/lib/auth/session";
import { createTraceEvent } from "@/lib/inspector/trace";
import { createAdminClient } from "@/lib/supabase/admin";
import type { SkillGateSession } from "@/types/auth";
import type {
  AuditLogRow,
  CampusSkillGapRow,
  CertificationRow,
} from "@/types/database";
import type { DbTraceEvent } from "@/types/inspector";

export interface PendingCertificationItem extends CertificationRow {
  student_name: string;
  enrollment_no: string;
  department: string;
  skill_name: string;
  skill_category: string;
}

export interface RejectionBreakdownItem {
  reason: string;
  count: number;
}

export interface AdminPortalData {
  session: SkillGateSession | null;
  pendingCertifications: PendingCertificationItem[];
  recentReviewedCount: number;
  skillGapData: CampusSkillGapRow[];
  rejectionBreakdown: RejectionBreakdownItem[];
  applicationSummary: {
    total: number;
    rejected: number;
    waitlisted: number;
    activeRounds: number;
    shortlistedOrOffered: number;
  };
  auditLogs: AuditLogRow[];
  initialTrace: DbTraceEvent[];
}

export async function loadAdminPortalData(): Promise<AdminPortalData> {
  const session = await getActiveSession();
  const initialTrace: DbTraceEvent[] = [];

  if (!session || session.role !== "admin") {
    return {
      session,
      pendingCertifications: [],
      recentReviewedCount: 0,
      skillGapData: [],
      rejectionBreakdown: [],
      applicationSummary: {
        total: 0,
        rejected: 0,
        waitlisted: 0,
        activeRounds: 0,
        shortlistedOrOffered: 0,
      },
      auditLogs: [],
      initialTrace,
    };
  }

  const admin = createAdminClient();

  const [certsRes, skillGapRes, appsRes, auditRes] = await Promise.all([
    admin
      .from("certifications")
      .select(
        "*, students(full_name, enrollment_no, department), skills(skill_name, category)"
      )
      .order("uploaded_at", { ascending: false }),
    admin
      .from("v_campus_skill_gap")
      .select("*")
      .order("internship_demand", { ascending: false }),
    admin.from("applications").select("application_id, status, rejection_reason"),
    admin
      .from("audit_logs")
      .select("*")
      .order("changed_at", { ascending: false })
      .limit(50),
  ]);

  const allCerts = certsRes.data ?? [];
  const pendingCertifications: PendingCertificationItem[] = allCerts
    .filter((c) => c.verification_status === "Pending")
    .map((c) => {
      const student = Array.isArray(c.students) ? c.students[0] : c.students;
      const skill = Array.isArray(c.skills) ? c.skills[0] : c.skills;
      return {
        cert_id: c.cert_id,
        student_id: c.student_id,
        skill_id: c.skill_id,
        title: c.title,
        issuer: c.issuer,
        file_url: c.file_url,
        credential_url: c.credential_url,
        verification_status: c.verification_status,
        uploaded_at: c.uploaded_at,
        verified_at: c.verified_at,
        student_name: student?.full_name ?? "Student",
        enrollment_no: student?.enrollment_no ?? "—",
        department: student?.department ?? "—",
        skill_name: skill?.skill_name ?? `Skill #${c.skill_id}`,
        skill_category: skill?.category ?? "General",
      };
    });

  const recentReviewedCount = allCerts.filter(
    (c) => c.verification_status !== "Pending"
  ).length;

  const skillGapData = skillGapRes.data ?? [];
  const apps = appsRes.data ?? [];

  const reasonCounts = new Map<string, number>();
  let rejected = 0;
  let waitlisted = 0;
  let activeRounds = 0;
  let shortlistedOrOffered = 0;

  for (const app of apps) {
    if (
      app.status === "Auto_Rejected" ||
      app.status === "Rejected" ||
      app.status === "Rejected_Quant" ||
      app.status === "Rejected_Coding" ||
      app.status === "Rejected_Mock"
    ) {
      rejected += 1;
      const reason = app.rejection_reason?.trim() || "Match score below threshold";
      reasonCounts.set(reason, (reasonCounts.get(reason) ?? 0) + 1);
    } else if (app.status === "Waitlisted") {
      waitlisted += 1;
    } else if (
      app.status === "Quant_Round" ||
      app.status === "Coding_Round" ||
      app.status === "Mock_Interview"
    ) {
      activeRounds += 1;
    } else {
      shortlistedOrOffered += 1;
    }
  }

  const rejectionBreakdown: RejectionBreakdownItem[] = Array.from(
    reasonCounts.entries()
  )
    .map(([reason, count]) => ({ reason, count }))
    .sort((a, b) => b.count - a.count);

  const auditLogs = auditRes.data ?? [];

  initialTrace.push(
    createTraceEvent(
      "VIEW",
      "v_campus_skill_gap",
      "SELECT",
      `Loaded ${skillGapData.length} campus skill demand vs. supply rows`
    ),
    createTraceEvent(
      "TABLE",
      "certifications",
      "SELECT",
      `Loaded ${pendingCertifications.length} Pending certificate(s) in queue`
    ),
    createTraceEvent(
      "TABLE",
      "audit_logs",
      "SELECT",
      `Loaded ${auditLogs.length} PostgreSQL trigger audit log entries`
    )
  );

  return {
    session,
    pendingCertifications,
    recentReviewedCount,
    skillGapData,
    rejectionBreakdown,
    applicationSummary: {
      total: apps.length,
      rejected,
      waitlisted,
      activeRounds,
      shortlistedOrOffered,
    },
    auditLogs,
    initialTrace,
  };
}
