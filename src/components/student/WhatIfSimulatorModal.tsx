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
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#2c241f]/40 p-4 backdrop-blur-xs"
    >
      <div className="max-h-[90vh] w-full max-w-xl overflow-y-auto rounded-2xl border border-[#ded3c2] bg-[#fbf8f2] p-6 shadow-xl">
        <div className="flex items-start justify-between gap-4">
          <div>
            <span className="inline-flex items-center gap-1.5 rounded-full border border-[#c1d0db] bg-[#dce5eb] px-2.5 py-0.5 text-[11px] font-semibold text-[#455b6c]">
              <SlidersHorizontal className="h-3 w-3" />
              What-If Skill Simulator (Preview)
            </span>
            <h2
              id="simulator-modal-title"
              className="mt-2 font-serif text-xl font-medium text-[#2c241f]"
            >
              {internship.title}
            </h2>
            <p className="text-xs text-[#756b60]">
              {internship.company_name} • Total Skill Weight: {totalWeight}
            </p>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close simulator modal"
            className="cursor-pointer rounded-lg p-1.5 text-[#756b60] transition hover:bg-[#eee6d7] hover:text-[#2c241f]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="mt-5 grid grid-cols-2 gap-3 rounded-xl border border-[#ded3c2] bg-[#eee6d7]/65 p-4">
          <div>
            <p className="text-[11px] font-medium text-[#756b60]">
              Current DB Score
            </p>
            <p className="mt-1 font-mono text-2xl font-bold text-[#2c241f]">
              {currentScore}%
            </p>
          </div>
          <div>
            <p className="text-[11px] font-medium text-[#756b60]">
              Projected Score
            </p>
            <div className="mt-1 flex items-baseline gap-2">
              <p className="font-mono text-2xl font-bold text-[#687343]">
                {projectedScore}%
              </p>
              {scoreDelta > 0 && (
                <span className="font-mono text-xs font-semibold text-[#687343]">
                  +{scoreDelta}%
                </span>
              )}
            </div>
          </div>
          <div className="col-span-2 flex flex-wrap items-center justify-between gap-2 border-t border-[#ded3c2] pt-3">
            <span className="text-xs text-[#756b60]">Projected Verdict:</span>
            <StatusPill label={projectedTier.label} tone={projectedTier.tone} />
          </div>
        </div>

        {projectedCutoffFailure && (
          <div className="mt-3 flex items-center gap-2 rounded-xl border border-[#dfc0b2] bg-[#f6e4dc] px-3 py-2 text-xs text-[#93401f]">
            <AlertTriangle className="h-4 w-4 shrink-0" />
            <span>Active blocker: {projectedCutoffFailure}</span>
          </div>
        )}

        <div className="mt-5">
          <h3 className="text-xs font-semibold tracking-wider text-[#756b60] uppercase">
            Toggle Missing Skills ({missingSkills.length})
          </h3>

          {missingSkills.length === 0 ? (
            <p className="mt-3 rounded-xl border border-dashed border-[#ded3c2] p-4 text-center text-xs text-[#756b60]">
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
                        ? "border-[#b9572d]/50 bg-[#f4dfd5]/40"
                        : "border-[#ded3c2] bg-[#f7f1e8]/60"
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
                          className="h-4 w-4 cursor-pointer rounded accent-[#b9572d]"
                        />
                        <span className="text-sm font-semibold text-[#2c241f]">
                          {skill.skill_name}
                        </span>
                        {skill.is_mandatory && (
                          <span className="rounded-full border border-[#dfc0b2] bg-[#f6e4dc] px-2 py-0.5 text-[10px] font-semibold text-[#93401f]">
                            Mandatory
                          </span>
                        )}
                      </label>

                      <span className="font-mono text-xs text-[#756b60]">
                        weight {skill.weight}
                      </span>
                    </div>

                    {state.enabled && (
                      <div className="mt-3 flex flex-wrap items-center justify-between gap-3 border-t border-[#ded3c2]/80 pt-2.5">
                        <div className="flex flex-1 items-center gap-2">
                          <span className="text-xs text-[#756b60]">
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
                            className="h-1.5 flex-1 cursor-pointer accent-[#737843]"
                          />
                          <span className="font-mono text-xs font-semibold text-[#2c241f]">
                            {state.proficiency}/5
                          </span>
                        </div>

                        <label className="flex cursor-pointer items-center gap-1.5 text-xs text-[#2c241f]">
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
                            className="h-3.5 w-3.5 cursor-pointer accent-[#737843]"
                          />
                          <BadgeCheck className="h-3.5 w-3.5 text-[#737843]" />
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
          <p className="mt-3 rounded-xl border border-[#dfc0b2] bg-[#f6e4dc] px-3 py-2 text-xs text-[#93401f]">
            {error}
          </p>
        )}

        <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-[#ded3c2] pt-4">
          <p className="flex items-center gap-1.5 text-[11px] text-[#756b60]">
            <Sparkles className="h-3.5 w-3.5 text-[#b9572d]" />
            Live scores always come from PostgreSQL{" "}
            <code className="font-mono">v_student_internship_feed</code>.
          </p>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="cursor-pointer rounded-xl border border-[#ded3c2] px-3.5 py-2 text-xs font-medium text-[#756b60] transition hover:bg-[#eee6d7] hover:text-[#2c241f]"
            >
              Close
            </button>
            {selectedSkillsToSave.length > 0 && (
              <button
                type="button"
                disabled={isApplying}
                onClick={handlePersistSelected}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-[#b9572d] px-3.5 py-2 text-xs font-semibold text-[#fbf8f2] transition hover:bg-[#93401f] disabled:opacity-50"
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
