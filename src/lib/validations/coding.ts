import { z } from "zod";
import { PostgresUuidSchema } from "@/lib/validations/quant";

export const CodingLanguageSchema = z.enum(["python", "javascript", "cpp"]);
export type CodingLanguage = z.infer<typeof CodingLanguageSchema>;

export const CODING_LANGUAGE_META: Record<
  CodingLanguage,
  { label: string; monacoLang: string; pistonLang: string; badge: string }
> = {
  python: {
    label: "Python 3",
    monacoLang: "python",
    pistonLang: "python",
    badge: "Python 3.14",
  },
  javascript: {
    label: "JavaScript (Node)",
    monacoLang: "javascript",
    pistonLang: "javascript",
    badge: "Node 24",
  },
  cpp: {
    label: "C++ 17/20",
    monacoLang: "cpp",
    pistonLang: "cpp",
    badge: "GCC C++ 15",
  },
};

export const CodingStarterSchema = z.object({
  python: z.string(),
  javascript: z.string(),
  cpp: z.string(),
});

export const CodingTestCaseSchema = z.object({
  stdin: z.string(),
  expected: z.string(),
});

export const CodingTestBundleSchema = z.object({
  sample: z.array(CodingTestCaseSchema).min(1),
  hidden: z.array(CodingTestCaseSchema).default([]),
});

export const CodingRequestSchema = z.object({
  applicationId: PostgresUuidSchema,
  questionId: z.number().int().positive(),
  language: CodingLanguageSchema,
  code: z
    .string()
    .trim()
    .min(1, "Please write solution code before executing.")
    .max(50000, "Submitted source code exceeds maximum allowed length."),
  mode: z.enum(["sample", "submit"]),
});

export type CodingRequestInput = z.infer<typeof CodingRequestSchema>;

export interface SanitizedCodingProblem {
  question_id: number;
  topic: string;
  difficulty: string;
  prompt: string;
  starterCode: Record<CodingLanguage, string>;
  sampleCases: Array<{
    index: number;
    stdin: string;
    expected: string;
  }>;
  hiddenCount: number;
}

export interface TestCaseExecutionResult {
  index: number;
  visibility: "sample" | "hidden";
  passed: boolean;
  stdin?: string;
  expected?: string;
  actual?: string;
  stderr: string;
  compileError?: string;
  exitCode: number | null;
  runtimeMs: number | null;
}

export interface CodingSampleRunResult {
  mode: "sample";
  language: CodingLanguage;
  passedCount: number;
  totalCount: number;
  results: TestCaseExecutionResult[];
}

export interface CodingSubmitResult {
  mode: "submit";
  attemptId: string;
  questionId: number;
  language: CodingLanguage;
  scorePct: number;
  passed: boolean;
  cutoffPct: number;
  passedCount: number;
  totalCount: number;
  samplePassedCount: number;
  sampleTotalCount: number;
  hiddenPassedCount: number;
  hiddenTotalCount: number;
  updatedStatus: string;
  rejectionReason: string | null;
  completedAt: string;
  results: TestCaseExecutionResult[];
}
