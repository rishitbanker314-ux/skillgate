"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import {
  AlertTriangle,
  BadgeCheck,
  Loader2,
  PlusCircle,
  SlidersHorizontal,
  Sparkles,
  X,
} from "lucide-react";
import { addSimulatedSkillsAction } from "@/app/actions/student";
import { useSqlInspector } from "@/components/inspector/SqlInspectorProvider";
import {
  getFeedTierBadge,
  StatusPill,
} from "@/components/student/StatusBadge";
import type { Json, StudentInternshipFeedRow } from "@/types/database";

export interface MissingSkillItem {
  skill_id: number;
  skill_name: string;
  weight: number;
  is_mandatory: boolean;
}

export function parseMissingSkills(raw: Json | null): MissingSkillItem[] {
  if (!Array.isArray(raw)) return [];
  const items: MissingSkillItem[] = [];
  for (const entry of raw) {
    if (entry && typeof entry === "object" && !Array.isArray(entry)) {
      const rec = entry as Record<string, unknown>;
      if (
        typeof rec.skill_id === "number" &&
        typeof rec.skill_name === "string"
      ) {
        items.push({
          skill_id: rec.skill_id,
          skill_name: rec.skill_name,
          weight: typeof rec.weight === "number" ? rec.weight : 5,
          is_mandatory: Boolean(rec.is_mandatory),
        });
      }
    }
  }
  return items;
}

interface SimToggleState {
  enabled: boolean;
  proficiency: number;
  verified: boolean;
}

