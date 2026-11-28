"use client";

import { useRouter } from "next/navigation";
import { useRef, useState, useTransition, type FormEvent } from "react";
import {
  Award,
  ExternalLink,
  FileUp,
  Loader2,
  ShieldCheck,
} from "lucide-react";
import { uploadCertificationAction } from "@/app/actions/student";
import { useSqlInspector } from "@/components/inspector/SqlInspectorProvider";
import {
  getCertificationStatusBadge,
  StatusPill,
} from "@/components/student/StatusBadge";
import type { StudentCertificationWithMeta } from "@/lib/student/data";
import type { SkillRow } from "@/types/database";

export function CertificationsCard({
  masterSkills,
  certifications,
}: {
  masterSkills: SkillRow[];
  certifications: StudentCertificationWithMeta[];
}) {
  const router = useRouter();
  const { logEvents } = useSqlInspector();
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [skillId, setSkillId] = useState<string>(
    masterSkills[0] ? String(masterSkills[0].skill_id) : ""
  );
  const [title, setTitle] = useState("");
  const [issuer, setIssuer] = useState("");
  const [credentialUrl, setCredentialUrl] = useState("");
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [feedback, setFeedback] = useState<{
    type: "ok" | "err";
    text: string;
  } | null>(null);
  const [isUploading, startUploading] = useTransition();

  const handleSubmit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setFeedback(null);

    if (!selectedFile) {
      setFeedback({
        type: "err",
        text: "Please select a PDF or image certificate file to upload.",
      });
      return;
    }

    const formData = new FormData();
    formData.set("skill_id", skillId);
    formData.set("title", title);
    formData.set("issuer", issuer);
    formData.set("credential_url", credentialUrl);
    formData.set("file", selectedFile);

    startUploading(async () => {
      const res = await uploadCertificationAction(formData);
      logEvents(res.dbTrace);

      if (!res.ok) {
        setFeedback({
          type: "err",
          text: res.error ?? "Failed to upload certification.",
        });
        return;
      }

      setTitle("");
      setIssuer("");
      setCredentialUrl("");
      setSelectedFile(null);
      if (fileInputRef.current) {
        fileInputRef.current.value = "";
      }
      setFeedback({
        type: "ok",
        text: "Certificate uploaded to Supabase Storage and queued for Placement Admin verification.",
      });
      router.refresh();
    });
  };

  return (
    <section className="rounded-2xl border border-zinc-200 bg-white p-6 shadow-sm dark:border-zinc-800 dark:bg-zinc-900/60">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex items-center gap-3">
          <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-amber-500/10 text-amber-600 dark:text-amber-400">
            <Award className="h-5 w-5" />
          </span>
          <div>
            <h2 className="text-base font-semibold text-zinc-900 dark:text-zinc-100">
              Certifications Upload &amp; Skill Verification
            </h2>
            <p className="text-xs text-zinc-500 dark:text-zinc-400">
              Upload proof to the{" "}
              <code className="font-mono">certificates</code> bucket. Admin
              approval triggers automatic skill verification (+10% match boost).
            </p>
          </div>
        </div>

        <span className="rounded-full border border-zinc-200 bg-zinc-50 px-2.5 py-0.5 font-mono text-[11px] text-zinc-600 dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-300">
          {certifications.length} uploaded
        </span>
      </div>

      <form onSubmit={handleSubmit} className="mt-5 space-y-4">
        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <label
              htmlFor="cert-skill-id"
              className="mb-1 block text-xs font-medium text-zinc-700 dark:text-zinc-300"
            >
              Skill to Verify
            </label>
            <select
              id="cert-skill-id"
              required
              value={skillId}
              onChange={(e) => setSkillId(e.target.value)}
              className="w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm text-zinc-900 outline-none focus:border-zinc-900 dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100 dark:focus:border-zinc-400"
            >
              {masterSkills.map((skill) => (
                <option key={skill.skill_id} value={skill.skill_id}>
                  {skill.skill_name} ({skill.category})
                </option>
              ))}
            </select>
          </div>

          <div>
            <label
              htmlFor="cert-title"
              className="mb-1 block text-xs font-medium text-zinc-700 dark:text-zinc-300"
            >
              Certificate Title
            </label>
            <input
              id="cert-title"
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="PostgreSQL Database Administration"
              className="w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm text-zinc-900 outline-none focus:border-zinc-900 dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100 dark:focus:border-zinc-400"
            />
          </div>

          <div>
            <label
              htmlFor="cert-issuer"
              className="mb-1 block text-xs font-medium text-zinc-700 dark:text-zinc-300"
            >
              Issuer
            </label>
            <input
              id="cert-issuer"
              type="text"
              required
              value={issuer}
              onChange={(e) => setIssuer(e.target.value)}
              placeholder="Coursera / AWS / Meta"
              className="w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm text-zinc-900 outline-none focus:border-zinc-900 dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100 dark:focus:border-zinc-400"
            />
          </div>

          <div>
            <label
              htmlFor="cert-credential-url"
              className="mb-1 block text-xs font-medium text-zinc-700 dark:text-zinc-300"
            >
              Credential URL (optional)
            </label>
            <input
              id="cert-credential-url"
              type="url"
              value={credentialUrl}
              onChange={(e) => setCredentialUrl(e.target.value)}
              placeholder="https://coursera.org/verify/..."
              className="w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm text-zinc-900 outline-none focus:border-zinc-900 dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100 dark:focus:border-zinc-400"
            />
          </div>
        </div>

        <div>
          <label
            htmlFor="cert-file"
            className="mb-1 block text-xs font-medium text-zinc-700 dark:text-zinc-300"
          >
            Certificate File (PDF, PNG, JPEG, or WebP • Max 5 MB)
          </label>
          <input
            ref={fileInputRef}
            id="cert-file"
            type="file"
            accept=".pdf,.png,.jpg,.jpeg,.webp"
            required
            onChange={(e) => setSelectedFile(e.target.files?.[0] ?? null)}
            className="block w-full cursor-pointer rounded-lg border border-zinc-300 bg-zinc-50 px-3 py-2 text-xs text-zinc-700 file:mr-3 file:cursor-pointer file:rounded-md file:border-0 file:bg-zinc-900 file:px-3 file:py-1.5 file:text-xs file:font-semibold file:text-white hover:file:bg-zinc-800 dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-300 dark:file:bg-zinc-100 dark:file:text-zinc-900"
          />
        </div>

        {feedback && (
          <p
            className={`rounded-lg border px-3 py-2 text-xs ${
              feedback.type === "err"
                ? "border-red-300 bg-red-50 text-red-700 dark:border-red-900/60 dark:bg-red-950/50 dark:text-red-300"
                : "border-emerald-300 bg-emerald-50 text-emerald-700 dark:border-emerald-900/60 dark:bg-emerald-950/50 dark:text-emerald-300"
            }`}
          >
            {feedback.text}
          </p>
        )}

        <button
          type="submit"
          disabled={isUploading}
          className="inline-flex cursor-pointer items-center gap-2 rounded-lg bg-zinc-900 px-4 py-2 text-xs font-semibold text-white transition hover:bg-zinc-800 disabled:opacity-50 dark:bg-zinc-100 dark:text-zinc-900 dark:hover:bg-zinc-200"
        >
          {isUploading ? (
            <Loader2 className="h-3.5 w-3.5 animate-spin" />
          ) : (
            <FileUp className="h-3.5 w-3.5" />
          )}
          <span>Upload Certificate</span>
        </button>
      </form>

      <div className="mt-6 border-t border-zinc-200 pt-5 dark:border-zinc-800">
        <h3 className="text-xs font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
          Uploaded Certificates
        </h3>

        {certifications.length === 0 ? (
          <p className="mt-3 rounded-xl border border-dashed border-zinc-300 px-4 py-6 text-center text-xs text-zinc-500 dark:border-zinc-700 dark:text-zinc-400">
            No certifications uploaded yet.
          </p>
        ) : (
          <div className="mt-3 space-y-2.5">
            {certifications.map((cert) => {
              const badge = getCertificationStatusBadge(cert.verification_status);
              return (
                <div
                  key={cert.cert_id}
                  className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-zinc-200 bg-zinc-50/70 p-3.5 dark:border-zinc-800 dark:bg-zinc-950/60"
                >
                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
                        {cert.title}
                      </span>
                      <StatusPill label={badge.label} tone={badge.tone} />
                    </div>
                    <p className="text-xs text-zinc-600 dark:text-zinc-400">
                      <span className="font-medium text-zinc-800 dark:text-zinc-200">
                        {cert.issuer}
                      </span>{" "}
                      • Skill:{" "}
                      <span className="inline-flex items-center gap-1 font-medium text-zinc-800 dark:text-zinc-200">
                        <ShieldCheck className="h-3 w-3 text-emerald-600 dark:text-emerald-400" />
                        {cert.skill_name}
                      </span>
                    </p>
                  </div>

                  <div className="flex items-center gap-2 text-xs">
                    <a
                      href={cert.file_url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 rounded-md border border-zinc-300 bg-white px-2.5 py-1 font-medium text-zinc-700 transition hover:bg-zinc-100 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-300 dark:hover:bg-zinc-800"
                    >
                      <span>File</span>
                      <ExternalLink className="h-3 w-3" />
                    </a>
                    {cert.credential_url && (
                      <a
                        href={cert.credential_url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 rounded-md border border-zinc-300 bg-white px-2.5 py-1 font-medium text-zinc-700 transition hover:bg-zinc-100 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-300 dark:hover:bg-zinc-800"
                      >
                        <span>Verify Link</span>
                        <ExternalLink className="h-3 w-3" />
                      </a>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </section>
  );
}
