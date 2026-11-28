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
  if (prob >= 70) return "bg-[#93401f]";
  if (prob >= 35) return "bg-[#b9572d]";
  return "bg-[#737843]";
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
    <section className="rounded-2xl border border-[#ded3c2] bg-[#fbf8f2] p-6 shadow-2xs">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex items-center gap-3">
          <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#dce5eb] text-[#455b6c]">
            <FileSearch className="h-5 w-5" />
          </span>
          <div>
            <h2 className="font-serif text-lg font-medium text-[#2c241f]">
              Resume Upload &amp; AI Integrity Detector
            </h2>
            <p className="text-xs text-[#756b60]">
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
            className="inline-flex items-center gap-1 rounded-xl border border-[#ded3c2] bg-[#eee6d7]/70 px-3 py-1.5 text-xs font-medium text-[#2c241f] transition hover:bg-[#e9dcc8]"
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
            className="mb-1 block text-xs font-medium text-[#756b60]"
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
            className="block w-full cursor-pointer rounded-xl border border-[#ded3c2] bg-[#f7f1e8] px-3 py-2 text-xs text-[#756b60] file:mr-3 file:cursor-pointer file:rounded-lg file:border-0 file:bg-[#2c241f] file:px-3 file:py-1.5 file:text-xs file:font-semibold file:text-[#fbf8f2] hover:file:bg-[#40352e]"
          />
        </div>

        {error && (
          <div className="flex items-center gap-2 rounded-xl border border-[#dfc0b2] bg-[#f6e4dc] px-3 py-2 text-xs text-[#93401f]">
            <ShieldAlert className="h-4 w-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        <button
          type="submit"
          disabled={isScanning}
          className="inline-flex cursor-pointer items-center gap-2 rounded-xl bg-[#b9572d] px-4 py-2 text-xs font-semibold text-[#fbf8f2] transition hover:bg-[#93401f] disabled:opacity-50"
        >
          {isScanning ? (
            <Loader2 className="h-3.5 w-3.5 animate-spin" />
          ) : (
            <Sparkles className="h-3.5 w-3.5" />
          )}
          <span>{isScanning ? "Scanning with Gemini..." : "Upload & Scan Resume"}</span>
        </button>
      </form>

      <div className="mt-6 border-t border-[#ded3c2] pt-5">
        {!activeScan ? (
          <p className="rounded-xl border border-dashed border-[#ded3c2] px-4 py-6 text-center text-xs text-[#756b60]">
            No resume AI scan recorded yet. Upload a PDF above to generate an
            authenticity report.
          </p>
        ) : (
          <div className="rounded-xl border border-[#ded3c2] bg-[#eee6d7]/55 p-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <p className="text-[11px] font-medium tracking-wider text-[#756b60] uppercase">
                  Latest Resume Integrity Scan
                </p>
                <div className="mt-1 flex items-baseline gap-2.5">
                  <span className="font-mono text-2xl font-bold text-[#2c241f]">
                    {activeScan.ai_probability}%
                  </span>
                  <span className="text-xs text-[#756b60]">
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

            <div className="mt-3 h-2 w-full overflow-hidden rounded-full bg-[#e9dcc8]">
              <div
                className={`h-full transition-all duration-300 ${getScoreBarClass(
                  activeScan.ai_probability
                )}`}
                style={{ width: `${activeScan.ai_probability}%` }}
              />
            </div>

            <div className="mt-4">
              <p className="text-xs font-semibold text-[#2c241f]">
                Stylometric Signals
              </p>
              <ul className="mt-2 space-y-1.5">
                {signals.map((signal, idx) => (
                  <li
                    key={`${activeScan.scan_id}-${idx}`}
                    className="flex items-start gap-2 text-xs text-[#756b60]"
                  >
                    <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-[#8298aa]" />
                    <span>{signal}</span>
                  </li>
                ))}
              </ul>
            </div>

            <p className="mt-3 text-right font-mono text-[11px] text-[#756b60]">
              Scanned {new Date(activeScan.scanned_at).toLocaleString()}
            </p>
          </div>
        )}
      </div>
    </section>
  );
}