export function WhatIfSimulatorModal({
  internship,
  onClose,
}: {
  internship: StudentInternshipFeedRow;
  onClose: () => void;
}) {
  const router = useRouter();
  const { logEvents } = useSqlInspector();
  const missingSkills = parseMissingSkills(internship.missing_skills);

  const [toggles, setToggles] = useState<Record<number, SimToggleState>>(() =>
    Object.fromEntries(
      missingSkills.map((ms) => [
        ms.skill_id,
        { enabled: false, proficiency: 4, verified: false },
      ])
    )
  );
  const [error, setError] = useState<string | null>(null);
  const [isApplying, startApplying] = useTransition();

  const currentScore = Number(internship.match_score ?? 0);
  const totalWeight = Math.max(1, Number(internship.total_skill_weight ?? 1));

  // Project score increase purely as a hypothetical preview over missing skills
  const addedScore = missingSkills.reduce((acc, skill) => {
    const state = toggles[skill.skill_id];
    if (!state?.enabled) return acc;
    const profScale = 0.5 + state.proficiency * 0.1;
    const verifyScale = state.verified ? 1.1 : 1.0;
    return acc + ((skill.weight * profScale * verifyScale) / totalWeight) * 100;
  }, 0);

  const projectedScore = Math.min(
    100,
    Number((currentScore + addedScore).toFixed(2))
  );
  const scoreDelta = Number((projectedScore - currentScore).toFixed(2));

  const remainingMandatoryBlockers = missingSkills.filter(
    (s) => s.is_mandatory && !toggles[s.skill_id]?.enabled
  );

  const isMandatoryBlockerOnly =
    Boolean(internship.hard_cutoff_failure) &&
    internship.hard_cutoff_failure?.startsWith("Missing mandatory skill:");

  const projectedCutoffFailure = isMandatoryBlockerOnly
    ? remainingMandatoryBlockers.length > 0
      ? `Missing mandatory skill: ${remainingMandatoryBlockers[0].skill_name}`
      : null
    : internship.hard_cutoff_failure;

  const projectedTier = getFeedTierBadge(projectedScore, projectedCutoffFailure);
  const selectedSkillsToSave = missingSkills
    .filter((s) => toggles[s.skill_id]?.enabled)
    .map((s) => ({
      skill_id: s.skill_id,
      proficiency: toggles[s.skill_id]?.proficiency ?? 4,
    }));

  const handlePersistSelected = () => {
    setError(null);
    startApplying(async () => {
      const res = await addSimulatedSkillsAction(selectedSkillsToSave);
      logEvents(res.dbTrace);
      if (!res.ok) {
        setError(res.error ?? "Failed to add selected skills.");
        return;
      }
      router.refresh();
      onClose();
    });
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="simulator-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-zinc-950/60 p-4 backdrop-blur-sm"
    >
      <div className="max-h-[90vh] w-full max-w-xl overflow-y-auto rounded-2xl border border-zinc-200 bg-white p-6 shadow-2xl dark:border-zinc-800 dark:bg-zinc-900">
        <div className="flex items-start justify-between gap-4">
          <div>
            <span className="inline-flex items-center gap-1.5 rounded-full border border-sky-500/30 bg-sky-500/10 px-2.5 py-0.5 text-[11px] font-semibold text-sky-700 dark:text-sky-300">
              <SlidersHorizontal className="h-3 w-3" />
              What-If Skill Simulator (Preview)
            </span>
            <h2
              id="simulator-modal-title"
              className="mt-2 text-lg font-semibold text-zinc-900 dark:text-zinc-100"
            >
              {internship.title}
            </h2>
            <p className="text-xs text-zinc-500 dark:text-zinc-400">
              {internship.company_name} • Total Skill Weight: {totalWeight}
            </p>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close simulator modal"
            className="cursor-pointer rounded-lg p-1.5 text-zinc-500 transition hover:bg-zinc-100 hover:text-zinc-900 dark:hover:bg-zinc-800 dark:hover:text-zinc-100"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="mt-5 grid grid-cols-2 gap-3 rounded-xl border border-zinc-200 bg-zinc-50 p-4 dark:border-zinc-800 dark:bg-zinc-950">
          <div>
            <p className="text-[11px] font-medium text-zinc-500 dark:text-zinc-400">
              Current DB Score
            </p>
            <p className="mt-1 font-mono text-2xl font-bold text-zinc-900 dark:text-zinc-100">
              {currentScore}%
            </p>
          </div>
          <div>
            <p className="text-[11px] font-medium text-zinc-500 dark:text-zinc-400">
              Projected Score
            </p>
            <div className="mt-1 flex items-baseline gap-2">
              <p className="font-mono text-2xl font-bold text-emerald-600 dark:text-emerald-400">
                {projectedScore}%
              </p>
              {scoreDelta > 0 && (
                <span className="font-mono text-xs font-semibold text-emerald-600 dark:text-emerald-400">
                  +{scoreDelta}%
                </span>
              )}
            </div>
          </div>
          <div className="col-span-2 flex flex-wrap items-center justify-between gap-2 border-t border-zinc-200 pt-3 dark:border-zinc-800">
            <span className="text-xs text-zinc-600 dark:text-zinc-400">
              Projected Verdict:
            </span>
            <StatusPill label={projectedTier.label} tone={projectedTier.tone} />
          </div>
        </div>

        {projectedCutoffFailure && (
          <div className="mt-3 flex items-center gap-2 rounded-lg border border-red-300 bg-red-50 px-3 py-2 text-xs text-red-700 dark:border-red-900/60 dark:bg-red-950/40 dark:text-red-300">
            <AlertTriangle className="h-4 w-4 shrink-0" />
            <span>Active blocker: {projectedCutoffFailure}</span>
          </div>
        )}

        <div className="mt-5">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
            Toggle Missing Skills ({missingSkills.length})
          </h3>

          {missingSkills.length === 0 ? (
            <p className="mt-3 rounded-xl border border-dashed border-zinc-300 p-4 text-center text-xs text-zinc-500 dark:border-zinc-700 dark:text-zinc-400">
              You already possess every required skill for this internship.
              Increase proficiency or verify skills to boost your score further.
            </p>
          ) : (
            <div className="mt-3 space-y-2.5">
              {missingSkills.map((skill) => {
                const state = toggles[skill.skill_id] ?? {
                  enabled: false,
                  proficiency: 4,
                  verified: false,
                };
                return (
                  <div
                    key={skill.skill_id}
                    className={`rounded-xl border p-3.5 transition ${
                      state.enabled
                        ? "border-sky-400 bg-sky-50/50 dark:border-sky-500/50 dark:bg-sky-950/20"
                        : "border-zinc-200 bg-white dark:border-zinc-800 dark:bg-zinc-950/60"
                    }`}
                  >
                    <div className="flex items-center justify-between gap-3">
                      <label className="flex cursor-pointer items-center gap-2.5">
                        <input
                          type="checkbox"
                          checked={state.enabled}
                          onChange={(e) =>
                            setToggles((prev) => ({
                              ...prev,
                              [skill.skill_id]: {
                                ...state,
                                enabled: e.target.checked,
                              },
                            }))
                          }
                          className="h-4 w-4 cursor-pointer rounded accent-zinc-900 dark:accent-zinc-100"
                        />
                        <span className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
                          {skill.skill_name}
                        </span>
                        {skill.is_mandatory && (
                          <span className="rounded-full border border-red-500/30 bg-red-500/10 px-2 py-0.5 text-[10px] font-semibold text-red-700 dark:text-red-300">
                            Mandatory
                          </span>
                        )}
                      </label>

                      <span className="font-mono text-xs text-zinc-500 dark:text-zinc-400">
                        weight {skill.weight}
                      </span>
                    </div>

                    {state.enabled && (
                      <div className="mt-3 flex flex-wrap items-center justify-between gap-3 border-t border-zinc-200/70 pt-2.5 dark:border-zinc-800">
                        <div className="flex flex-1 items-center gap-2">
                          <span className="text-xs text-zinc-600 dark:text-zinc-400">
                            Proficiency
                          </span>
                          <input
                            type="range"
                            min={1}
                            max={5}
                            step={1}
                            value={state.proficiency}
                            onChange={(e) =>
                              setToggles((prev) => ({
                                ...prev,
                                [skill.skill_id]: {
                                  ...state,
                                  proficiency: Number(e.target.value),
                                },
                              }))
                            }
                            className="h-1.5 flex-1 cursor-pointer accent-sky-600"
                          />
                          <span className="font-mono text-xs font-semibold text-zinc-900 dark:text-zinc-100">
                            {state.proficiency}/5
                          </span>
                        </div>

                        <label className="flex cursor-pointer items-center gap-1.5 text-xs text-zinc-700 dark:text-zinc-300">
                          <input
                            type="checkbox"
                            checked={state.verified}
                            onChange={(e) =>
                              setToggles((prev) => ({
                                ...prev,
                                [skill.skill_id]: {
                                  ...state,
                                  verified: e.target.checked,
                                },
                              }))
                            }
                            className="h-3.5 w-3.5 cursor-pointer accent-emerald-600"
                          />
                          <BadgeCheck className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
                          <span>Verified (+10%)</span>
                        </label>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {error && (
          <p className="mt-3 rounded-lg border border-red-300 bg-red-50 px-3 py-2 text-xs text-red-700 dark:border-red-900/60 dark:bg-red-950/50 dark:text-red-300">
            {error}
          </p>
        )}

        <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-zinc-200 pt-4 dark:border-zinc-800">
          <p className="flex items-center gap-1.5 text-[11px] text-zinc-500 dark:text-zinc-400">
            <Sparkles className="h-3.5 w-3.5 text-sky-500" />
            Live scores always come from PostgreSQL{" "}
            <code className="font-mono">v_student_internship_feed</code>.
          </p>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="cursor-pointer rounded-lg border border-zinc-300 px-3.5 py-2 text-xs font-medium text-zinc-700 transition hover:bg-zinc-100 dark:border-zinc-700 dark:text-zinc-300 dark:hover:bg-zinc-800"
            >
              Close
            </button>
            {selectedSkillsToSave.length > 0 && (
              <button
                type="button"
                disabled={isApplying}
                onClick={handlePersistSelected}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-zinc-900 px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-zinc-800 disabled:opacity-50 dark:bg-zinc-100 dark:text-zinc-900 dark:hover:bg-zinc-200"
              >
                {isApplying ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <PlusCircle className="h-3.5 w-3.5" />
                )}
                <span>Add {selectedSkillsToSave.length} to Profile</span>
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
