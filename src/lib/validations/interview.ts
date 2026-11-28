import { z } from "zod";
import { PostgresUuidSchema } from "@/lib/validations/quant";

export const INTERVIEW_TOTAL_QUESTIONS = 5;

export const TranscriptMessageSchema = z.object({
  role: z.enum(["interviewer", "candidate"]),
  content: z.string().trim().min(1),
  questionNumber: z.number().int().min(1).max(INTERVIEW_TOTAL_QUESTIONS).optional(),
  timestamp: z.string().optional(),
});

export type TranscriptMessage = z.infer<typeof TranscriptMessageSchema>;

export const InterviewEvaluationSchema = z.object({
  technical_score: z.number().min(0).max(100),
  communication_score: z.number().min(0).max(100),
  overall_score: z.number().min(0).max(100),
  strengths: z.array(z.string().trim().min(1)).min(1).max(5),
  gaps: z.array(z.string().trim().min(1)).min(1).max(5),
  ai_feedback: z.string().trim().min(1),
});

export type InterviewEvaluation = z.infer<typeof InterviewEvaluationSchema>;

export const InterviewQuestionTurnSchema = z.object({
  question: z.string().trim().min(5),
});

export const InterviewRequestSchema = z
  .object({
    action: z.enum(["start", "answer"]),
    applicationId: PostgresUuidSchema.nullable().default(null),
    internshipId: PostgresUuidSchema.nullable().optional(),
    targetRole: z
      .string()
      .trim()
      .min(2, "Please select or enter a target role.")
      .max(140, "Target role must be 140 characters or fewer."),
    transcript: z.array(TranscriptMessageSchema).default([]),
    answer: z.string().trim().max(4000, "Answer exceeds maximum length.").optional(),
  })
  .superRefine((data, ctx) => {
    if (data.action === "answer" && (!data.answer || data.answer.length === 0)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["answer"],
        message: "Please provide an answer before submitting.",
      });
    }
  });

export type InterviewRequestInput = z.infer<typeof InterviewRequestSchema>;

export interface InterviewOfficialOutcome {
  attemptId: string;
  scorePct: number;
  passed: boolean;
  cutoffPct: number;
  updatedStatus: string;
  rejectionReason: string | null;
  completedAt: string;
}

export interface CompletedInterviewResult {
  sessionId: string;
  targetRole: string;
  transcript: TranscriptMessage[];
  evaluation: InterviewEvaluation;
  officialOutcome: InterviewOfficialOutcome | null;
  createdAt: string;
}

export const PRACTICE_CUSTOM_ROLES: Array<{
  title: string;
  skills: string[];
}> = [
  {
    title: "Backend & Distributed Systems Intern",
    skills: ["PostgreSQL", "SQL", "REST APIs", "Docker", "Python"],
  },
  {
    title: "Full-Stack TypeScript & Next.js Intern",
    skills: ["TypeScript", "Next.js", "React", "PostgreSQL", "Git"],
  },
  {
    title: "Applied AI & LLM Engineering Intern",
    skills: ["Python", "Machine Learning", "SQL", "Docker", "REST APIs"],
  },
  {
    title: "Cloud & DevOps Reliability Intern",
    skills: ["Docker", "AWS", "Linux", "Git", "CI/CD"],
  },
];
