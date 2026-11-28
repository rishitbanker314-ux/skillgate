"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition, type FormEvent } from "react";
import {
  BadgeCheck,
  Loader2,
  Plus,
  Save,
  ShieldAlert,
  Trash2,
  User,
} from "lucide-react";
import {
  removeStudentSkillAction,
  updateStudentProfileAction,
  upsertStudentSkillAction,
} from "@/app/actions/student";
import { useSqlInspector } from "@/components/inspector/SqlInspectorProvider";
import type { StudentSkillWithMeta } from "@/lib/student/data";
import type { SkillRow, StudentRow } from "@/types/database";

const DEPARTMENTS = ["ICT", "CE", "IT", "CS", "EC"];

export function ProfileSkillsCard({
  student,
  studentSkills,
  masterSkills,
}: {
  student: StudentRow;
  studentSkills: StudentSkillWithMeta[];
  masterSkills: SkillRow[];
}) {
  const router = useRouter();
  const { logEvents } = useSqlInspector();

  const [department, setDepartment] = useState(student.department);
  const [semester, setSemester] = useState(String(student.semester));
  const [cgpa, setCgpa] = useState(String(student.cgpa));
  const [activeBacklogs, setActiveBacklogs] = useState(
    String(student.active_backlogs)
  );
  const [profileMsg, setProfileMsg] = useState<{
    type: "ok" | "err";
    text: string;
  } | null>(null);

  const availableSkills = masterSkills.filter(
    (ms) => !studentSkills.some((ss) => ss.skill_id === ms.skill_id)
  );

  const [selectedSkillId, setSelectedSkillId] = useState<string>(
    availableSkills[0] ? String(availableSkills[0].skill_id) : ""
  );
  const [newProficiency, setNewProficiency] = useState<number>(3);
  const [draftProficiencies, setDraftProficiencies] = useState<
    Record<number, number>
  >(() =>
    Object.fromEntries(
      studentSkills.map((skill) => [skill.skill_id, skill.proficiency])
    )
  );
  const [skillError, setSkillError] = useState<string | null>(null);
  const [activeSkillId, setActiveSkillId] = useState<number | null>(null);

  const [isSavingProfile, startSavingProfile] = useTransition();
  const [isMutatingSkill, startMutatingSkill] = useTransition();

  const effectiveSelectedSkillId = availableSkills.some(
    (s) => String(s.skill_id) === selectedSkillId
  )
    ? selectedSkillId
    : availableSkills[0]
      ? String(availableSkills[0].skill_id)
      : "";

  const handleSaveProfile = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setProfileMsg(null);

    startSavingProfile(async () => {
      const res = await updateStudentProfileAction({
        department,
        semester: Number(semester),
        cgpa: Number(cgpa),
        active_backlogs: Number(activeBacklogs),
      });
      logEvents(res.dbTrace);

      if (!res.ok) {
        setProfileMsg({
          type: "err",
          text: res.error ?? "Failed to update profile.",
        });
        return;
      }

      setProfileMsg({
        type: "ok",
        text: "Profile saved. PostgreSQL feed recalculated.",
      });
      router.refresh();
    });
  };

  const handleAddSkill = () => {
    if (!effectiveSelectedSkillId) return;
    setSkillError(null);
    const skillId = Number(effectiveSelectedSkillId);
    setActiveSkillId(skillId);

    startMutatingSkill(async () => {
      const res = await upsertStudentSkillAction({
        skill_id: skillId,
        proficiency: newProficiency,
      });
      logEvents(res.dbTrace);
      setActiveSkillId(null);

      if (!res.ok) {
        setSkillError(res.error ?? "Failed to add skill.");
        return;
      }

      setDraftProficiencies((prev) => ({ ...prev, [skillId]: newProficiency }));
      router.refresh();
    });
  };

  const handleUpdateSkillProficiency = (skillId: number, proficiency: number) => {
    setSkillError(null);
    setActiveSkillId(skillId);

    startMutatingSkill(async () => {
      const res = await upsertStudentSkillAction({
        skill_id: skillId,
        proficiency,
      });
      logEvents(res.dbTrace);
      setActiveSkillId(null);

      if (!res.ok) {
        setSkillError(res.error ?? "Failed to update proficiency.");
        return;
      }

      router.refresh();
    });
  };

  const handleRemoveSkill = (skillId: number) => {
    setSkillError(null);
    setActiveSkillId(skillId);

    startMutatingSkill(async () => {
      const res = await removeStudentSkillAction(skillId);
      logEvents(res.dbTrace);
      setActiveSkillId(null);

      if (!res.ok) {
        setSkillError(res.error ?? "Failed to remove skill.");
        return;
      }

      router.refresh();
    });
  };

  return (
    <section className="space-y-6">
      <div className="rounded-2xl border border-zinc-200 bg-white p-5 shadow-sm dark:border-zinc-800 dark:bg-zinc-900/60">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-sky-500/10 text-sky-600 dark:text-sky-400">
              <User className="h-5 w-5" />
            </span>
            <div>
              <h2 className="text-base font-semibold text-zinc-900 dark:text-zinc-100">
                {student.full_name}
              </h2>
              <p className="font-mono text-xs text-zinc-500 dark:text-zinc-400">
                {student.enrollment_no}
              </p>
            </div>
          </div>

          <div className="flex flex-col items-end gap-1">
            {student.is_placed ? (
              <span className="inline-flex items-center gap-1 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-700 dark:text-emerald-300">
                <BadgeCheck className="h-3 w-3" />
                Placed
              </span>
            ) : (
              <span className="inline-flex items-center rounded-full border border-zinc-200 bg-zinc-100 px-2.5 py-0.5 text-[11px] font-medium text-zinc-700 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-300">
                Open to Offers
              </span>
            )}
            <span
              className={`inline-flex items-center gap-1 text-[11px] font-medium ${
                student.is_cgpa_verified
                  ? "text-emerald-600 dark:text-emerald-400"
                  : "text-amber-600 dark:text-amber-400"
              }`}
            >
              {student.is_cgpa_verified ? (
                <>
                  <BadgeCheck className="h-3 w-3" />
                  CGPA Verified
                </>
              ) : (
                <>
                  <ShieldAlert className="h-3 w-3" />
                  CGPA Unverified
                </>
              )}
            </span>
          </div>
        </div>

        <form onSubmit={handleSaveProfile} className="mt-5 space-y-3.5">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label
                htmlFor="student-cgpa"
                className="mb-1 block text-xs font-medium text-zinc-700 dark:text-zinc-300"
              >
                CGPA (0–10)
              </label>
              <input
                id="student-cgpa"
                type="number"
                step="0.01"
                min="0"
                max="10"
                required
                value={cgpa}
                onChange={(e) => setCgpa(e.target.value)}
                className="w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm text-zinc-900 outline-none focus:border-zinc-900 dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100 dark:focus:border-zinc-400"
              />
            </div>

            <div>
              <label
                htmlFor="student-department"
                className="mb-1 block text-xs font-medium text-zinc-700 dark:text-zinc-300"
              >
                Department
              </label>
              <select
                id="student-department"
                value={department}
                onChange={(e) => setDepartment(e.target.value)}
                className="w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm text-zinc-900 outline-none focus:border-zinc-900 dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100 dark:focus:border-zinc-400"
              >
                {DEPARTMENTS.map((dept) => (
                  <option key={dept} value={dept}>
                    {dept}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                htmlFor="student-semester"
                className="mb-1 block text-xs font-medium text-zinc-700 dark:text-zinc-300"
              >
                Semester
              </label>
              <input
                id="student-semester"
                type="number"
                min="1"
                max="8"
                required
                value={semester}
                onChange={(e) => setSemester(e.target.value)}
                className="w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm text-zinc-900 outline-none focus:border-zinc-900 dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100 dark:focus:border-zinc-400"
              />
            </div>

            <div>
              <label
                htmlFor="student-backlogs"
                className="mb-1 block text-xs font-medium text-zinc-700 dark:text-zinc-300"
              >
                Active Backlogs
              </label>
              <input
                id="student-backlogs"
                type="number"
                min="0"
                max="20"
                required
                value={activeBacklogs}
                onChange={(e) => setActiveBacklogs(e.target.value)}
                className="w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm text-zinc-900 outline-none focus:border-zinc-900 dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100 dark:focus:border-zinc-400"
              />
            </div>
          </div>

          {profileMsg && (
            <p
              className={`rounded-lg border px-3 py-2 text-xs ${
                profileMsg.type === "err"
                  ? "border-red-300 bg-red-50 text-red-700 dark:border-red-900/60 dark:bg-red-950/50 dark:text-red-300"
                  : "border-emerald-300 bg-emerald-50 text-emerald-700 dark:border-emerald-900/60 dark:bg-emerald-950/50 dark:text-emerald-300"
              }`}
            >
              {profileMsg.text}
            </p>
          )}

          <button
            type="submit"
            disabled={isSavingProfile}
            className="inline-flex w-full cursor-pointer items-center justify-center gap-2 rounded-lg bg-zinc-900 px-4 py-2 text-xs font-semibold text-white transition hover:bg-zinc-800 disabled:opacity-50 dark:bg-zinc-100 dark:text-zinc-900 dark:hover:bg-zinc-200"
          >
            {isSavingProfile ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <Save className="h-3.5 w-3.5" />
            )}
            <span>Save Academic Profile</span>
          </button>
        </form>
      </div>

      <div className="rounded-2xl border border-zinc-200 bg-white p-5 shadow-sm dark:border-zinc-800 dark:bg-zinc-900/60">
        <div className="flex items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
              Skills &amp; Proficiency
            </h3>
            <p className="mt-0.5 text-xs text-zinc-500 dark:text-zinc-400">
              Admin-verified skills earn a +10% match boost in PostgreSQL.
            </p>
          </div>
          <span className="rounded-full border border-zinc-200 bg-zinc-50 px-2.5 py-0.5 font-mono text-[11px] text-zinc-600 dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-300">
            {studentSkills.length} skills
          </span>
        </div>

        {skillError && (
          <p className="mt-3 rounded-lg border border-red-300 bg-red-50 px-3 py-2 text-xs text-red-700 dark:border-red-900/60 dark:bg-red-950/50 dark:text-red-300">
            {skillError}
          </p>
        )}

        <div className="mt-4 space-y-2.5">
          {studentSkills.length === 0 ? (
            <p className="rounded-lg border border-dashed border-zinc-300 px-3 py-5 text-center text-xs text-zinc-500 dark:border-zinc-700 dark:text-zinc-400">
              No skills added yet. Select a skill below to get matched.
            </p>
          ) : (
            studentSkills.map((skill) => {
              const sliderVal =
                draftProficiencies[skill.skill_id] ?? skill.proficiency;
              const isRowBusy =
                isMutatingSkill && activeSkillId === skill.skill_id;

              return (
                <div
                  key={skill.skill_id}
                  className="rounded-xl border border-zinc-200 bg-zinc-50/70 p-3 dark:border-zinc-800 dark:bg-zinc-950/60"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex min-w-0 flex-wrap items-center gap-1.5">
                      <span className="text-xs font-semibold text-zinc-900 dark:text-zinc-100">
                        {skill.skill_name}
                      </span>
                      <span className="rounded bg-zinc-200/70 px-1.5 py-0.5 text-[10px] text-zinc-600 dark:bg-zinc-800 dark:text-zinc-400">
                        {skill.category}
                      </span>
                      {skill.is_verified && (
                        <span className="inline-flex items-center gap-1 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-2 py-0.5 text-[10px] font-semibold text-emerald-700 dark:text-emerald-300">
                          <BadgeCheck className="h-3 w-3" />
                          Verified
                        </span>
                      )}
                    </div>

                    <button
                      type="button"
                      disabled={isMutatingSkill}
                      onClick={() => handleRemoveSkill(skill.skill_id)}
                      aria-label={`Remove ${skill.skill_name}`}
                      className="cursor-pointer rounded-md p-1 text-zinc-400 transition hover:bg-red-50 hover:text-red-600 disabled:opacity-50 dark:hover:bg-red-950/40 dark:hover:text-red-400"
                    >
                      {isRowBusy ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : (
                        <Trash2 className="h-3.5 w-3.5" />
                      )}
                    </button>
                  </div>

                  <div className="mt-2 flex items-center gap-3">
                    <label
                      htmlFor={`prof-${skill.skill_id}`}
                      className="sr-only"
                    >
                      Proficiency for {skill.skill_name}
                    </label>
                    <input
                      id={`prof-${skill.skill_id}`}
                      type="range"
                      min={1}
                      max={5}
                      step={1}
                      value={sliderVal}
                      onChange={(e) => {
                        const next = Number(e.target.value);
                        setDraftProficiencies((prev) => ({
                          ...prev,
                          [skill.skill_id]: next,
                        }));
                      }}
                      onMouseUp={() => {
                        if (sliderVal !== skill.proficiency) {
                          handleUpdateSkillProficiency(skill.skill_id, sliderVal);
                        }
                      }}
                      onTouchEnd={() => {
                        if (sliderVal !== skill.proficiency) {
                          handleUpdateSkillProficiency(skill.skill_id, sliderVal);
                        }
                      }}
                      className="h-1.5 flex-1 cursor-pointer accent-zinc-900 dark:accent-zinc-100"
                    />
                    <span className="w-9 text-right font-mono text-xs font-semibold text-zinc-700 dark:text-zinc-300">
                      {sliderVal}/5
                    </span>
                    {sliderVal !== skill.proficiency && (
                      <button
                        type="button"
                        disabled={isMutatingSkill}
                        onClick={() =>
                          handleUpdateSkillProficiency(skill.skill_id, sliderVal)
                        }
                        className="cursor-pointer rounded bg-zinc-900 px-2 py-0.5 text-[10px] font-medium text-white dark:bg-zinc-100 dark:text-zinc-900"
                      >
                        Save
                      </button>
                    )}
                  </div>
                </div>
              );
            })
          )}
        </div>

        <div className="mt-4 border-t border-zinc-200 pt-4 dark:border-zinc-800">
          <p className="mb-2 text-xs font-semibold text-zinc-800 dark:text-zinc-200">
            Add Skill from Master Catalog
          </p>
          {availableSkills.length === 0 ? (
            <p className="text-xs text-zinc-500 dark:text-zinc-400">
              All {masterSkills.length} master skills are already in your profile.
            </p>
          ) : (
            <div className="space-y-3">
              <div>
                <label htmlFor="add-skill-select" className="sr-only">
                  Choose skill
                </label>
                <select
                  id="add-skill-select"
                  value={effectiveSelectedSkillId}
                  onChange={(e) => setSelectedSkillId(e.target.value)}
                  className="w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 text-xs text-zinc-900 outline-none focus:border-zinc-900 dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100 dark:focus:border-zinc-400"
                >
                  {availableSkills.map((skill) => (
                    <option key={skill.skill_id} value={skill.skill_id}>
                      {skill.skill_name} ({skill.category})
                    </option>
                  ))}
                </select>
              </div>

              <div className="flex items-center gap-3">
                <label
                  htmlFor="add-skill-proficiency"
                  className="text-xs text-zinc-600 dark:text-zinc-400"
                >
                  Proficiency
                </label>
                <input
                  id="add-skill-proficiency"
                  type="range"
                  min={1}
                  max={5}
                  step={1}
                  value={newProficiency}
                  onChange={(e) => setNewProficiency(Number(e.target.value))}
                  className="h-1.5 flex-1 cursor-pointer accent-zinc-900 dark:accent-zinc-100"
                />
                <span className="w-9 text-right font-mono text-xs font-semibold text-zinc-800 dark:text-zinc-200">
                  {newProficiency}/5
                </span>
              </div>

              <button
                type="button"
                disabled={isMutatingSkill || !effectiveSelectedSkillId}
                onClick={handleAddSkill}
                className="inline-flex w-full cursor-pointer items-center justify-center gap-1.5 rounded-lg border border-zinc-300 bg-zinc-50 px-3 py-2 text-xs font-semibold text-zinc-900 transition hover:bg-zinc-100 disabled:opacity-50 dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100 dark:hover:bg-zinc-800"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>Add Skill</span>
              </button>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
