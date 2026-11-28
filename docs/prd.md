# Product Requirements Document (PRD): SkillGate

## 1. Project Overview
- **Project Name**: SkillGate — Database-Driven Student Skills & Internship Management Platform
- **Problem Statement**: Campus placement and internship workflows often rely on fragmented spreadsheets, manual eligibility checks, unverified self-reported skills, and opaque shortlisting. SkillGate centralizes student skills, recruiter internship criteria, automated multi-stage matching, online assessments, and placement oversight inside a PostgreSQL-first architecture.
- **Core Architectural Principle**: All business-critical eligibility, weighted matching, round progression, offer acceptance, and audit logging rules are enforced directly inside PostgreSQL (via Views, Triggers, and RPC functions), while Next.js serves as a reactive presentation and API orchestration layer.

---

## 2. User Portals & Routes

| Portal / Experience | Route(s) | Primary Responsibilities |
| --- | --- | --- |
| **Landing & Demo Switcher** | `/` | Platform overview and 1-click Demo Role Switcher (`Student`, `Recruiter`, `Admin`) backed by cookies for instant evaluation across all 3 portals. |
| **Student Portal** | `/student` | Profile & skill proficiency editor, certificate uploads, resume AI integrity scanning, live internship feed with interactive What-If Skill Simulator, application status tracking, and one-click offer acceptance. |
| **Practice Interview** | `/student/practice` | Standalone AI Mock Interview practice mode (5-question structured session with rubric feedback). |
| **Recruiter Portal** | `/recruiter` | Rule-based internship posting (hard cutoffs, skill weights, round toggles, AI resume threshold) and auto-ranked applicant leaderboard (`v_recruiter_leaderboard`) with status advancement actions. |
| **Placement Admin Portal** | `/admin` | Certificate verification queue (approval triggers skill verification in PostgreSQL), campus skill-gap & rejection analytics (`v_campus_skill_gap`), and live `audit_logs` inspection. |
| **Assessment Runners** | `/assessments/[applicationId]/quant`<br>`/assessments/[applicationId]/coding`<br>`/assessments/[applicationId]/interview` | Official timed Quant Aptitude MCQs, Monaco-based Coding Round, and 5-question AI Mock Interview tied to an active application. |

---

## 3. Core Matching Engine (Enforced Inside PostgreSQL)

### Stage 1: Hard Cutoffs (Immediate Auto-Reject)
When evaluating a student against an internship (on feed view or application `INSERT`), PostgreSQL immediately rejects candidates failing any hard constraint:
1. **CGPA Cutoff**: Student CGPA is below `min_cgpa`.
2. **Active Backlogs**: Student `active_backlogs` exceeds `max_backlogs`.
3. **Department Eligibility**: Student department is not in the internship's eligible departments.
4. **Application Deadline**: Current timestamp is past the internship deadline.
5. **Placement Lock**: Student is already placed.
6. **Mandatory Skills**: Student is missing any skill flagged with `is_mandatory = true` for the internship.
7. **Strict AI Resume Policy**: `strict_ai_rejection` is enabled and the student's resume AI probability score exceeds `max_ai_resume_score`.

### Stage 2: Weighted Skill Match %
For candidates passing Stage 1 hard cutoffs, PostgreSQL computes the match percentage:
- **Weighted Proficiency Score**: Weighted sum of matched internship skills scaled by the student's proficiency level (`1–5`).
- **Admin Verification Boost**: `+10%` verification boost applied for admin-verified skills.
- **Cap**: Total match score is capped at `100%`.

### Match Tiers & Automated Status Assignment
| Match % Range | Tier Label | System Outcome |
| --- | --- | --- |
| `0–9%` | **No Alignment** | Immediate Auto-Reject. |
| `10–39%` | **Low Match** | Auto-Reject below company threshold, accompanied by a structured Skill Gap list. |
| `40–59%` | **Borderline** | Placed on Waitlist (`Waitlisted`). |
| `60–79%` | **Strong Match** | Shortlisted / automatically enters the first enabled assessment round (`Quant_Round`, `Coding_Round`, or `Mock_Interview`), or becomes `Recruiter_Ready` if no rounds are enabled. |
| `80–100%` | **Priority Candidate** | Shortlisted / enters first enabled round and pinned to the top of the recruiter leaderboard. |

---

## 4. Five Integrated Feature Modules

### Module 1: Certifications Upload & Verification
- Students upload proof of certifications to the Supabase Storage `certificates` bucket.
- Placement Admins review pending submissions in `/admin`.
- Admin approval updates the certificate record, which triggers PostgreSQL to mark the corresponding student skill as verified (unlocking the `+10%` verification boost in Stage 2 matching).

### Module 2: AI Detector in Resume
- Students upload PDF resumes to the Supabase Storage `resumes` bucket.
- Server route `/api/resume-scan` reads the PDF buffer and sends it directly to Gemini (`gemini-3.5-flash-lite`) as inline base64 data (`mimeType: "application/pdf"`).
- Gemini returns structured JSON containing:
  - `ai_probability` (numeric score)
  - `integrity_flag` (classification / status)
  - `signals` (specific observations detected in the resume)
- Results are persisted in PostgreSQL and enforced against internship `max_ai_resume_score` and `strict_ai_rejection` rules.

### Module 3: Quant Aptitude Round
- Official runner at `/assessments/[applicationId]/quant`.
- Loads timed multiple-choice questions from `question_bank`.
- Submissions are graded strictly server-side and recorded in `assessment_attempts`, triggering PostgreSQL round-advancement logic.

### Module 4: Coding Round
- Official runner at `/assessments/[applicationId]/coding` powered by `@monaco-editor/react`.
- Code execution requests are routed through `/api/assessments/coding`, which calls `https://api.onlinecompiler.io/api/v2/piston/execute`.
- Uses the authentication header `Authorization: process.env.ONLINECOMPILER_API_KEY` (bare key with **no** `Bearer ` prefix).
- Evaluates test cases server-side and stores results in `assessment_attempts`.

### Module 5: AI Mock Interview
- Available both as an official application round (`/assessments/[applicationId]/interview`) and as standalone practice (`/student/practice`).
- Conducts a 5-question structured chat/voice interview using Gemini `gemini-3.5-flash-lite`.
- Generates a structured JSON evaluation rubric saved into `mock_interview_sessions`, and for official rounds records the outcome into `assessment_attempts`.

---

## 5. Standout DBMS Showcase Features
1. **Interactive "What-If Skill Simulator"**: On internship feed cards in `/student`, students can hypothetically toggle or adjust skill proficiencies / verification states to preview how their match tier and eligibility respond—clearly distinguished from live persisted DB evaluations.
2. **Atomic Offer Acceptance RPC**: One-click offer acceptance invokes the PostgreSQL RPC `accept_internship_offer`, atomically updating the accepted application, marking the student as placed, and handling side effects inside a single database transaction.
3. **Collapsible "SQL & Trigger Inspector" Drawer**: Fixed at the bottom edge of the UI across portals, displaying the exact PostgreSQL Views (`v_*`), Triggers, and RPCs executed during recent user actions for live DBMS inspection.
