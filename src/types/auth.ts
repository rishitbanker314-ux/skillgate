import type { UserRole } from "@/types/database";

export type AuthMode = "demo" | "email" | "supabase";

export interface SkillGateSession {
  userId: string;
  email: string;
  role: UserRole;
  displayName: string;
  subtitle: string;
  authMode: AuthMode;
  avatarUrl?: string | null;
}

export interface BackgroundAccountSummary {
  email: string;
  displayName: string;
  role: UserRole;
  avatarUrl?: string | null;
}

export interface ExtendedProfileData {
  fullName?: string;
  avatarUrl?: string | null;
  headline?: string;
  bio?: string;
  phone?: string;
  designation?: string;
  officeOrDepartment?: string;
  githubUrl?: string;
  linkedinUrl?: string;
  portfolioUrl?: string;
  registeredAt?: string;
  updatedAt?: string;
}

export interface PendingRegistrationData {
  fullName: string;
  email?: string;
  enrollmentNo: string;
  department: string;
  semester: number;
  cgpa: number;
  activeBacklogs: number;
  phone?: string;
  headline?: string;
  bio?: string;
  githubUrl?: string;
  linkedinUrl?: string;
  portfolioUrl?: string;
}

export interface DemoPersonaConfig {
  role: UserRole;
  userId: string;
  email: string;
  label: string;
  title: string;
  description: string;
  portalHref: string;
  samplePasswordHint: string;
}

export const DEMO_PERSONAS: Record<UserRole, DemoPersonaConfig> = {
  student: {
    role: "student",
    userId: "33333333-3333-3333-3333-333333333301",
    email: "aarav.patel@vgec.edu",
    label: "Login as Sample Student",
    title: "Aarav Patel",
    description: "ICT • Sem 5 • CGPA 8.45 • 0 Backlogs",
    portalHref: "/student",
    samplePasswordHint: "demo_hash_stu1",
  },
  recruiter: {
    role: "recruiter",
    userId: "22222222-2222-2222-2222-222222222201",
    email: "hr@finstack.io",
    label: "Login as Sample Recruiter",
    title: "FinStack Labs",
    description: "FinTech • Ahmedabad • Active Internships",
    portalHref: "/recruiter",
    samplePasswordHint: "demo_hash_rec1",
  },
  admin: {
    role: "admin",
    userId: "11111111-1111-1111-1111-111111111101",
    email: "admin@skillgate.edu",
    label: "Login as Placement Admin",
    title: "Placement Admin",
    description: "Campus Verification & Audit Oversight",
    portalHref: "/admin",
    samplePasswordHint: "demo_hash_admin",
  },
};
