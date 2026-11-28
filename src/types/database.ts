export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[];

export type UserRole = "student" | "recruiter" | "admin";

export type InternshipMode = "Remote" | "Hybrid" | "On-Site" | (string & {});

export type InternshipStatus = "Open" | "Closed" | (string & {});

export type MatchTier =
  | "Pending"
  | "No_Alignment"
  | "Low_Match"
  | "Borderline"
  | "Strong_Match"
  | "Priority"
  | (string & {});

export type ApplicationStatus =
  | "Auto_Rejected"
  | "Waitlisted"
  | "Shortlisted"
  | "Quant_Round"
  | "Coding_Round"
  | "Mock_Interview"
  | "Recruiter_Ready"
  | "Offered"
  | "Accepted"
  | "Rejected"
  | "Rejected_Quant"
  | "Rejected_Coding"
  | "Rejected_Mock"
  | (string & {});

export type VerificationStatus =
  | "Pending"
  | "Verified"
  | "Rejected"
  | (string & {});

export type RoundType =
  | "Quant"
  | "Coding"
  | "Mock_Interview"
  | (string & {});

export interface Database {
  public: {
    Tables: {
      users: {
        Row: {
          user_id: string;
          email: string;
          password_hash: string;
          role: UserRole;
          created_at: string;
        };
        Insert: {
          user_id?: string;
          email: string;
          password_hash: string;
          role: UserRole;
          created_at?: string;
        };
        Update: {
          user_id?: string;
          email?: string;
          password_hash?: string;
          role?: UserRole;
          created_at?: string;
        };
        Relationships: [];
      };
      students: {
        Row: {
          student_id: string;
          enrollment_no: string;
          full_name: string;
          department: string;
          semester: number;
          cgpa: number;
          active_backlogs: number;
          is_placed: boolean;
          is_cgpa_verified: boolean;
          resume_url: string | null;
        };
        Insert: {
          student_id: string;
          enrollment_no: string;
          full_name: string;
          department: string;
          semester: number;
          cgpa: number;
          active_backlogs?: number;
          is_placed?: boolean;
          is_cgpa_verified?: boolean;
          resume_url?: string | null;
        };
        Update: {
          student_id?: string;
          enrollment_no?: string;
          full_name?: string;
          department?: string;
          semester?: number;
          cgpa?: number;
          active_backlogs?: number;
          is_placed?: boolean;
          is_cgpa_verified?: boolean;
          resume_url?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "students_student_id_fkey";
            columns: ["student_id"];
            isOneToOne: true;
            referencedRelation: "users";
            referencedColumns: ["user_id"];
          },
        ];
      };
      companies: {
        Row: {
          company_id: string;
          company_name: string;
          industry: string;
          location: string;
          website: string | null;
        };
        Insert: {
          company_id: string;
          company_name: string;
          industry: string;
          location: string;
          website?: string | null;
        };
        Update: {
          company_id?: string;
          company_name?: string;
          industry?: string;
          location?: string;
          website?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "companies_company_id_fkey";
            columns: ["company_id"];
            isOneToOne: true;
            referencedRelation: "users";
            referencedColumns: ["user_id"];
          },
        ];
      };
      skills: {
        Row: {
          skill_id: number;
          skill_name: string;
          category: string;
        };
        Insert: {
          skill_id?: number;
          skill_name: string;
          category: string;
        };
        Update: {
          skill_id?: number;
          skill_name?: string;
          category?: string;
        };
        Relationships: [];
      };
      student_skills: {
        Row: {
          student_id: string;
          skill_id: number;
          proficiency: number;
          is_verified: boolean;
        };
        Insert: {
          student_id: string;
          skill_id: number;
          proficiency: number;
          is_verified?: boolean;
        };
        Update: {
          student_id?: string;
          skill_id?: number;
          proficiency?: number;
          is_verified?: boolean;
        };
        Relationships: [
          {
            foreignKeyName: "student_skills_student_id_fkey";
            columns: ["student_id"];
            isOneToOne: false;
            referencedRelation: "students";
            referencedColumns: ["student_id"];
          },
          {
            foreignKeyName: "student_skills_skill_id_fkey";
            columns: ["skill_id"];
            isOneToOne: false;
            referencedRelation: "skills";
            referencedColumns: ["skill_id"];
          },
        ];
      };
      certifications: {
        Row: {
          cert_id: string;
          student_id: string;
          skill_id: number;
          title: string;
          issuer: string;
          file_url: string;
          credential_url: string | null;
          verification_status: VerificationStatus;
          uploaded_at: string;
          verified_at: string | null;
        };
        Insert: {
          cert_id?: string;
          student_id: string;
          skill_id: number;
          title: string;
          issuer: string;
          file_url: string;
          credential_url?: string | null;
          verification_status?: VerificationStatus;
          uploaded_at?: string;
          verified_at?: string | null;
        };
        Update: {
          cert_id?: string;
          student_id?: string;
          skill_id?: number;
          title?: string;
          issuer?: string;
          file_url?: string;
          credential_url?: string | null;
          verification_status?: VerificationStatus;
          uploaded_at?: string;
          verified_at?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "certifications_student_id_fkey";
            columns: ["student_id"];
            isOneToOne: false;
            referencedRelation: "students";
            referencedColumns: ["student_id"];
          },
          {
            foreignKeyName: "certifications_skill_id_fkey";
            columns: ["skill_id"];
            isOneToOne: false;
            referencedRelation: "skills";
            referencedColumns: ["skill_id"];
          },
        ];
      };
      resume_scans: {
        Row: {
          scan_id: string;
          student_id: string;
          file_url: string;
          ai_probability: number;
          integrity_flag: string;
          signals: Json;
          scanned_at: string;
        };
        Insert: {
          scan_id?: string;
          student_id: string;
          file_url: string;
          ai_probability: number;
          integrity_flag: string;
          signals: Json;
          scanned_at?: string;
        };
        Update: {
          scan_id?: string;
          student_id?: string;
          file_url?: string;
          ai_probability?: number;
          integrity_flag?: string;
          signals?: Json;
          scanned_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "resume_scans_student_id_fkey";
            columns: ["student_id"];
            isOneToOne: false;
            referencedRelation: "students";
            referencedColumns: ["student_id"];
          },
        ];
      };
      internships: {
        Row: {
          internship_id: string;
          company_id: string;
          title: string;
          description: string | null;
          min_cgpa: number;
          max_backlogs: number;
          allowed_departments: string[];
          min_match_threshold: number;
          stipend: number;
          mode: InternshipMode;
          deadline: string;
          status: InternshipStatus;
          strict_ai_rejection: boolean;
          max_ai_resume_score: number;
          require_quant: boolean;
          min_quant_pct: number;
          require_coding: boolean;
          min_coding_pct: number;
          require_mock: boolean;
          min_mock_score: number;
          created_at: string;
        };
        Insert: {
          internship_id?: string;
          company_id: string;
          title: string;
          description?: string | null;
          min_cgpa?: number;
          max_backlogs?: number;
          allowed_departments: string[];
          min_match_threshold?: number;
          stipend?: number;
          mode?: InternshipMode;
          deadline: string;
          status?: InternshipStatus;
          strict_ai_rejection?: boolean;
          max_ai_resume_score?: number;
          require_quant?: boolean;
          min_quant_pct?: number;
          require_coding?: boolean;
          min_coding_pct?: number;
          require_mock?: boolean;
          min_mock_score?: number;
          created_at?: string;
        };
        Update: {
          internship_id?: string;
          company_id?: string;
          title?: string;
          description?: string | null;
          min_cgpa?: number;
          max_backlogs?: number;
          allowed_departments?: string[];
          min_match_threshold?: number;
          stipend?: number;
          mode?: InternshipMode;
          deadline?: string;
          status?: InternshipStatus;
          strict_ai_rejection?: boolean;
          max_ai_resume_score?: number;
          require_quant?: boolean;
          min_quant_pct?: number;
          require_coding?: boolean;
          min_coding_pct?: number;
          require_mock?: boolean;
          min_mock_score?: number;
          created_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "internships_company_id_fkey";
            columns: ["company_id"];
            isOneToOne: false;
            referencedRelation: "companies";
            referencedColumns: ["company_id"];
          },
        ];
      };
      internship_skills: {
        Row: {
          internship_id: string;
          skill_id: number;
          is_mandatory: boolean;
          weight: number;
        };
        Insert: {
          internship_id: string;
          skill_id: number;
          is_mandatory?: boolean;
          weight?: number;
        };
        Update: {
          internship_id?: string;
          skill_id?: number;
          is_mandatory?: boolean;
          weight?: number;
        };
        Relationships: [
          {
            foreignKeyName: "internship_skills_internship_id_fkey";
            columns: ["internship_id"];
            isOneToOne: false;
            referencedRelation: "internships";
            referencedColumns: ["internship_id"];
          },
          {
            foreignKeyName: "internship_skills_skill_id_fkey";
            columns: ["skill_id"];
            isOneToOne: false;
            referencedRelation: "skills";
            referencedColumns: ["skill_id"];
          },
        ];
      };
      applications: {
        Row: {
          application_id: string;
          student_id: string;
          internship_id: string;
          match_score: number;
          match_tier: MatchTier;
          status: ApplicationStatus;
          rejection_reason: string | null;
          applied_at: string;
        };
        Insert: {
          application_id?: string;
          student_id: string;
          internship_id: string;
          match_score?: number;
          match_tier?: MatchTier;
          status?: ApplicationStatus;
          rejection_reason?: string | null;
          applied_at?: string;
        };
        Update: {
          application_id?: string;
          student_id?: string;
          internship_id?: string;
          match_score?: number;
          match_tier?: MatchTier;
          status?: ApplicationStatus;
          rejection_reason?: string | null;
          applied_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "applications_student_id_fkey";
            columns: ["student_id"];
            isOneToOne: false;
            referencedRelation: "students";
            referencedColumns: ["student_id"];
          },
          {
            foreignKeyName: "applications_internship_id_fkey";
            columns: ["internship_id"];
            isOneToOne: false;
            referencedRelation: "internships";
            referencedColumns: ["internship_id"];
          },
        ];
      };
      question_bank: {
        Row: {
          question_id: number;
          round_type: RoundType;
          topic: string;
          difficulty: string;
          prompt: string;
          options_or_starter: Json;
          answer_or_testcases: Json;
        };
        Insert: {
          question_id?: number;
          round_type: RoundType;
          topic: string;
          difficulty?: string;
          prompt: string;
          options_or_starter: Json;
          answer_or_testcases: Json;
        };
        Update: {
          question_id?: number;
          round_type?: RoundType;
          topic?: string;
          difficulty?: string;
          prompt?: string;
          options_or_starter?: Json;
          answer_or_testcases?: Json;
        };
        Relationships: [];
      };
      assessment_attempts: {
        Row: {
          attempt_id: string;
          application_id: string;
          round_type: RoundType;
          score_pct: number;
          passed: boolean;
          submission_payload: Json;
          completed_at: string;
        };
        Insert: {
          attempt_id?: string;
          application_id: string;
          round_type: RoundType;
          score_pct: number;
          passed?: boolean;
          submission_payload: Json;
          completed_at?: string;
        };
        Update: {
          attempt_id?: string;
          application_id?: string;
          round_type?: RoundType;
          score_pct?: number;
          passed?: boolean;
          submission_payload?: Json;
          completed_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "assessment_attempts_application_id_fkey";
            columns: ["application_id"];
            isOneToOne: false;
            referencedRelation: "applications";
            referencedColumns: ["application_id"];
          },
        ];
      };
      mock_interview_sessions: {
        Row: {
          session_id: string;
          student_id: string;
          application_id: string | null;
          target_role: string;
          transcript: Json;
          technical_score: number | null;
          communication_score: number | null;
          overall_score: number | null;
          ai_feedback: string | null;
          created_at: string;
        };
        Insert: {
          session_id?: string;
          student_id: string;
          application_id?: string | null;
          target_role: string;
          transcript: Json;
          technical_score?: number | null;
          communication_score?: number | null;
          overall_score?: number | null;
          ai_feedback?: string | null;
          created_at?: string;
        };
        Update: {
          session_id?: string;
          student_id?: string;
          application_id?: string | null;
          target_role?: string;
          transcript?: Json;
          technical_score?: number | null;
          communication_score?: number | null;
          overall_score?: number | null;
          ai_feedback?: string | null;
          created_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "mock_interview_sessions_student_id_fkey";
            columns: ["student_id"];
            isOneToOne: false;
            referencedRelation: "students";
            referencedColumns: ["student_id"];
          },
          {
            foreignKeyName: "mock_interview_sessions_application_id_fkey";
            columns: ["application_id"];
            isOneToOne: false;
            referencedRelation: "applications";
            referencedColumns: ["application_id"];
          },
        ];
      };
      audit_logs: {
        Row: {
          log_id: number;
          table_name: string;
          record_id: string;
          action: string;
          old_status: string | null;
          new_status: string | null;
          notes: string | null;
          changed_at: string;
        };
        Insert: {
          log_id?: number;
          table_name: string;
          record_id: string;
          action: string;
          old_status?: string | null;
          new_status?: string | null;
          notes?: string | null;
          changed_at?: string;
        };
        Update: {
          log_id?: number;
          table_name?: string;
          record_id?: string;
          action?: string;
          old_status?: string | null;
          new_status?: string | null;
          notes?: string | null;
          changed_at?: string;
        };
        Relationships: [];
      };
    };
    Views: {
      v_student_internship_feed: {
        Row: {
          student_id: string | null;
          internship_id: string | null;
          company_name: string | null;
          location: string | null;
          title: string | null;
          description: string | null;
          stipend: number | null;
          mode: InternshipMode | null;
          deadline: string | null;
          min_cgpa: number | null;
          max_backlogs: number | null;
          allowed_departments: string[] | null;
          min_match_threshold: number | null;
          strict_ai_rejection: boolean | null;
          max_ai_resume_score: number | null;
          require_quant: boolean | null;
          require_coding: boolean | null;
          require_mock: boolean | null;
          match_score: number | null;
          latest_resume_ai_score: number | null;
          hard_cutoff_failure: string | null;
          missing_skills: Json | null;
          total_skill_weight: number | null;
          application_id: string | null;
          application_status: ApplicationStatus | null;
        };
        Relationships: [];
      };
      v_recruiter_leaderboard: {
        Row: {
          application_id: string | null;
          internship_id: string | null;
          company_id: string | null;
          internship_title: string | null;
          student_id: string | null;
          enrollment_no: string | null;
          full_name: string | null;
          department: string | null;
          semester: number | null;
          cgpa: number | null;
          active_backlogs: number | null;
          is_cgpa_verified: boolean | null;
          resume_url: string | null;
          match_score: number | null;
          match_tier: MatchTier | null;
          status: ApplicationStatus | null;
          rejection_reason: string | null;
          applied_at: string | null;
          resume_ai_probability: number | null;
          resume_integrity_flag: string | null;
          verified_skill_count: number | null;
          quant_score: number | null;
          coding_score: number | null;
          mock_score: number | null;
        };
        Relationships: [];
      };
      v_campus_skill_gap: {
        Row: {
          skill_id: number | null;
          skill_name: string | null;
          category: string | null;
          internship_demand: number | null;
          student_supply: number | null;
          verified_supply: number | null;
          skill_gap: number | null;
        };
        Relationships: [];
      };
    };
    Functions: {
      accept_internship_offer: {
        Args: {
          p_application_id: string;
        };
        Returns: Json;
      };
      calculate_match_score: {
        Args: {
          p_student_id: string;
          p_internship_id: string;
        };
        Returns: number;
      };
    };
    Enums: Record<string, never>;
    CompositeTypes: Record<string, never>;
  };
}

