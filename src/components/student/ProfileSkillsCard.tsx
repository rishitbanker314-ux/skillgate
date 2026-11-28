"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition, type FormEvent } from "react";
import {
  BadgeCheck,
  ExternalLink,
  Globe,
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
import { GitHubIcon, LinkedInIcon } from "@/components/icons/BrandIcons";
import { useSqlInspector } from "@/components/inspector/SqlInspectorProvider";
import type { StudentSkillWithMeta } from "@/lib/student/data";
import type { ExtendedProfileData } from "@/types/auth";
import type { SkillRow, StudentRow } from "@/types/database";

const DEPARTMENTS = ["ICT", "CE", "IT", "CS", "EC"];

export function ProfileSkillsCard({
  student,
  email = null,
  avatarUrl = null,
  extendedProfile = null,
  studentSkills,
  masterSkills,
}: {
  student: StudentRow;
  email?: string | null;
  avatarUrl?: string | null;
  extendedProfile?: ExtendedProfileData | null;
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
      <div className="rounded-2xl border border-[#ded3c2] bg-[#fbf8f2] p-5 shadow-2xs">
        <div className="flex items-start justify-between gap-3">
          <div className="flex min-w-0 items-center gap-3">
            {avatarUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={avatarUrl}
                alt={student.full_name}
                referrerPolicy="no-referrer"
                className="h-10 w-10 shrink-0 rounded-full border border-[#ded3c2] object-cover"
              />
            ) : (
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#dce5eb] text-[#455b6c]">
                <User className="h-5 w-5" />
              </span>
            )}
            <div className="min-w-0">
              <h2 className="truncate font-serif text-lg font-medium text-[#2c241f]">
                {student.full_name}
              </h2>
              <p className="truncate font-mono text-xs text-[#756b60]">
                {student.enrollment_no}
              </p>
              {email && (
                <p className="truncate text-[11px] text-[#756b60]">{email}</p>
              )}
            </div>
          </div>

          <div className="flex flex-col items-end gap-1">
            {student.is_placed ? (
              <span className="inline-flex items-center gap-1 rounded-full border border-[#c2c8a3] bg-[#d9ddc2]/70 px-2.5 py-0.5 text-[11px] font-semibold text-[#535931]">
                <BadgeCheck className="h-3 w-3" />
                Placed
              </span>
            ) : (
              <span className="inline-flex items-center rounded-full border border-[#ded3c2] bg-[#eee6d7] px-2.5 py-0.5 text-[11px] font-medium text-[#756b60]">
                Open to Offers
              </span>
            )}
            <span
              className={`inline-flex items-center gap-1 text-[11px] font-medium ${
                student.is_cgpa_verified ? "text-[#687343]" : "text-[#b9572d]"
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

        <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-[#ded3c2]/70 pt-3">
          <div className="flex flex-wrap items-center gap-1.5">
            {extendedProfile?.githubUrl && (
              <a
                href={extendedProfile.githubUrl}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1 rounded-lg border border-[#ded3c2] bg-[#f7f1e8] px-2 py-1 text-[11px] font-medium text-[#2c241f] hover:border-[#b9572d]"
              >
                <GitHubIcon className="h-3 w-3" />
                <span>GitHub</span>
                <ExternalLink className="h-2.5 w-2.5 text-[#756b60]" />
              </a>
            )}
            {extendedProfile?.linkedinUrl && (
              <a
                href={extendedProfile.linkedinUrl}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1 rounded-lg border border-[#c1d0db] bg-[#dce5eb]/60 px-2 py-1 text-[11px] font-medium text-[#455b6c] hover:bg-[#dce5eb]"
              >
                <LinkedInIcon className="h-3 w-3" />
                <span>LinkedIn</span>
                <ExternalLink className="h-2.5 w-2.5" />
              </a>
            )}
            {extendedProfile?.portfolioUrl && (
              <a
                href={extendedProfile.portfolioUrl}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1 rounded-lg border border-[#ded3c2] bg-[#f7f1e8] px-2 py-1 text-[11px] font-medium text-[#737843]"
              >
                <Globe className="h-3 w-3" />
                <span>Portfolio</span>
              </a>
            )}
          </div>
          <Link
            href="/profile"
            className="text-[11px] font-semibold text-[#b9572d] underline underline-offset-2 hover:text-[#93401f]"
          >
            Edit Full Profile &amp; Links →
          </Link>
        </div>

        <form onSubmit={handleSaveProfile} className="mt-4 space-y-3.5">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label
                htmlFor="student-cgpa"
                className="mb-1 block text-xs font-medium text-[#756b60]"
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
                className="w-full rounded-xl border border-[#ded3c2] bg-[#f7f1e8]/70 px-3 py-2 text-sm text-[#2c241f] outline-none focus:border-[#b9572d]"
              />
            </div>

            <div>
              <label
                htmlFor="student-department"
                className="mb-1 block text-xs font-medium text-[#756b60]"
              >
                Department
              </label>
              <select
                id="student-department"
                value={department}
                onChange={(e) => setDepartment(e.target.value)}
                className="w-full rounded-xl border border-[#ded3c2] bg-[#f7f1e8]/70 px-3 py-2 text-sm text-[#2c241f] outline-none focus:border-[#b9572d]"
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
                className="mb-1 block text-xs font-medium text-[#756b60]"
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
                className="w-full rounded-xl border border-[#ded3c2] bg-[#f7f1e8]/70 px-3 py-2 text-sm text-[#2c241f] outline-none focus:border-[#b9572d]"
              />
            </div>

            <div>
              <label
                htmlFor="student-backlogs"
                className="mb-1 block text-xs font-medium text-[#756b60]"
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
                className="w-full rounded-xl border border-[#ded3c2] bg-[#f7f1e8]/70 px-3 py-2 text-sm text-[#2c241f] outline-none focus:border-[#b9572d]"
              />
            </div>
          </div>

          {profileMsg && (
            <p
              className={`rounded-xl border px-3 py-2 text-xs ${
                profileMsg.type === "err"
                  ? "border-[#dfc0b2] bg-[#f6e4dc] text-[#93401f]"
                  : "border-[#c2c8a3] bg-[#d9ddc2]/60 text-[#535931]"
              }`}
            >
              {profileMsg.text}
            </p>
          )}

          <button
            type="submit"
            disabled={isSavingProfile}
            className="inline-flex w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-[#b9572d] px-4 py-2 text-xs font-semibold text-[#fbf8f2] transition hover:bg-[#93401f] disabled:opacity-50"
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

      <div className="rounded-2xl border border-[#ded3c2] bg-[#fbf8f2] p-5 shadow-2xs">
        <div className="flex items-center justify-between gap-2">
          <div>
            <h3 className="font-serif text-base font-medium text-[#2c241f]">
              Skills &amp; Proficiency
            </h3>
            <p className="mt-0.5 text-xs text-[#756b60]">
              Admin-verified skills earn a +10% match boost in PostgreSQL.
            </p>
          </div>
          <span className="rounded-full border border-[#ded3c2] bg-[#eee6d7] px-2.5 py-0.5 font-mono text-[11px] text-[#756b60]">
            {studentSkills.length} skills
          </span>
        </div>

        {skillError && (
          <p className="mt-3 rounded-xl border border-[#dfc0b2] bg-[#f6e4dc] px-3 py-2 text-xs text-[#93401f]">
            {skillError}
          </p>
        )}

        <div className="mt-4 space-y-2.5">
          {studentSkills.length === 0 ? (
            <p className="rounded-xl border border-dashed border-[#ded3c2] px-3 py-5 text-center text-xs text-[#756b60]">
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
                  className="rounded-xl border border-[#ded3c2] bg-[#f7f1e8]/75 p-3"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex min-w-0 flex-wrap items-center gap-1.5">
                      <span className="text-xs font-semibold text-[#2c241f]">
                        {skill.skill_name}
                      </span>
                      <span className="rounded bg-[#eee6d7] px-1.5 py-0.5 text-[10px] text-[#756b60]">
                        {skill.category}
                      </span>
                      {skill.is_verified && (
                        <span className="inline-flex items-center gap-1 rounded-full border border-[#c2c8a3] bg-[#d9ddc2]/70 px-2 py-0.5 text-[10px] font-semibold text-[#535931]">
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
                      className="cursor-pointer rounded-md p-1 text-[#756b60] transition hover:bg-[#f6e4dc] hover:text-[#93401f] disabled:opacity-50"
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
                      className="h-1.5 flex-1 cursor-pointer accent-[#737843]"
                    />
                    <span className="w-9 text-right font-mono text-xs font-semibold text-[#2c241f]">
                      {sliderVal}/5
                    </span>
                    {sliderVal !== skill.proficiency && (
                      <button
                        type="button"
                        disabled={isMutatingSkill}
                        onClick={() =>
                          handleUpdateSkillProficiency(skill.skill_id, sliderVal)
                        }
                        className="cursor-pointer rounded bg-[#b9572d] px-2 py-0.5 text-[10px] font-medium text-[#fbf8f2]"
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

        <div className="mt-4 border-t border-[#ded3c2] pt-4">
          <p className="mb-2 text-xs font-semibold text-[#2c241f]">
            Add Skill from Master Catalog
          </p>
          {availableSkills.length === 0 ? (
            <p className="text-xs text-[#756b60]">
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
                  className="w-full rounded-xl border border-[#ded3c2] bg-[#f7f1e8]/70 px-3 py-2 text-xs text-[#2c241f] outline-none focus:border-[#b9572d]"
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
                  className="text-xs text-[#756b60]"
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
                  className="h-1.5 flex-1 cursor-pointer accent-[#737843]"
                />
                <span className="w-9 text-right font-mono text-xs font-semibold text-[#2c241f]">
                  {newProficiency}/5
                </span>
              </div>

              <button
                type="button"
                disabled={isMutatingSkill || !effectiveSelectedSkillId}
                onClick={handleAddSkill}
                className="inline-flex w-full cursor-pointer items-center justify-center gap-1.5 rounded-xl border border-[#ded3c2] bg-[#eee6d7] px-3 py-2 text-xs font-semibold text-[#2c241f] transition hover:bg-[#e9dcc8] disabled:opacity-50"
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
