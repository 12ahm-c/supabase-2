# حِوار | HIWAR — AI Engineering Workflow

**Document:** `new files/ai-workflow.md` (Phase 7)  
**Companions:** `new files/architecture.md` (Phase 1) · `new files/api-contract.md` (Phase 2) · `new files/backend-plan.md` (Phase 3) · `new files/frontend-plan.md` (Phase 4) · `new files/infra-plan.md` (Phase 5) · `new files/master-plan.md` (Phase 6)  
**Version:** MVP — Specification v2.0

**Source-of-truth hierarchy (`tasks.md`):** `cahier_charge.md` (structure, screens, UX invariants, NFRs, constraints) → content source (`Ressources.md` — see `OQ-1`) → `new files/` specifications (`architecture.md` → `api-contract.md` → `backend-plan.md` / `frontend-plan.md` / `infra-plan.md` → `master-plan.md`) → this workflow. `principales files/ai-workflow.md` is used for **document structure only** (zero ShopManager rules or tasks copied).

---

## Table of Contents

1. [Purpose and Execution Pipeline](#1-purpose-and-execution-pipeline)
2. [Agent Roles and Responsibilities](#2-agent-roles-and-responsibilities)
3. [Task Assignment, Classification, and Dependencies](#3-task-assignment-classification-and-dependencies)
4. [Context Loading Matrix (When to Read cahier_charge.md vs Ressources.md)](#4-context-loading-matrix-when-to-read-cahier_chargemd-vs-ressourcesmd)
5. [Orchestrator Workflow & Implementation Sequence](#5-orchestrator-workflow--implementation-sequence)
6. [Build Agent Execution Rules](#6-build-agent-execution-rules)
7. [Hallucination, Feature-Creep, and Content-Fabrication Prevention](#7-hallucination-feature-creep-and-content-fabrication-prevention)
8. [Verification, Testing, and Code Review / Security Audit](#8-verification-testing-and-code-review--security-audit)
9. [Error Handling, Recovery, and Rollback Protocol](#9-error-handling-recovery-and-rollback-protocol)
10. [Human Approval Points, Validation Gates, and Change Control](#10-human-approval-points-validation-gates-and-change-control)
11. [Task Prompt Templates](#11-task-prompt-templates)
12. [Phase Handshake & Documentation Synchronization](#12-phase-handshake--documentation-synchronization)

---

## 1. Purpose and Execution Pipeline

This document is the authoritative operating manual for AI agents implementing **حِوار | HIWAR** across Phases `1–9` of `new files/master-plan.md`. It enforces contract-first delivery, strict alignment with `cahier_charge.md` and `new files/`, separation of structural specifications from `Ressources.md` content (`OQ-1`), and non-negotiable domain/security/epistemic safety.

```text
User / Spec Owner
       │
       ▼
  [1. Orchestrator Agent]
   Reads master-plan.md + verifies Phase N gate & OQ dependencies
   Assigns scoped task + exact Context Loading list + allowed/forbidden files
       │
       ▼
  [2. Build Agent (Backend | Frontend | Infra/DB)]
   Reads required cahier_charge.md + Ressources.md (if content-bearing) + new files/*
   Implements minimal slice → runs lint, typecheck, unit & contract tests
       │
       ▼
  [3. Review / Security / Integrity Audit Agent (Read-Only)]
   Audits scope, contract envelope, RLS/ownership, prompt-injection safety,
   AI Zod guards, epistemic wording, and score separation
       │
       ▼
  [4. Validation Gates & Human Approval / Phase N Handshake]
   CI green + staging integration smoke + spec/OQ sign-off → unlock Phase N+1
```

---

## 2. Agent Roles and Responsibilities

| Role | Mode | Core Duties | Strict Boundaries |
|---|---|---|---|
| **Orchestrator Agent** | Planning & Coordination | Selects current Phase (`1–9`) from `master-plan.md`; checks dependencies & `OQ` gates; classifies task; builds context-loading bundle; defines allowed/forbidden paths; triggers Verification & Review agents; tracks Phase Handshake checkpoints. | Never skips Phase `N` handshake to start Phase `N+1`; never authorizes uncontracted endpoints or out-of-scope features (`master-plan.md` §8.2). |
| **Build Agent** | Read + Scoped Write | Executes one scoped Backend (`B1`–`B9`), Frontend (`F1`–`F9`), Database migration, or Infra task strictly inside Orchestrator-approved files; writes accompanying tests and docs. | Never edits outside `Allowed files`; never calls xAI Grok from frontend; never invents DTOs, tables, env vars, error codes, or `Ressources.md` content. |
| **Review / Security / Integrity Agent** | **Read-Only** | Audits diffs for scope drift, `api-contract.md` fidelity, cross-user RLS/ownership isolation, prompt-injection defense, Zod AI schema enforcement, secret exposure, and HIWAR domain invariants (§8.2). | Does **not** rewrite code directly unless separately re-tasked after findings are reviewed. |
| **Spec Verification Agent (`AGENTS.md`)** | **Read-Only Audit** | Invoked automatically whenever any file under `new files/` is created or modified to audit alignment with `cahier_charge.md`, `Ressources.md`, prior `new files/`, and zero `principales files/` leakage. | Never edits files directly; emits `PASS` / `PASS WITH NOTES` / `FAIL` report (`AGENTS.md`). |

---

## 3. Task Assignment, Classification, and Dependencies

### 3.1 Task Categories & Phase Alignment

Every assigned work item maps to a domain type, phase (`master-plan.md`), and track:

| Task Type | Master Plan Phase(s) | Primary Track | Owning Docs |
|---|---|---|---|
| `auth` | Phase 1 | Backend + Frontend + DB | `architecture.md` §7.1, `api-contract.md` §1.2–§1.3, `backend-plan.md` §8.2, §13, `frontend-plan.md` §9.2, §12.2 |
| `projects` / `files` | Phase 1–2 | Backend + Frontend + DB | `backend-plan.md` §8.3–§8.4, §17, `frontend-plan.md` §9.3–§9.5, `infra-plan.md` §6.2 |
| `documents` (analysis/correction) | Phase 2 | Backend (`B2`) + Frontend (`F2`) | `backend-plan.md` §8.5, §10, §14, `frontend-plan.md` §9.6 |
| `integrity_map` | Phase 3 | Backend (`B3`) + Frontend (`F3`) + DB | `cahier_charge.md` §3, `backend-plan.md` §8.6, `frontend-plan.md` §9.7–§9.8 |
| `stress_tests` | Phase 4 | Backend (`B4`) + Frontend (`F4`) + DB | `cahier_charge.md` §4, `backend-plan.md` §8.7, `frontend-plan.md` §9.9 |
| `sessions` (panel & questions) | Phase 5 | Backend (`B5`) + Frontend (`F5`) + DB | `cahier_charge.md` §2.3, §5, `backend-plan.md` §8.8, `frontend-plan.md` §9.10–§9.11 |
| `answers` (evaluation & follow-up) | Phase 6 | Backend (`B6`) + Frontend (`F6`) + DB | `cahier_charge.md` §5.4, `backend-plan.md` §8.9, §10, `frontend-plan.md` §9.11–§9.12 |
| `remediation` | Phase 7 | Backend (`B7`) + Frontend (`F7`) + DB | `cahier_charge.md` §6, `backend-plan.md` §8.10, `frontend-plan.md` §9.13 |
| `voice` (conditional `OQ-7`) | Phase 8 | Backend (`B8`) + Frontend (`F8`) + Storage | `cahier_charge.md` §13, §18.2.3, `backend-plan.md` §8.9, §22 B8, `frontend-plan.md` §9.11 |
| `reports` / `progress` | Phase 6 (`readiness`) & Phase 9 (`integrity` + `progress`) | Backend (`B6`/`B9`) + Frontend (`F9`) | `cahier_charge.md` §8, `backend-plan.md` §8.11–§8.12, `frontend-plan.md` §9.14–§9.16 |
| `settings` | Phase 1, 8, 9 | Backend (`B1`/`B9`) + Frontend (`F1`/`F8`) | `api-contract.md` §10–§11, `backend-plan.md` §8.13 (`D-4`), `frontend-plan.md` §9.17 |
| `infra_db_ci` | Phase 1–9 | Infra / DB | `infra-plan.md` §4–§16, `backend-plan.md` §11 |
| `ai_prompts` (17 modules) | Phase 2–7, 9 | Backend AI Layer | `cahier_charge.md` §9, `architecture.md` §8, `backend-plan.md` §10 |

### 3.2 Dependency Enforcement Rules

- **Strict sequential phase gates:** Do not assign `Phase N+1` feature tasks until `Phase N` passes its Completion Criteria (`master-plan.md` §5 & §6.1).
- **Parallel intra-phase tracks:** Within Phase `N`, Frontend (`F<N>`) proceeds immediately using `services/apiTransport.ts` contract-shaped mocks (`frontend-plan.md` §6) while Backend (`B<N>`) implements migrations, services, AI modules, and contract tests; Integration toggles `VITE_USE_MOCKS=false` once `B<N>` publishes endpoint handoff notes.
- **One PR / task = one slice:** Split backend slice, frontend screen slice, and schema/contract changes into isolated, reviewable PRs (`master-plan.md` §8.1).

---

## 4. Context Loading Matrix (When to Read `cahier_charge.md` vs `Ressources.md`)

To keep agent context minimal and prevent hallucination, every task prompt specifies **exact files to load**. Follow this explicit separation rule (`tasks.md` Rule 8):

- **Read `cahier_charge.md`** whenever designing, building, or reviewing **structure, organization, rules, or UX**: screens (`§7.2`), 10-step flow (`§7.1`), NFRs/RTL (`§7.3`, `§10`), roles/permissions (`§14`, `§15.5`), AI module boundaries & rules (`§9`), database (`§11`), REST surface (`§12`), voice rules (`§13`), acceptance criteria (`§15`), demo structure (`§17`), approvals/verifications (`§18`), or env vars (`§19`).
- **Read `Ressources.md`** *(once supplied to resolve `OQ-1`)* whenever populating or validating **actual domain content**: service names, conditions, reference documents, URLs, rubric/test question content, decision wordings, expert messages, static UI copy, or illustrative demo fixtures (`cahier_charge.md` §17). **While `OQ-1` remains unresolved (`Ressources.md` absent), agents MUST NOT invent actual content values and may only build content-agnostic structural schemas, DTO bindings, and i18n structural keys.**

| Task Context | Read from `cahier_charge.md` | Read `Ressources.md`? | Required `new files/` Context |
|---|---|---|---|
| **Backend Foundation / Auth / Files / Settings** (`Phase 1`) | `§10.1`, `§11`, `§12`, `§14`, `§15.5`, `§18.2.1`, `§19` | No (structural config only) | `architecture.md` (§5, §7, §15, §19), `api-contract.md` (§1–§2, §10–§11), `backend-plan.md` (`B1`, §11, §13, §17, §20), `infra-plan.md` (§6, §9) |
| **Document Extraction & AI Pipelines** (`Phase 2–7, 9`) | `§3–§6`, `§8`, `§9` (all output rules), `§10.1`, `§15.1–§15.4` | **Optional structural check; Required if domain taxonomy/rubrics/test templates depend on `Ressources.md` (`OQ-1`)** | `architecture.md` (§8–§11), `api-contract.md` (relevant section + Appendices A–C), `backend-plan.md` (§8–§12, §14, relevant `B2`–`B9`) |
| **Frontend Screens & UX** (`#1`–`#17`) | `§7.1–§7.3` (17 screens & UX rules), `§13` (if voice), `§15` | **Mandatory for static UI copy, guidance/expert texts, conditions, links, and demo fixtures (`#1`, `#6`–`#17` once `OQ-1` resolved)** | `api-contract.md` (consumed DTOs & errors), `frontend-plan.md` (§5–§6, matching `§9.X`, §10–§13) |
| **Database Migrations & RLS** | `§11`, `§14`, `§18.2.6` | No | `architecture.md` (§9–§10), `backend-plan.md` (§11, `D-6`, `D-11`), `infra-plan.md` (§6, §12.1) |
| **Infrastructure, CI/CD, Limits, Retention** | `§1.5`, `§10.1`, `§14`, `§15.5`, `§18.2.4–6`, `§19` | Only for volume/size calibration once provided | `infra-plan.md` (full), `master-plan.md` (phase gates) |
| **Demo Dataset / End-to-End Staging Validation** (`Phase 9`) | `§8.2`, `§15`, `§17` | **Mandatory (`OQ-1` gate)** | `master-plan.md` (`Phase 9` & §6), `frontend-plan.md` §5.2 rule 10 |

> **Never load `principales files/*` during implementation tasks.** Those files are ShopManager historical references for spec authoring only and must not influence runtime code.

---

## 5. Orchestrator Workflow & Implementation Sequence

Before dispatching any Build task, the Orchestrator executes these 10 checks in order:

1. **Locate active Phase (`1–9`)** in `new files/master-plan.md` §5 and confirm all prerequisite Phase Handshake Checkpoints are signed off.
2. **Verify External & Open-Question Gates:**
   - Phase 1 (`B1`): Is `OQ-5` (current xAI Grok docs) verified before pinning `GROK_MODEL` / `GROK_BASE_URL`?
   - Phase 2 (`B2`): Is `OQ-6` (PDF/PPTX library fidelity, no OCR) verified?
   - Phase 3 (`B3`): Is `D-6` confirmed?
   - Phase 8 (`B8`): Has `OQ-7` (`ar`/`fr`/`en` STT/TTS verification) passed? If not, keep `voiceEnabled=false` (`D-7`).
   - Phase 9 copy/demo freeze: Has `OQ-1` (`Ressources.md`) been supplied?
3. **Classify Task Type** (§3.1) and identify exact contract endpoints, AI modules (out of the 17 in `cahier_charge.md` §9.1), DB tables, or UI screens (`#1`–`#17`).
4. **Assemble Context Bundle** using the §4 Context Loading Matrix.
5. **Define Explicit File Scope:** Enumerate exact **Allowed files** and **Forbidden files** (e.g., Frontend task cannot edit `backend/**`; Document task cannot touch `sessions/`).
6. **Check Critical Escalation Triggers (§10):** If the task alters `api-contract.md`, DB schema/RLS, `.env` vars, auth/ownership rules, evaluation weights, or infra topology (`D-1`/`I-D1`), stop and route through Change Control first.
7. **Dispatch Build Task** using Template A (§11.1).
8. **Run Automated Verification:** `lint`, `typecheck`, unit tests, DTO/contract tests, and (when touched) `frontend/dist` secret scan.
9. **Dispatch Read-Only Review/Security/Integrity Audit** using Template B (§11.2) on all auth/ownership, AI pipeline, file upload, remediation, migration, or UI-invariant changes.
10. **Record Handshake Evidence** and decide pass/fix before advancing.

---

## 6. Build Agent Execution Rules

Every Build Agent executing a HIWAR task **MUST follow the 12 Execution Rules from `tasks.md`**:

1. Read relevant requirements from `cahier_charge.md` (structure & organization).
2. Read relevant actual content from `Ressources.md` (if `OQ-1` is resolved and the task touches domain copy/content).
3. Read the required specifications in `new files/`.
4. Verify phase and module dependencies before editing.
5. **Restate scope, current phase, and planned files** cleanly before writing code, then implement **only** the assigned task.
6. Verify outputs with automated checks (`lint`, `typecheck`, tests, contract schemas).
7. **Do NOT add unrequested features** (including ShopManager features or `cahier_charge.md` §1.5 exclusions).
8. **Do NOT invent actual content** not present in `Ressources.md` (or user-uploaded project files).
9. **Do NOT change Architecture silently** (keep backend modular monolith, backend-only `AIProvider`, single owner role `A-1`, in-process `D-1` runner, dual Supabase clients `D-12`).
10. **Do NOT break `new files/api-contract.md`** (paths, `{ success, data, error, meta }` envelope, Zod DTOs, pagination, error codes, `202` async polling contract).
11. **Do NOT cross task boundaries** (backend logic stays in `services/`, data queries in `repositories/`, frontend HTTP in `services/apiClient.ts`, secrets server-side only).
12. **Do NOT treat unverified assumptions or `OQ` placeholders as confirmed requirements.**

### HIWAR Mandatory Coding & Domain Guardrails

- **Backend:** Thin controllers (`parse → service → envelope`), ownership predicate derived strictly from verified Supabase JWT (`never` from request body `user_id`), Zod validation on both HTTP I/O and AI JSON outputs, `GrokProvider` isolated behind `AIProvider`, untrusted-document prompt wrapping (`cahier_charge.md` §9.3, §14), magic-byte MIME inspection (`files`), random `{user_id}/{uuid}` storage paths (`D-9`), structured JSON logs with **zero** keys/JWTs/document text/prompts (`infra-plan.md` §13.1).
- **Frontend:** Typed `apiClient.ts` + mock swap (`VITE_USE_MOCKS`), all 6 UI states (`loading`, `empty`, `error`, `success`, `save`, `recovery`), RTL (`ar`) + LTR (`fr`/`en`) logical CSS (`ms-*`, `me-*`, `ps-*`, `pe-*`), `unsupported` rendered as **"not supported in the file"** (never `"false"`), no categorical color-coded judgments on Integrity Map, Integrity vs Readiness scores never merged, `delivery = null` gracefully rendered when text-only, `selectionRationale` never displayed before answering on Screen `#11`, zero secrets in `VITE_*` or `frontend/dist`.

---

## 7. Hallucination, Feature-Creep, and Content-Fabrication Prevention

Per `tasks.md` (*"منع الهلوسة"*), if any Build or Orchestrator agent encounters missing or ambiguous information, it **MUST NOT invent details and build on top of them**.

### Mandatory Anti-Hallucination Protocol

1. **Search spec & structure references first:** Check `cahier_charge.md` and `new files/architecture.md` → `api-contract.md` → `backend-plan.md` / `frontend-plan.md` / `infra-plan.md` / `master-plan.md`.
2. **Search `Ressources.md` for actual content:** For service lists, conditions, document templates, URLs, question content, decision text, or expert messages, check `Ressources.md` before assuming anything.
3. **If missing (`OQ-1`, `OQ-5`, `OQ-6`, `OQ-7`, or undocumented field):**
   - Explicitly declare the information **unspecified / blocked by `OQ-X`**.
   - **Never fabricate content** (`service`, `condition`, `document`, `link`, `question`, `decision`, `expert message`, `page reference`, or `source URL`).
   - Only when strictly necessary for technical progress without altering product scope, use a **documented Assumption**, clearly labeled and traceable, and **never promote an Assumption into an original requirement**.
4. **Stop & Escalate:** If a needed endpoint, DTO field, status code, table column, or `.env` key is absent from `new files/api-contract.md` / `cahier_charge.md` §11 & §19, **halt implementation** and request Change Control (§10.2).

### Explicit Content & Feature Ban List

- **Prohibited domain leakage (`principales files/`):** No ShopManager entities/concepts (POS, cart, stock, SKU, debt, supplier, customer, invoice numbering, admin/employee RBAC, MongoDB, Redis, Socket.IO, FCM notifications, or scheduled cron jobs).
- **Prohibited out-of-scope features (`cahier_charge.md` §1.5, §2.2, `I-D2`):** No outcome guarantees, legal/financial/medical advice, custom model training/fine-tuning, video/avatar simulation, low-latency live voice, public project sharing/rankings, external web fact-checking claims, OCR (unless separately tested & approved), or offline authenticated PWA caching.

---

## 8. Verification, Testing, and Code Review / Security Audit

### 8.1 Automated Verification Requirements per Task

| Scope Touched | Required Checks Before Review |
|---|---|
| **Backend module** | `npm run lint`, `npm run typecheck`, module unit tests (Zod schemas, state transitions, integrity guards), DTO contract tests against `api-contract.md`. |
| **Database / Storage / Auth** | Migration dry-run on Dev/Staging Supabase + integration test proving **User A gets `404` on User B's rows and signed URLs** (`cahier_charge.md` §15.5). |
| **AI Pipeline module** | Unit test with malformed/missing-ref mock AI response confirming Zod rejection before DB write (`cahier_charge.md` §9.3) + prompt-injection adversarial test (`§14`). |
| **Frontend screen** | `npm run lint`, `npm run typecheck`, component/unit tests covering all 6 states, localized `"not supported in the file"`, RTL (`ar`) rendering check, and `frontend/dist` secret-scan check (`GROK_API_KEY`, `SUPABASE_SERVICE_ROLE_KEY`). |

### 8.2 Read-Only Review / Security / Integrity Audit Checklist

The Review/Security/Integrity Agent (`read-only`) evaluates every non-trivial PR using these HIWAR checks:

1. **Scope Drift:** All modified files match Orchestrator `Allowed files` and belong to the active Phase (`1–9`).
2. **Contract Compliance:** Paths, methods, `{ success, data, error, meta }` envelope, Zod schemas, enums, and status codes (`202` async vs `200`/`201`, `409`, `413`, `415`, `422`, `503`) match `new files/api-contract.md` identically.
3. **Auth, Ownership & RLS Isolation:** Token verified on server; client `user_id` never trusted; every query ownership-scoped; RLS enabled on any touched table; Storage objects use random `{user_id}/{uuid}` and short-lived signed URLs; zero server secrets in frontend/logs.
4. **File & Prompt-Injection Security:** Actual magic-byte MIME + `MAX_FILE_SIZE_MB` + `MAX_DOCUMENT_PAGES` verified; uploaded document text isolated as untrusted data (`cahier_charge.md` §14).
5. **AI & Epistemic Integrity:**
   - All AI responses Zod-validated before DB persistence or display; incomplete JSON never rendered.
   - `documented` rejected without traceable `SourceRef`; `contradicted` identifies both sides where applicable; `unsupported` never becomes `"false"` / `isFalse`.
   - Answers never auto-promote `user_asserted` claims to `documented`; `delivery = null` when text-only; pre-answer question rationale hidden on Screen `#11`.
   - Promise-only remediation never resolves an issue; `resolved` requires visible basis + rationale; `needs_external_verification` enforced when required.
   - Project Integrity score and Defense Readiness score remain completely unmixed (`cahier_charge.md` §8.2, §15.4).
6. **Honest Boundaries & Error Handling:** Unreadable files return `422 EXTRACTION_FAILED` cleanly; AI outages return `503 PROVIDER_*` with user-safe message; async job dedupe (`409 OPERATION_IN_PROGRESS`) and restart recovery (`D-1`) intact.

**Review Output Format:** Findings ordered by severity (`High → Medium → Low`) with exact `file:line` references, followed by Open Questions and Residual Risk summary.

---

## 9. Error Handling, Recovery, and Rollback Protocol

| Failure Situation | Agent / Operational Response |
|---|---|
| **Build or Contract test fails** | Build Agent fixes implementation to match `api-contract.md` (never alters contract tests silently to pass). Escalates to Orchestrator if contract itself is inconsistent. |
| **xAI Grok provider spec discrepancy (`OQ-5`) or API change** | Stop hardcoding; update env config (`GROK_MODEL` / `GROK_BASE_URL`) and isolate change inside `GrokProvider` behind `AIProvider`; verify Zod schema compatibility. |
| **Async job interrupted by server restart or bad deploy** | `D-1` startup recovery resets stuck `extracting`/`map_building`/`testing` rows to `failed` cleanly; roll back Node/CDN artifact via hosting release history (`infra-plan.md` §15.2). |
| **Failed DB migration on Staging/Production** | Halt promotion; never push partial schema to Production; apply tested reverse migration or restore pre-migration DB snapshot (`infra-plan.md` §11.2, `master-plan.md` §7). |
| **Spec / Task ambiguity or scope expansion mid-PR** | Stop coding immediately; document the gap or proposed Assumption; escalate to Orchestrator / Spec Owner rather than guessing. |
| **Verification (`AGENTS.md`) returns `FAIL` on spec update** | Block downstream code tasks touching that module until the `new files/*.md` spec is corrected and re-verified (`PASS` / `PASS WITH NOTES`). |

---

## 10. Human Approval Points, Validation Gates, and Change Control

### 10.1 Mandatory Human Approval Points

AI agents **MUST pause and obtain explicit human approval** at each point below:

1. **Technical Verification Gates (`cahier_charge.md` §18.2):**
   - `OQ-5` (Phase 1): Approve verified `GROK_MODEL`, `GROK_BASE_URL`, context limits, structured outputs, and xAI zero-training/data retention terms.
   - `OQ-6` (Phase 2): Approve benchmarked PDF/PPTX text-extraction libraries (and confirm OCR stays out of MVP).
   - `OQ-7` (Phase 8): Approve verified STT/TTS provider for `ar`/`fr`/`en` before enabling `voiceEnabled = true` (`D-7`).
   - `OQ-8` / `I-D4` (Phase 9): Approve calibrated Production `MAX_FILE_SIZE_MB`, `MAX_DOCUMENT_PAGES`, `MAX_QUESTIONS_PER_SESSION`, and hosting domain/CDN/Node vendors.
2. **Content & Spec Confirmations:**
   - `OQ-1`: User/Spec Owner provides `Ressources.md` before static copy/demo project freeze (Phase 9).
   - `D-6`: Confirm `project_issues` unification mapping before locking Phase 3 migrations.
3. **Architecture, Contract, Schema, and `.env` Changes:** Any change to `api-contract.md`, DB tables/RLS, or the 11 server `.env` keys (`cahier_charge.md` §19).
4. **Release & Infrastructure Gates:**
   - Phase `N` Handshake sign-off before opening Phase `N+1`.
   - Staging backup restore drill verification + Production SQL migrations + **Manual Production Deploy Approval** (`infra-plan.md` §11.2).

### 10.2 Change Control Flow

1. Raise explicit change proposal stating: what changes, which `cahier_charge.md` / `Ressources.md` requirement mandates it, impact on Backend/Frontend/DB/Infra, and rollback plan.
2. Update affected specification document(s) in `new files/` **first** (`architecture.md` → `api-contract.md` → plans).
3. Run the **Verification Agent (`AGENTS.md`)** on modified `new files/` documents (`PASS` / `PASS WITH NOTES` required).
4. Execute isolated schema/contract PR before parallel implementation PRs consume the change.

---

## 11. Task Prompt Templates

### 11.1 Build Task Template (HIWAR)

```md
Task: <short imperative title>
Phase: <1–9 from new files/master-plan.md>
Track: <Backend | Frontend | Database | Integration | Infra | AI Prompts>
Type: <auth | projects | files | documents | integrity_map | stress_tests | sessions | answers | remediation | reports | progress | settings | voice | infra_db_ci>

Context to Read First:
- cahier_charge.md: <exact sections, e.g. §3, §9.3, §15.1>
- Ressources.md: <Required (specify exact items) | N/A — structural task only; do not invent content (OQ-1)>
- new files/master-plan.md (Phase <N> section & §6 DoD)
- new files/api-contract.md (<exact endpoints & Appendices>)
- new files/<backend-plan.md | frontend-plan.md | infra-plan.md> (<exact sections>)

Scope:
- <exact endpoints, screens (#1–#17), AI modules (#1–#17), or DB tables/RLS>

Allowed files:
- <exact paths>

Forbidden files:
- <paths — always include cahier_charge.md, principales files/*, and unrelated phases/modules>

Mandatory Guardrails:
- No unapproved endpoints, DTO fields, tables, env vars, dependencies, or features.
- No fabricated domain content (`OQ-1`) or page/source references.
- Preserve ownership checks, Zod validation, RTL/LTR, and HIWAR wording/score-separation invariants.
- Stop and escalate if blocked by missing spec details or open gate (`OQ-*`).

Acceptance Criteria:
- <exact test commands + Phase N completion criteria items>

Before Editing:
- Restate scope, Phase <N>, and list exact files to create/modify.
```

### 11.2 Read-Only Review / Security / Integrity Audit Template

```md
Review this change as READ-ONLY (do not modify files).
Target Phase & Scope: Phase <1–9> — <PR / file list>

Audit Checklist (`new files/ai-workflow.md` §8.2):
1. Scope drift against Orchestrator Allowed files and active Phase.
2. Exact compliance with `new files/api-contract.md` (routes, envelope, DTOs, error codes, async 202/polling).
3. Auth/RLS/Storage security (server-derived user_id, cross-user 404 isolation, magic-byte MIME, random paths, short-lived signed URLs, zero browser/log secrets).
4. AI safety & prompt-injection defense (untrusted file framing, Zod validation before storage/UI, no partial JSON).
5. HIWAR epistemic & separation invariants (`documented` requires SourceRef; `unsupported` = "not supported in the file", never "false"; promise-only remediation stays unresolved; Integrity vs Readiness scores strictly separated; no pre-answer rationale leak).
6. Test coverage gaps (unit, contract, integration, RLS isolation, prompt injection, RTL/a11y).

Output Format:
1. Findings ordered High → Medium → Low with exact `file:line` references.
2. Open questions / unverified assumptions (`OQ-*`).
3. Residual risk summary and Verdict (`APPROVE` | `CHANGES REQUESTED`).
```

---

## 12. Phase Handshake & Documentation Synchronization

1. **No Forward Leakage:** Phases execute strictly `1 → 2 → ... → 9` (`master-plan.md` §3). Phase `N+1` starts only after every Completion Criterion for Phase `N` is verified green in CI and Staging integration.
2. **Documentation Sync Rule:** Whenever implementation uncovers a verified bug or clarification (e.g., pinning `OQ-5`, `OQ-6`, `OQ-7`, calibrating `I-D4` limits, or confirming `D-6`), update `new files/` specifications in the same change cycle and re-run the `AGENTS.md` Verification Agent.
3. **Final MVP Sign-Off:** Before Production launch, confirm every check in `master-plan.md` §6.2, `cahier_charge.md` §15.1–§15.5, §17 (Judge Demo), and `infra-plan.md` §14.

---

**End of Phase 7 deliverable.** Phases `1–7` of `tasks.md` are now specified end-to-end under `new files/`, maintaining complete traceability from `cahier_charge.md` through execution and AI-agent governance.