export type PublicSchema = Database["public"];

export type TableName = keyof PublicSchema["Tables"];
export type ViewName = keyof PublicSchema["Views"];
export type RpcName = keyof PublicSchema["Functions"];

export type UserRow = PublicSchema["Tables"]["users"]["Row"];
export type StudentRow = PublicSchema["Tables"]["students"]["Row"];
export type CompanyRow = PublicSchema["Tables"]["companies"]["Row"];
export type SkillRow = PublicSchema["Tables"]["skills"]["Row"];
export type StudentSkillRow = PublicSchema["Tables"]["student_skills"]["Row"];
export type CertificationRow = PublicSchema["Tables"]["certifications"]["Row"];
export type ResumeScanRow = PublicSchema["Tables"]["resume_scans"]["Row"];
export type InternshipRow = PublicSchema["Tables"]["internships"]["Row"];
export type InternshipSkillRow = PublicSchema["Tables"]["internship_skills"]["Row"];
export type ApplicationRow = PublicSchema["Tables"]["applications"]["Row"];
export type QuestionBankRow = PublicSchema["Tables"]["question_bank"]["Row"];
export type AssessmentAttemptRow = PublicSchema["Tables"]["assessment_attempts"]["Row"];
export type MockInterviewSessionRow =
  PublicSchema["Tables"]["mock_interview_sessions"]["Row"];
export type AuditLogRow = PublicSchema["Tables"]["audit_logs"]["Row"];

export type StudentInternshipFeedRow =
  PublicSchema["Views"]["v_student_internship_feed"]["Row"];
export type RecruiterLeaderboardRow =
  PublicSchema["Views"]["v_recruiter_leaderboard"]["Row"];
export type CampusSkillGapRow =
  PublicSchema["Views"]["v_campus_skill_gap"]["Row"];
