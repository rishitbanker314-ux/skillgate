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
    <section className="rounded-2xl border border-[#ded3c2] bg-[#fbf8f2] p-6 shadow-2xs">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex items-center gap-3">
          <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#f3ead8] text-[#8c6223]">
            <Award className="h-5 w-5" />
          </span>
          <div>
            <h2 className="font-serif text-lg font-medium text-[#2c241f]">
              Certifications Upload &amp; Skill Verification
            </h2>
            <p className="text-xs text-[#756b60]">
              Upload proof to the{" "}
              <code className="font-mono">certificates</code> bucket. Admin
              approval triggers automatic skill verification (+10% match boost).
            </p>
          </div>
        </div>

        <span className="rounded-full border border-[#ded3c2] bg-[#eee6d7] px-2.5 py-0.5 font-mono text-[11px] text-[#756b60]">
          {certifications.length} uploaded
        </span>
      </div>

      <form onSubmit={handleSubmit} className="mt-5 space-y-4">
        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <label
              htmlFor="cert-skill-id"
              className="mb-1 block text-xs font-medium text-[#756b60]"
            >
              Skill to Verify
            </label>
            <select
              id="cert-skill-id"
              required
              value={skillId}
              onChange={(e) => setSkillId(e.target.value)}
              className="w-full rounded-xl border border-[#ded3c2] bg-[#f7f1e8]/70 px-3 py-2 text-sm text-[#2c241f] outline-none focus:border-[#b9572d]"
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
              className="mb-1 block text-xs font-medium text-[#756b60]"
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
              className="w-full rounded-xl border border-[#ded3c2] bg-[#f7f1e8]/70 px-3 py-2 text-sm text-[#2c241f] outline-none focus:border-[#b9572d]"
            />
          </div>

          <div>
            <label
              htmlFor="cert-issuer"
              className="mb-1 block text-xs font-medium text-[#756b60]"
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
              className="w-full rounded-xl border border-[#ded3c2] bg-[#f7f1e8]/70 px-3 py-2 text-sm text-[#2c241f] outline-none focus:border-[#b9572d]"
            />
          </div>

          <div>
            <label
              htmlFor="cert-credential-url"
              className="mb-1 block text-xs font-medium text-[#756b60]"
            >
              Credential URL (optional)
            </label>
            <input
              id="cert-credential-url"
              type="url"
              value={credentialUrl}
              onChange={(e) => setCredentialUrl(e.target.value)}
              placeholder="https://coursera.org/verify/..."
              className="w-full rounded-xl border border-[#ded3c2] bg-[#f7f1e8]/70 px-3 py-2 text-sm text-[#2c241f] outline-none focus:border-[#b9572d]"
            />
          </div>
        </div>

        <div>
          <label
            htmlFor="cert-file"
            className="mb-1 block text-xs font-medium text-[#756b60]"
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
            className="block w-full cursor-pointer rounded-xl border border-[#ded3c2] bg-[#f7f1e8] px-3 py-2 text-xs text-[#756b60] file:mr-3 file:cursor-pointer file:rounded-lg file:border-0 file:bg-[#2c241f] file:px-3 file:py-1.5 file:text-xs file:font-semibold file:text-[#fbf8f2] hover:file:bg-[#40352e]"
          />
        </div>

        {feedback && (
          <p
            className={`rounded-xl border px-3 py-2 text-xs ${
              feedback.type === "err"
                ? "border-[#dfc0b2] bg-[#f6e4dc] text-[#93401f]"
                : "border-[#c2c8a3] bg-[#d9ddc2]/60 text-[#535931]"
            }`}
          >
            {feedback.text}
          </p>
        )}

        <button
          type="submit"
          disabled={isUploading}
          className="inline-flex cursor-pointer items-center gap-2 rounded-xl bg-[#b9572d] px-4 py-2 text-xs font-semibold text-[#fbf8f2] transition hover:bg-[#93401f] disabled:opacity-50"
        >
          {isUploading ? (
            <Loader2 className="h-3.5 w-3.5 animate-spin" />
          ) : (
            <FileUp className="h-3.5 w-3.5" />
          )}
          <span>Upload Certificate</span>
        </button>
      </form>

      <div className="mt-6 border-t border-[#ded3c2] pt-5">
        <h3 className="text-xs font-semibold tracking-wider text-[#756b60] uppercase">
          Uploaded Certificates
        </h3>

        {certifications.length === 0 ? (
          <p className="mt-3 rounded-xl border border-dashed border-[#ded3c2] px-4 py-6 text-center text-xs text-[#756b60]">
            No certifications uploaded yet.
          </p>
        ) : (
          <div className="mt-3 space-y-2.5">
            {certifications.map((cert) => {
              const badge = getCertificationStatusBadge(cert.verification_status);
              return (
                <div
                  key={cert.cert_id}
                  className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#ded3c2] bg-[#f7f1e8]/70 p-3.5"
                >
                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-sm font-semibold text-[#2c241f]">
                        {cert.title}
                      </span>
                      <StatusPill label={badge.label} tone={badge.tone} />
                    </div>
                    <p className="text-xs text-[#756b60]">
                      <span className="font-medium text-[#2c241f]">
                        {cert.issuer}
                      </span>{" "}
                      • Skill:{" "}
                      <span className="inline-flex items-center gap-1 font-medium text-[#2c241f]">
                        <ShieldCheck className="h-3 w-3 text-[#737843]" />
                        {cert.skill_name}
                      </span>
                    </p>
                  </div>

                  <div className="flex items-center gap-2 text-xs">
                    <a
                      href={cert.file_url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 rounded-xl border border-[#ded3c2] bg-[#fbf8f2] px-2.5 py-1 font-medium text-[#2c241f] transition hover:bg-[#eee6d7]"
                    >
                      <span>File</span>
                      <ExternalLink className="h-3 w-3" />
                    </a>
                    {cert.credential_url && (
                      <a
                        href={cert.credential_url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 rounded-xl border border-[#ded3c2] bg-[#fbf8f2] px-2.5 py-1 font-medium text-[#2c241f] transition hover:bg-[#eee6d7]"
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
