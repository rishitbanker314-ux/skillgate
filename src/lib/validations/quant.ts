import { z } from "zod";

export const QUANT_DURATION_SECONDS = 600;
export const QUANT_QUESTION_LIMIT = 10;

export const PostgresUuidSchema = z
  .string()
  .regex(
    /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i,
    "Invalid application ID."
  );

export const QuantSubmissionSchema = z.object({
  applicationId: PostgresUuidSchema,
  answers: z
    .record(
      z.string().regex(/^\d+$/, "Question ID keys must be positive integers."),
      z.number().int().min(0).max(10)
    )
    .default({}),
  timedOut: z.boolean().optional().default(false),
  elapsedSeconds: z.number().int().min(0).max(3600).optional(),
});

export type QuantSubmissionInput = z.infer<typeof QuantSubmissionSchema>;

export const QuantOptionsSchema = z.array(z.string()).min(2);

export const QuantAnswerSchema = z.object({
  correct_index: z.number().int().nonnegative(),
  explanation: z.string().optional().default(""),
});

export interface SanitizedQuantQuestion {
  question_id: number;
  topic: string;
  difficulty: string;
  prompt: string;
  options: string[];
}

export interface QuantQuestionFeedback {
  question_id: number;
  topic: string;
  difficulty: string;
  prompt: string;
  options: string[];
  selected_index: number | null;
  correct_index: number;
  is_correct: boolean;
  explanation: string;
}

export interface QuantResultSummary {
  attemptId: string;
  scorePct: number;
  passed: boolean;
  cutoffPct: number;
  correctCount: number;
  totalQuestions: number;
  updatedStatus: string;
  rejectionReason: string | null;
  completedAt: string;
  timedOut: boolean;
  feedback: QuantQuestionFeedback[];
}
