import { randomUUID } from "crypto";
import { GoogleGenAI, Type } from "@google/genai";
import { NextResponse } from "next/server";
import { getActiveSession } from "@/lib/auth/session";
import { createTraceEvent } from "@/lib/inspector/trace";
import { createAdminClient } from "@/lib/supabase/admin";
import { validatePdfBuffer } from "@/lib/uploads/validateFile";
import type { DbTraceEvent } from "@/types/inspector";

type IntegrityFlag = "Authentic" | "AI_Assisted" | "High_AI_Risk";

interface GeminiResumeScanOutput {
  ai_probability: number;
  integrity_flag: IntegrityFlag;
  signals: string[];
}

function normalizeIntegrityFlag(
  rawFlag: unknown,
  aiProbability: number
): IntegrityFlag {
  if (
    rawFlag === "Authentic" ||
    rawFlag === "AI_Assisted" ||
    rawFlag === "High_AI_Risk"
  ) {
    return rawFlag;
  }
  if (aiProbability >= 70) return "High_AI_Risk";
  if (aiProbability >= 35) return "AI_Assisted";
  return "Authentic";
}

function normalizeScanOutput(raw: unknown): GeminiResumeScanOutput {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
    throw new Error("Gemini returned an invalid JSON structure.");
  }

  const rec = raw as Record<string, unknown>;
  const numericProb = Number(rec.ai_probability);
  if (Number.isNaN(numericProb)) {
    throw new Error("Gemini response missing numeric ai_probability.");
  }

  const ai_probability = Math.max(0, Math.min(100, Math.round(numericProb)));
  const integrity_flag = normalizeIntegrityFlag(
    rec.integrity_flag,
    ai_probability
  );

  const rawSignals = Array.isArray(rec.signals)
    ? rec.signals
        .filter((s): s is string => typeof s === "string" && s.trim().length > 0)
        .map((s) => s.trim())
    : [];

  if (rawSignals.length === 0) {
    throw new Error("Gemini response missing stylometric signals.");
  }

  const signals = rawSignals.slice(0, 3);
  while (signals.length < 3) {
    signals.push("Stylometric variance evaluated across resume sections");
  }

  return { ai_probability, integrity_flag, signals };
}

