# SkillGate Frontend & Route Architecture

## 1. Visual Aesthetic & Design System
- **Theme**: Clean, modern SaaS dashboard aesthetic with a light/dark friendly neutral surface palette (crisp borders, subtle elevation, high-contrast typography, generous whitespace).
- **Iconography & Charts**:
  - `lucide-react` for consistent UI icons.
  - `recharts` for Placement Admin analytics charts.
  - `@monaco-editor/react` for the Coding Round IDE experience.

### Color-Coded Status System
Every status badge, tier pill, and progress indicator across Student, Recruiter, and Admin portals follows one unified semantic palette:

| Color | Status / Tier Meaning |
| --- | --- |
| **Red** | Immediate Cutoff Failure / Auto-Rejected (`0–9%` No Alignment, CGPA/Backlog/Department/Deadline/Mandatory Skill/AI Resume rejection). |
| **Orange** | Low Match (`10–39%` — Auto-Rejected below company threshold with Skill Gap breakdown). |
| **Amber** | Borderline / Waitlisted (`40–59%` — Waitlisted). |
| **Blue** | Active Assessment Rounds (`Quant_Round`, `Coding_Round`, `Mock_Interview`). |
| **Green** | Shortlisted (`60–79%`) / Priority Candidate (`80–100%`) / `Recruiter_Ready` / `Offered` / `Accepted`. |

---

## 2. Route & Portal Map

### `/` — Landing Page & Demo Role Switcher
- Presents SkillGate's database-driven placement workflow.
- Includes a **1-click Demo Role Switcher** (`Student`, `Recruiter`, `Admin`) backed by HTTP cookies so evaluators and graders can switch between all three portals immediately without manual account setup.

### `/student` — Student Portal
- **Profile & Skill Editor**: Manage academic stats (CGPA, backlogs, department) and self-assessed skill proficiencies (`1–5`).
- **Certifications Upload**: Upload certificate files to the Supabase `certificates` bucket; display verification badges once approved by Admin.
- **Resume AI Scanner**: Upload PDF resume to the Supabase `resumes` bucket, trigger `/api/resume-scan`, and display `ai_probability`, `integrity_flag`, and `signals`.
- **Live Internship Feed + What-If Simulator**: Reads from `v_student_internship_feed` with color-coded match tiers, missing/matched skill breakdowns, and an interactive **What-If Skill Simulator** on internship cards.
- **My Applications & Offer Acceptance**: Track progression across assessment rounds, launch active rounds, and accept offers with one click via the `accept_internship_offer` PostgreSQL RPC.

### `/student/practice` — Practice AI Mock Interview
- Standalone 5-question AI mock interview powered by Gemini `gemini-3.5-flash-lite` with chat/voice-ready interaction and structured rubric feedback persisted to `mock_interview_sessions`.

### `/recruiter` — Recruiter Portal
- **Post Internship Form**: Rule-based internship creation configuring `min_cgpa`, `max_backlogs`, eligible departments, deadline, weighted & mandatory skills, assessment round toggles, and AI resume threshold (`max_ai_resume_score`, `strict_ai_rejection`).
- **Auto-Ranked Applicant Leaderboard**: Reads directly from `v_recruiter_leaderboard`, pinning `Priority` (`80–100%`) candidates at the top, displaying match percentages, round scores, AI resume flags, and action buttons (`Shortlist`, `Offer`, `Reject`, etc.).

### `/admin` — Placement Admin Portal
- **Certificate Verification Queue**: Review uploaded student certificates and approve/reject them (approval fires DB trigger to mark skills verified).
- **Campus Analytics (`Recharts`)**: Visualizes `v_campus_skill_gap` and placement/rejection breakdowns across departments and skill gaps.
- **Live Audit Logs Table**: Displays real-time database activity recorded in `audit_logs` by PostgreSQL triggers.

### `/assessments/[applicationId]/*` — Official Assessment Runners
- `/assessments/[applicationId]/quant`: Timed MCQ runner sourced from `question_bank`, server-graded into `assessment_attempts`.
- `/assessments/[applicationId]/coding`: Problem prompt, language selector, test-case output panel, and Monaco Editor executing via `/api/assessments/coding`.
- `/assessments/[applicationId]/interview`: Official 5-question Gemini AI interview storing rubric scores in `mock_interview_sessions` and `assessment_attempts`.

---

## 3. Global Component: SQL & Trigger Inspector Drawer
- Fixed collapsible drawer anchored at the bottom edge of the application shell.
- Surfaces a live log of recent PostgreSQL Views queried (`v_student_internship_feed`, `v_recruiter_leaderboard`, `v_campus_skill_gap`), Triggers fired, and RPCs called (`accept_internship_offer`), allowing evaluators to inspect the underlying DBMS behavior in real time.
