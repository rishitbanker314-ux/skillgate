# SkillGate Engineering Rules & Guardrails

These rules are mandatory for every file, API route, Server Action, and UI component implemented in SkillGate.

---

## 1. Database-First Business Logic (Zero Frontend Rule Duplication)
- **NEVER** calculate CGPA cutoffs, backlog cutoffs, department eligibility, weighted skill match percentages, tier classifications, or round pass/fail advancement in frontend JavaScript, React state, or client components.
- Always read pre-computed eligibility, match scores, skill gaps, rankings, and analytics directly from the authoritative PostgreSQL Views:
  - `v_student_internship_feed`
  - `v_recruiter_leaderboard`
  - `v_campus_skill_gap`
- Let PostgreSQL triggers compute statuses and audit entries automatically on `INSERT` and `UPDATE` operations.
- Offer acceptance must always execute via the atomic PostgreSQL RPC `accept_internship_offer` (never via multi-step client-side mutations).

---

## 2. Strict Schema Fidelity
- **NEVER** invent, guess, or alias table names, column names, enum values, view names, trigger names, or RPC signatures.
- Always consult `docs/database.md` and match all identifiers **100% verbatim**.
- Before writing any query, Server Action, API route, or TypeScript database interface, verify every field against `docs/database.md`.

---

## 3. Gemini AI SDK & Model Policy
- Always use the official `@google/genai` SDK.
- Always use model `"gemini-3.5-flash-lite"`.
- **NEVER** use deprecated Gemini 1.5 or 2.5 models, or legacy `@google/generative-ai` packages.
- For resume PDF analysis in `/api/resume-scan`:
  - Pass the uploaded PDF buffer directly to Gemini as inline base64 data with `mimeType: "application/pdf"`.
  - **NEVER** introduce external Node PDF parsing libraries (`pdf-parse`, `pdfjs-dist`, etc.).
  - Request structured JSON output containing `ai_probability`, `integrity_flag`, and `signals`.

---

## 4. External Compiler API Policy
- Coding round execution in `/api/assessments/coding` must call:
  - `https://api.onlinecompiler.io/api/v2/piston/execute`
- Pass the API key in the `Authorization` header as the **bare key** (`Authorization: process.env.ONLINECOMPILER_API_KEY`) with **no** `Bearer ` prefix.

---

## 5. Server-Side Secret Isolation
- Keep all privileged secrets strictly server-side (Next.js Route Handlers and Server Actions only):
  - `SUPABASE_SERVICE_ROLE_KEY`
  - `GEMINI_API_KEY`
  - `ONLINECOMPILER_API_KEY`
- Never expose these keys in `NEXT_PUBLIC_*` environment variables, Client Components (`"use client"`), or serialized props sent to the browser.

---

## 6. TypeScript, Modularity & Build Hygiene
- Keep UI components modular, single-purpose, and strictly typed in TypeScript (no `any` leaks across database boundaries).
- Keep Supabase client helpers cleanly separated between browser client (`NEXT_PUBLIC_SUPABASE_URL` + `NEXT_PUBLIC_SUPABASE_ANON_KEY`), SSR server client (`@supabase/ssr`), and privileged service-role server client (`SUPABASE_SERVICE_ROLE_KEY`).
- Verify `npm run dev` and/or `npm run build` compiles cleanly without TypeScript or ESLint errors after every implementation step.
