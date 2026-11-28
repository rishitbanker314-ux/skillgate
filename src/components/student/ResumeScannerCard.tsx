"use client";

import { useRouter } from "next/navigation";
import { useRef, useState, type FormEvent } from "react";
import {
  ExternalLink,
  FileSearch,
  FileText,
  Loader2,
  ShieldAlert,
  Sparkles,
} from "lucide-react";
import { useSqlInspector } from "@/components/inspector/SqlInspectorProvider";
import {
  getResumeIntegrityBadge,
  StatusPill,
} from "@/components/student/StatusBadge";
import type { Json, ResumeScanRow } from "@/types/database";
import type { DbTraceEvent } from "@/types/inspector";

function parseSignals(raw: Json): string[] {
  if (!Array.isArray(raw)) return [];
  return raw.filter((item): item is string => typeof item === "string");
}

function getScoreBarClass(prob: number): string {
  if (prob >= 70) return "bg-red-500";
  if (prob >= 35) return "bg-amber-500";
  return "bg-emerald-500";
}

export function ResumeScannerCard({
  initialScans,
  currentResumeUrl,
}: {
  initialScans: ResumeScanRow[];
  currentResumeUrl: string | null;
}) {
  const router = useRouter();
  const { logEvents } = useSqlInspector();
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [latestScan, setLatestScan] = useState<ResumeScanRow | null>(
    initialScans[0] ?? null
  );
  const [isScanning, setIsScanning] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleScanSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setError(null);

    if (!selectedFile) {
      setError("Please select a PDF resume to scan.");
      return;
    }

    setIsScanning(true);
    try {
      const formData = new FormData();
      formData.set("file", selectedFile);

      const response = await fetch("/api/resume-scan", {
        method: "POST",
        body: formData,
      });

      const payload = (await response.json()) as {
        ok?: boolean;
        scan?: ResumeScanRow;
        error?: string;
        dbTrace?: DbTraceEvent[];
      };

      if (payload.dbTrace) {
        logEvents(payload.dbTrace);
      }

      if (!response.ok || !payload.ok || !payload.scan) {
        setError(payload.error ?? "Resume scan failed.");
        return;
      }

      setLatestScan(payload.scan);
      setSelectedFile(null);
      if (fileInputRef.current) {
        fileInputRef.current.value = "";
      }
      router.refresh();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Network error during scan."
      );
    } finally {
      setIsScanning(false);
    }
  };

  const activeScan = latestScan;
  const signals = activeScan ? parseSignals(activeScan.signals) : [];
  const integrityBadge = activeScan
    ? getResumeIntegrityBadge(activeScan.integrity_flag)
    : null;

  return (
    <section className="rounded-2xl border border-zinc-200 bg-white p-6 shadow-sm dark:border-zinc-800 dark:bg-zinc-900/60">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex items-center gap-3">
          <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-sky-500/10 text-sky-600 dark:text-sky-400">
            <FileSearch className="h-5 w-5" />
          </span>
          <div>
            <h2 className="text-base font-semibold text-zinc-900 dark:text-zinc-100">
              Resume Upload &amp; AI Integrity Detector
            </h2>
            <p className="text-xs text-zinc-500 dark:text-zinc-400">
              Uploads PDF to Supabase <code className="font-mono">resumes</code>{" "}
              bucket and analyzes stylometry via Gemini{" "}
              <code className="font-mono">gemini-3.5-flash-lite</code>.
            </p>
          </div>
        </div>

        {(activeScan?.file_url || currentResumeUrl) && (
          <a
            href={activeScan?.file_url ?? currentResumeUrl ?? "#"}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 rounded-lg border border-zinc-300 bg-zinc-50 px-3 py-1.5 text-xs font-medium text-zinc-700 transition hover:bg-zinc-100 dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-300 dark:hover:bg-zinc-800"
          >
            <FileText className="h-3.5 w-3.5" />
            <span>Current PDF</span>
            <ExternalLink className="h-3 w-3" />
          </a>
        )}
      </div>

      <form onSubmit={handleScanSubmit} className="mt-5 space-y-4">
        <div>
          <label
            htmlFor="resume-pdf-input"
            className="mb-1 block text-xs font-medium text-zinc-700 dark:text-zinc-300"
          >
            Resume PDF (Max 5 MB)
          </label>
          <input
            ref={fileInputRef}
            id="resume-pdf-input"
            type="file"
            accept="application/pdf,.pdf"
            required
            onChange={(e) => setSelectedFile(e.target.files?.[0] ?? null)}
            className="block w-full cursor-pointer rounded-lg border border-zinc-300 bg-zinc-50 px-3 py-2 text-xs text-zinc-700 file:mr-3 file:cursor-pointer file:rounded-md file:border-0 file:bg-zinc-900 file:px-3 file:py-1.5 file:text-xs file:font-semibold file:text-white hover:file:bg-zinc-800 dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-300 dark:file:bg-zinc-100 dark:file:text-zinc-900"
          />
        </div>

        {error && (
          <div className="flex items-center gap-2 rounded-lg border border-red-300 bg-red-50 px-3 py-2 text-xs text-red-700 dark:border-red-900/60 dark:bg-red-950/50 dark:text-red-300">
            <ShieldAlert className="h-4 w-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        <button
          type="submit"
          disabled={isScanning}
          className="inline-flex cursor-pointer items-center gap-2 rounded-lg bg-sky-600 px-4 py-2 text-xs font-semibold text-white transition hover:bg-sky-700 disabled:opacity-50"
        >
          {isScanning ? (
            <Loader2 className="h-3.5 w-3.5 animate-spin" />
          ) : (
            <Sparkles className="h-3.5 w-3.5" />
          )}
          <span>{isScanning ? "Scanning with Gemini..." : "Upload & Scan Resume"}</span>
        </button>
      </form>

      <div className="mt-6 border-t border-zinc-200 pt-5 dark:border-zinc-800">
        {!activeScan ? (
          <p className="rounded-xl border border-dashed border-zinc-300 px-4 py-6 text-center text-xs text-zinc-500 dark:border-zinc-700 dark:text-zinc-400">
            No resume AI scan recorded yet. Upload a PDF above to generate an
            authenticity report.
          </p>
        ) : (
          <div className="rounded-xl border border-zinc-200 bg-zinc-50/80 p-4 dark:border-zinc-800 dark:bg-zinc-950/70">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <p className="text-[11px] font-medium uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
                  Latest Resume Integrity Scan
                </p>
                <div className="mt-1 flex items-baseline gap-2.5">
                  <span className="font-mono text-2xl font-bold text-zinc-900 dark:text-zinc-100">
                    {activeScan.ai_probability}%
                  </span>
                  <span className="text-xs text-zinc-500 dark:text-zinc-400">
                    AI-Generation Likelihood
                  </span>
                </div>
              </div>

              {integrityBadge && (
                <StatusPill
                  label={integrityBadge.label}
                  tone={integrityBadge.tone}
                />
              )}
            </div>

            <div className="mt-3 h-2 w-full overflow-hidden rounded-full bg-zinc-200 dark:bg-zinc-800">
              <div
                className={`h-full transition-all duration-300 ${getScoreBarClass(
                  activeScan.ai_probability
                )}`}
                style={{ width: `${activeScan.ai_probability}%` }}
              />
            </div>

            <div className="mt-4">
              <p className="text-xs font-semibold text-zinc-800 dark:text-zinc-200">
                Stylometric Signals
              </p>
              <ul className="mt-2 space-y-1.5">
                {signals.map((signal, idx) => (
                  <li
                    key={`${activeScan.scan_id}-${idx}`}
                    className="flex items-start gap-2 text-xs text-zinc-600 dark:text-zinc-300"
                  >
                    <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-sky-500" />
                    <span>{signal}</span>
                  </li>
                ))}
              </ul>
            </div>

            <p className="mt-3 text-right font-mono text-[11px] text-zinc-400">
              Scanned {new Date(activeScan.scanned_at).toLocaleString()}
            </p>
          </div>
        )}
      </div>
    </section>
  );
}
