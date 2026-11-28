"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition, type FormEvent } from "react";
import { Loader2, Plus, PlusCircle, Trash2 } from "lucide-react";
import { createInternshipAction } from "@/app/actions/recruiter";
import { useSqlInspector } from "@/components/inspector/SqlInspectorProvider";
import type { InternshipMode, SkillRow } from "@/types/database";

const DEPARTMENTS = ["ICT", "CE", "IT", "CS", "EC"] as const;

interface SelectedSkillRule {
  skill_id: number;
  skill_name: string;
  is_mandatory: boolean;
  weight: number;
}

export function PostInternshipForm({
  masterSkills,
  onSuccess,
}: {
  masterSkills: SkillRow[];
  onSuccess?: () => void;
}) {
  const router = useRouter();
  const { logEvents } = useSqlInspector();

  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [stipend, setStipend] = useState("25000");
  const [mode, setMode] = useState<InternshipMode>("Hybrid");
  const [deadline, setDeadline] = useState("2027-06-30");

  const [minCgpa, setMinCgpa] = useState("7.0");
  const [maxBacklogs, setMaxBacklogs] = useState("0");
  const [minMatchThreshold, setMinMatchThreshold] = useState("40");
  const [allowedDepartments, setAllowedDepartments] = useState<string[]>([
    "ICT",
    "CE",
    "IT",
    "CS",
  ]);

  const [strictAiRejection, setStrictAiRejection] = useState(false);
  const [maxAiResumeScore, setMaxAiResumeScore] = useState("75");

  const [requireQuant, setRequireQuant] = useState(true);
  const [minQuantPct, setMinQuantPct] = useState("60");
  const [requireCoding, setRequireCoding] = useState(true);
  const [minCodingPct, setMinCodingPct] = useState("60");
  const [requireMock, setRequireMock] = useState(true);
  const [minMockScore, setMinMockScore] = useState("65");

  const [skillRules, setSkillRules] = useState<SelectedSkillRule[]>(() =>
    masterSkills.slice(0, 2).map((s, idx) => ({
      skill_id: s.skill_id,
      skill_name: s.skill_name,
      is_mandatory: idx === 0,
      weight: idx === 0 ? 10 : 7,
    }))
  );
  const [skillToAdd, setSkillToAdd] = useState<string>("");
  const [feedback, setFeedback] = useState<{
    type: "ok" | "err";
    text: string;
  } | null>(null);
  const [isSubmitting, startSubmitting] = useTransition();

  const remainingSkills = masterSkills.filter(
    (ms) => !skillRules.some((sr) => sr.skill_id === ms.skill_id)
  );
  const effectiveSkillToAdd = remainingSkills.some(
    (s) => String(s.skill_id) === skillToAdd
  )
    ? skillToAdd
    : remainingSkills[0]
      ? String(remainingSkills[0].skill_id)
      : "";

  const toggleDepartment = (dept: string) => {
    setAllowedDepartments((prev) =>
      prev.includes(dept) ? prev.filter((d) => d !== dept) : [...prev, dept]
    );
  };

  const handleAddSkillRule = () => {
    if (!effectiveSkillToAdd) return;
    const found = masterSkills.find(
      (s) => String(s.skill_id) === effectiveSkillToAdd
    );
    if (!found) return;
    setSkillRules((prev) => [
      ...prev,
      {
        skill_id: found.skill_id,
        skill_name: found.skill_name,
        is_mandatory: false,
        weight: 5,
      },
    ]);
  };

  const handleSubmit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setFeedback(null);

    startSubmitting(async () => {
      const res = await createInternshipAction({
        title,
        description,
        stipend: Number(stipend),
        mode,
        deadline,
        min_cgpa: Number(minCgpa),
        max_backlogs: Number(maxBacklogs),
        allowed_departments: allowedDepartments,
        min_match_threshold: Number(minMatchThreshold),
        strict_ai_rejection: strictAiRejection,
        max_ai_resume_score: Number(maxAiResumeScore),
        require_quant: requireQuant,
        min_quant_pct: Number(minQuantPct),
        require_coding: requireCoding,
        min_coding_pct: Number(minCodingPct),
        require_mock: requireMock,
        min_mock_score: Number(minMockScore),
        skills: skillRules.map((s) => ({
          skill_id: s.skill_id,
          is_mandatory: s.is_mandatory,
          weight: s.weight,
        })),
      });

      logEvents(res.dbTrace);

      if (!res.ok) {
        setFeedback({
          type: "err",
          text: res.error ?? "Failed to post internship.",
        });
        return;
      }

      setTitle("");
      setDescription("");
      setFeedback({
        type: "ok",
        text: "Internship posted and weighted skill rules saved to PostgreSQL.",
      });
      router.refresh();
      onSuccess?.();
    });
  };

  return (
    <form
      onSubmit={handleSubmit}
      className="flex flex-col gap-6 rounded-2xl border border-[#ded3c2] bg-[#fbf8f2] p-6 shadow-2xs"
    >
      <div>
        <h2 className="font-serif text-xl font-medium text-[#2c241f]">
          Post New Internship (Rule-Based Matching)
        </h2>
        <p className="mt-1 text-xs text-[#756b60]">
          Cutoffs, AI resume rules, round gates, and skill weights configured
          here are enforced automatically by PostgreSQL Views &amp; Triggers.
        </p>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="sm:col-span-2">
          <label
            htmlFor="post-title"
            className="mb-1 block text-xs font-medium text-[#756b60]"
          >
            Internship Title
          </label>
          <input
            id="post-title"
            type="text"
            required
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Backend & Distributed Systems Intern"
            className="w-full rounded-xl border border-[#ded3c2] bg-[#f7f1e8]/70 px-3 py-2 text-sm text-[#2c241f] outline-none focus:border-[#b9572d]"
          />
        </div>

        <div>
          <label
            htmlFor="post-stipend"
            className="mb-1 block text-xs font-medium text-[#756b60]"
          >
            Stipend (₹ / month)
          </label>
          <input
            id="post-stipend"
            type="number"
            min="0"
            value={stipend}
            onChange={(e) => setStipend(e.target.value)}
            className="w-full rounded-xl border border-[#ded3c2] bg-[#f7f1e8]/70 px-3 py-2 text-sm text-[#2c241f] outline-none focus:border-[#b9572d]"
          />
        </div>

        <div>
          <label
            htmlFor="post-mode"
            className="mb-1 block text-xs font-medium text-[#756b60]"
          >
            Work Mode
          </label>
          <select
            id="post-mode"
            value={mode}
            onChange={(e) => setMode(e.target.value as InternshipMode)}
            className="w-full rounded-xl border border-[#ded3c2] bg-[#f7f1e8]/70 px-3 py-2 text-sm text-[#2c241f] outline-none focus:border-[#b9572d]"
          >
            <option value="Hybrid">Hybrid</option>
            <option value="Remote">Remote</option>
            <option value="On-Site">On-Site</option>
          </select>
        </div>

        <div className="sm:col-span-3">
          <label
            htmlFor="post-desc"
            className="mb-1 block text-xs font-medium text-[#756b60]"
          >
            Role Description
          </label>
          <input
            id="post-desc"
            type="text"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Design PostgreSQL schemas, build REST APIs, and optimize queries."
            className="w-full rounded-xl border border-[#ded3c2] bg-[#f7f1e8]/70 px-3 py-2 text-sm text-[#2c241f] outline-none focus:border-[#b9572d]"
          />
        </div>

        <div>
          <label
            htmlFor="post-deadline"
            className="mb-1 block text-xs font-medium text-[#756b60]"
          >
            Application Deadline
          </label>
          <input
            id="post-deadline"
            type="date"
            required
            value={deadline}
            onChange={(e) => setDeadline(e.target.value)}
            className="w-full rounded-xl border border-[#ded3c2] bg-[#f7f1e8]/70 px-3 py-2 text-sm text-[#2c241f] outline-none focus:border-[#b9572d]"
          />
        </div>
      </div>

      <div className="grid gap-4 rounded-xl border border-[#ded3c2] bg-[#eee6d7]/55 p-4 sm:grid-cols-2 lg:grid-cols-4">
        <div>
          <label
            htmlFor="post-cgpa"
            className="mb-1 block text-xs font-medium text-[#756b60]"
          >
            Min CGPA
          </label>
          <input
            id="post-cgpa"
            type="number"
            step="0.1"
            min="0"
            max="10"
            value={minCgpa}
            onChange={(e) => setMinCgpa(e.target.value)}
            className="w-full rounded-xl border border-[#ded3c2] bg-[#fbf8f2] px-3 py-1.5 text-sm text-[#2c241f] outline-none focus:border-[#b9572d]"
          />
        </div>

        <div>
          <label
            htmlFor="post-backlogs"
            className="mb-1 block text-xs font-medium text-[#756b60]"
          >
            Max Backlogs
          </label>
          <input
            id="post-backlogs"
            type="number"
            min="0"
            max="20"
            value={maxBacklogs}
            onChange={(e) => setMaxBacklogs(e.target.value)}
            className="w-full rounded-xl border border-[#ded3c2] bg-[#fbf8f2] px-3 py-1.5 text-sm text-[#2c241f] outline-none focus:border-[#b9572d]"
          />
        </div>

        <div>
          <label
            htmlFor="post-match-threshold"
            className="mb-1 block text-xs font-medium text-[#756b60]"
          >
            Min Match Threshold (%)
          </label>
          <input
            id="post-match-threshold"
            type="number"
            min="0"
            max="100"
            value={minMatchThreshold}
            onChange={(e) => setMinMatchThreshold(e.target.value)}
            className="w-full rounded-xl border border-[#ded3c2] bg-[#fbf8f2] px-3 py-1.5 text-sm text-[#2c241f] outline-none focus:border-[#b9572d]"
          />
        </div>

        <div>
          <span className="mb-1 block text-xs font-medium text-[#756b60]">
            Allowed Departments
          </span>
          <div className="flex flex-wrap gap-1.5">
            {DEPARTMENTS.map((dept) => {
              const selected = allowedDepartments.includes(dept);
              return (
                <button
                  key={dept}
                  type="button"
                  onClick={() => toggleDepartment(dept)}
                  className={`cursor-pointer rounded-lg border px-2.5 py-1 text-xs font-semibold transition ${
                    selected
                      ? "border-[#b9572d] bg-[#b9572d] text-[#fbf8f2]"
                      : "border-[#ded3c2] bg-[#fbf8f2] text-[#756b60] hover:bg-[#e9dcc8]"
                  }`}
                >
                  {dept}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <div className="flex flex-col gap-3 rounded-xl border border-[#ded3c2] bg-[#eee6d7]/55 p-4">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-semibold text-[#2c241f]">
              AI Resume Integrity Gate
            </span>
            <label className="flex cursor-pointer items-center gap-2 text-xs font-medium text-[#2c241f]">
              <input
                type="checkbox"
                checked={strictAiRejection}
                onChange={(e) => setStrictAiRejection(e.target.checked)}
                className="h-4 w-4 cursor-pointer accent-[#93401f]"
              />
              <span>strict_ai_rejection</span>
            </label>
          </div>
          <div className="flex items-center gap-3">
            <label
              htmlFor="post-ai-cap"
              className="text-xs text-[#756b60]"
            >
              max_ai_resume_score (%)
            </label>
            <input
              id="post-ai-cap"
              type="number"
              min="0"
              max="100"
              value={maxAiResumeScore}
              onChange={(e) => setMaxAiResumeScore(e.target.value)}
              className="w-24 rounded-xl border border-[#ded3c2] bg-[#fbf8f2] px-2.5 py-1.5 text-sm text-[#2c241f]"
            />
          </div>
        </div>

        <div className="flex flex-col gap-2.5 rounded-xl border border-[#ded3c2] bg-[#eee6d7]/55 p-4">
          <span className="text-xs font-semibold text-[#2c241f]">
            Assessment Round Gates &amp; Cutoffs
          </span>

          <div className="grid gap-2 sm:grid-cols-3">
            <div className="rounded-xl border border-[#ded3c2] bg-[#fbf8f2] p-2.5">
              <label className="flex cursor-pointer items-center gap-1.5 text-xs font-medium text-[#2c241f]">
                <input
                  type="checkbox"
                  checked={requireQuant}
                  onChange={(e) => setRequireQuant(e.target.checked)}
                  className="h-3.5 w-3.5 cursor-pointer accent-[#737843]"
                />
                <span>Quant</span>
              </label>
              <input
                type="number"
                min="0"
                max="100"
                disabled={!requireQuant}
                value={minQuantPct}
                onChange={(e) => setMinQuantPct(e.target.value)}
                aria-label="Minimum Quant percentage"
                className="mt-2 w-full rounded-lg border border-[#ded3c2] bg-[#f7f1e8] px-2 py-1 text-xs disabled:opacity-40"
              />
            </div>

            <div className="rounded-xl border border-[#ded3c2] bg-[#fbf8f2] p-2.5">
              <label className="flex cursor-pointer items-center gap-1.5 text-xs font-medium text-[#2c241f]">
                <input
                  type="checkbox"
                  checked={requireCoding}
                  onChange={(e) => setRequireCoding(e.target.checked)}
                  className="h-3.5 w-3.5 cursor-pointer accent-[#737843]"
                />
                <span>Coding</span>
              </label>
              <input
                type="number"
                min="0"
                max="100"
                disabled={!requireCoding}
                value={minCodingPct}
                onChange={(e) => setMinCodingPct(e.target.value)}
                aria-label="Minimum Coding percentage"
                className="mt-2 w-full rounded-lg border border-[#ded3c2] bg-[#f7f1e8] px-2 py-1 text-xs disabled:opacity-40"
              />
            </div>

            <div className="rounded-xl border border-[#ded3c2] bg-[#fbf8f2] p-2.5">
              <label className="flex cursor-pointer items-center gap-1.5 text-xs font-medium text-[#2c241f]">
                <input
                  type="checkbox"
                  checked={requireMock}
                  onChange={(e) => setRequireMock(e.target.checked)}
                  className="h-3.5 w-3.5 cursor-pointer accent-[#737843]"
                />
                <span>AI Mock</span>
              </label>
              <input
                type="number"
                min="0"
                max="100"
                disabled={!requireMock}
                value={minMockScore}
                onChange={(e) => setMinMockScore(e.target.value)}
                aria-label="Minimum Mock Interview score"
                className="mt-2 w-full rounded-lg border border-[#ded3c2] bg-[#f7f1e8] px-2 py-1 text-xs disabled:opacity-40"
              />
            </div>
          </div>
        </div>
      </div>

      <div className="flex flex-col gap-3 rounded-xl border border-[#ded3c2] bg-[#eee6d7]/55 p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-xs font-semibold text-[#2c241f]">
            Required &amp; Weighted Skills ({skillRules.length})
          </span>
          {remainingSkills.length > 0 && (
            <div className="flex items-center gap-2">
              <select
                aria-label="Add skill to internship"
                value={effectiveSkillToAdd}
                onChange={(e) => setSkillToAdd(e.target.value)}
                className="rounded-xl border border-[#ded3c2] bg-[#fbf8f2] px-2.5 py-1.5 text-xs text-[#2c241f]"
              >
                {remainingSkills.map((skill) => (
                  <option key={skill.skill_id} value={skill.skill_id}>
                    {skill.skill_name} ({skill.category})
                  </option>
                ))}
              </select>
              <button
                type="button"
                onClick={handleAddSkillRule}
                className="inline-flex cursor-pointer items-center gap-1 rounded-xl border border-[#ded3c2] bg-[#fbf8f2] px-2.5 py-1.5 text-xs font-semibold text-[#2c241f] hover:bg-[#e9dcc8]"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>Add</span>
              </button>
            </div>
          )}
        </div>

        <div className="grid gap-2 sm:grid-cols-2">
          {skillRules.map((rule) => (
            <div
              key={rule.skill_id}
              className="flex items-center justify-between gap-3 rounded-xl border border-[#ded3c2] bg-[#fbf8f2] px-3 py-2"
            >
              <div className="flex min-w-0 items-center gap-2">
                <span className="truncate text-xs font-semibold text-[#2c241f]">
                  {rule.skill_name}
                </span>
                <label className="flex cursor-pointer items-center gap-1 text-[11px] text-[#756b60]">
                  <input
                    type="checkbox"
                    checked={rule.is_mandatory}
                    onChange={(e) =>
                      setSkillRules((prev) =>
                        prev.map((r) =>
                          r.skill_id === rule.skill_id
                            ? { ...r, is_mandatory: e.target.checked }
                            : r
                        )
                      )
                    }
                    className="h-3.5 w-3.5 cursor-pointer accent-[#93401f]"
                  />
                  <span>Mandatory</span>
                </label>
              </div>

              <div className="flex shrink-0 items-center gap-2">
                <label
                  htmlFor={`weight-${rule.skill_id}`}
                  className="text-[11px] text-[#756b60]"
                >
                  Weight
                </label>
                <input
                  id={`weight-${rule.skill_id}`}
                  type="number"
                  min="1"
                  max="10"
                  value={rule.weight}
                  onChange={(e) => {
                    const nextWeight = Math.min(
                      10,
                      Math.max(1, Number(e.target.value) || 1)
                    );
                    setSkillRules((prev) =>
                      prev.map((r) =>
                        r.skill_id === rule.skill_id
                          ? { ...r, weight: nextWeight }
                          : r
                      )
                    );
                  }}
                  className="w-14 rounded-lg border border-[#ded3c2] bg-[#f7f1e8] px-2 py-1 text-center font-mono text-xs"
                />
                <button
                  type="button"
                  aria-label={`Remove ${rule.skill_name}`}
                  onClick={() =>
                    setSkillRules((prev) =>
                      prev.filter((r) => r.skill_id !== rule.skill_id)
                    )
                  }
                  className="cursor-pointer rounded p-1 text-[#756b60] hover:bg-[#f6e4dc] hover:text-[#93401f]"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          ))}
        </div>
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

      <div className="flex justify-end">
        <button
          type="submit"
          disabled={isSubmitting}
          className="inline-flex cursor-pointer items-center gap-2 rounded-xl bg-[#b9572d] px-5 py-2.5 text-xs font-semibold text-[#fbf8f2] transition hover:bg-[#93401f] disabled:opacity-50"
        >
          {isSubmitting ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <PlusCircle className="h-4 w-4" />
          )}
          <span>Publish Internship Rules</span>
        </button>
      </div>
    </form>
  );
}