export async function POST(request: Request) {
  const dbTrace: DbTraceEvent[] = [];

  try {
    const session = await getActiveSession();
    if (!session || session.role !== "student") {
      return NextResponse.json(
        {
          ok: false,
          error: "Student session required to scan a resume.",
          dbTrace,
        },
        { status: 401 }
      );
    }

    const geminiApiKey = process.env.GEMINI_API_KEY;
    if (!geminiApiKey) {
      return NextResponse.json(
        { ok: false, error: "GEMINI_API_KEY is not configured.", dbTrace },
        { status: 500 }
      );
    }

    const formData = await request.formData();
    const fileEntry = formData.get("file");

    if (!(fileEntry instanceof File)) {
      return NextResponse.json(
        { ok: false, error: "Please attach a PDF resume file.", dbTrace },
        { status: 400 }
      );
    }

    const buffer = Buffer.from(await fileEntry.arrayBuffer());
    const validated = validatePdfBuffer(buffer);

    const studentId = session.userId;
    const storagePath = `${studentId}/${Date.now()}-${randomUUID()}.${validated.ext}`;
    const admin = createAdminClient();

    const { error: uploadError } = await admin.storage
      .from("resumes")
      .upload(storagePath, buffer, {
        contentType: validated.mimeType,
        upsert: false,
      });

    if (uploadError) {
      return NextResponse.json(
        {
          ok: false,
          error: `Storage upload failed: ${uploadError.message}`,
          dbTrace,
        },
        { status: 500 }
      );
    }

    const {
      data: { publicUrl: fileUrl },
    } = admin.storage.from("resumes").getPublicUrl(storagePath);

    const { error: studentUpdateErr } = await admin
      .from("students")
      .update({ resume_url: fileUrl })
      .eq("student_id", studentId);

    if (studentUpdateErr) {
      return NextResponse.json(
        {
          ok: false,
          error: `Failed to update student resume URL: ${studentUpdateErr.message}`,
          dbTrace,
        },
        { status: 500 }
      );
    }

    dbTrace.push(
      createTraceEvent(
        "TABLE",
        "students",
        "UPDATE",
        "Saved uploaded PDF URL to students.resume_url",
        `bucket=resumes`
      )
    );

    const ai = new GoogleGenAI({ apiKey: geminiApiKey });
    const response = await ai.models.generateContent({
      model: "gemini-3.5-flash-lite",
      contents: [
        {
          role: "user",
          parts: [
            {
              inlineData: {
                data: buffer.toString("base64"),
                mimeType: "application/pdf",
              },
            },
            {
              text: [
                "You are an academic & recruitment integrity analyst evaluating a student resume PDF for signs of LLM/AI-generated writing.",
                "Inspect phrasing, specificity of project metrics, repetition, sentence cadence, and generic buzzwords.",
                "Return strict JSON with:",
                "- ai_probability: integer 0-100 representing likelihood the text was AI-generated.",
                "- integrity_flag: one of 'Authentic' (0-34), 'AI_Assisted' (35-69), or 'High_AI_Risk' (70-100).",
                "- signals: exactly 3 concise, concrete stylometric observations grounded in the resume.",
              ].join("\n"),
            },
          ],
        },
      ],
      config: {
        temperature: 0.2,
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            ai_probability: {
              type: Type.INTEGER,
              description:
                "Likelihood (0 to 100) that the resume content was generated by an AI language model.",
            },
            integrity_flag: {
              type: Type.STRING,
              enum: ["Authentic", "AI_Assisted", "High_AI_Risk"],
              description:
                "Classification bucket based on stylometric AI indicators.",
            },
            signals: {
              type: Type.ARRAY,
              items: {
                type: Type.STRING,
                description:
                  "A concrete stylometric signal observed in the resume.",
              },
              minItems: 3,
              maxItems: 3,
              description:
                "Exactly 3 concrete stylometric observations explaining the score.",
            },
          },
          required: ["ai_probability", "integrity_flag", "signals"],
        },
      },
    });

    const rawText = response.text;
    if (!rawText) {
      return NextResponse.json(
        {
          ok: false,
          error: "Gemini returned an empty response during resume scan.",
          dbTrace,
        },
        { status: 502 }
      );
    }

    const parsed = normalizeScanOutput(JSON.parse(rawText));

    const { data: insertedScan, error: scanError } = await admin
      .from("resume_scans")
      .insert({
        student_id: studentId,
        file_url: fileUrl,
        ai_probability: parsed.ai_probability,
        integrity_flag: parsed.integrity_flag,
        signals: parsed.signals,
      })
      .select("*")
      .single();

    if (scanError || !insertedScan) {
      return NextResponse.json(
        {
          ok: false,
          error: scanError?.message ?? "Failed to save resume scan.",
          dbTrace,
        },
        { status: 500 }
      );
    }

    dbTrace.push(
      createTraceEvent(
        "TABLE",
        "resume_scans",
        "INSERT",
        `Saved Gemini 3.5 Flash-Lite scan: ${insertedScan.ai_probability}% (${insertedScan.integrity_flag})`,
        `scan_id=${insertedScan.scan_id}`
      ),
      createTraceEvent(
        "VIEW",
        "v_student_internship_feed",
        "REFRESH",
        "Updated latest_resume_ai_score for strict_ai_rejection cutoffs"
      )
    );

    return NextResponse.json({
      ok: true,
      scan: insertedScan,
      dbTrace,
    });
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Failed to process resume scan.";
    return NextResponse.json(
      { ok: false, error: message, dbTrace },
      { status: 400 }
    );
  }
}
