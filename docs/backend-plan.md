# حِوار | HIWAR — Backend Team Plan

**Document:** `new files/backend-plan.md` (Phase 3)
**Companions:** `new files/architecture.md` (Phase 1) · `new files/api-contract.md` (Phase 2)
**Version:** MVP — Specification v2.0

**Source-of-truth hierarchy:** `cahier_charge.md` (structure & organization) → content source (`Ressources.md` — see OQ-1) → `new files/architecture.md` → `new files/api-contract.md` → this document.

> This is a **HOW** document. It never overrides the API contract or the architecture. Where this plan and either of them disagree, the contract/architecture wins and this plan is corrected. Any deviation must be discussed and approved **before** code is written.

> **Content note (OQ-1):** the project's actual content source (`Ressources.md`) is missing from this repository. This plan therefore defines **how the backend stores, serves, and validates each content category** (documents, map items, test questions, decisions, expert/rationale messages, remediation, reports, references) derived from `cahier_charge.md` §3–§8 (via architecture §13.1). It does **not** invent any content value (service names, questions, figures, links, messages). Those values are loaded through the normal ingestion path once OQ-1 is resolved.

---

## Table of Contents

1. [Purpose](#1-purpose)
2. [Sources of Truth](#2-sources-of-truth)
3. [Ownership](#3-ownership)
4. [Runtime and Local Dependencies](#4-runtime-and-local-dependencies)
5. [Backend Rules](#5-backend-rules)
6. [Contract Compatibility Rule](#6-contract-compatibility-rule)
7. [Concern Coverage Map (tasks.md checklist)](#7-concern-coverage-map-tasksmd-checklist)
8. [Backend Module Map](#8-backend-module-map)
9. [Actual Content the Backend Handles](#9-actual-content-the-backend-handles)
10. [AI Layer](#10-ai-layer)
11. [Data Access Layer](#11-data-access-layer)
12. [Validation](#12-validation)
13. [Authentication, Authorization, Permissions](#13-authentication-authorization-permissions)
14. [Background Jobs (OQ-9)](#14-background-jobs-oq-9)
15. [Events and Notifications](#15-events-and-notifications)
16. [Integrations](#16-integrations)
17. [File Handling](#17-file-handling)
18. [Caching](#18-caching)
19. [Logging, Metrics, Error Handling](#19-logging-metrics-error-handling)
20. [Security](#20-security)
21. [Testing](#21-testing)
22. [Implementation Plan (B1–B9)](#22-implementation-plan-b1b9)
23. [Backend Definition of Done](#23-backend-definition-of-done)
24. [Phase 3 Decisions and Open Questions](#24-phase-3-decisions-and-open-questions)
25. [Appendix A — Endpoint → Module → Service → Build Phase](#appendix-a--endpoint--module--service--build-phase)
26. [Appendix B — Traceability to cahier_charge.md](#appendix-b--traceability-to-cahier_chargemd)

---

## 1. Purpose

This document lets the backend team (human or AI agent) build the HIWAR backend in parallel with the frontend **without re-analysing the product from scratch**. It maps every requirement in `cahier_charge.md` to:

- a logical backend module with a single responsibility,
- the exact contract endpoints it serves,
- the data it reads/writes,
- the AI responsibility modules it calls,
- the order in which it is built.

**What the backend is responsible for (architectural framing):** Node.js + Express monolith (architecture P1) that owns business logic, validation, files, and all xAI Grok calls (architecture §2.3 boundary rule; `cahier_charge.md` §10.1). The frontend renders; it never calls Grok and never holds service-role keys.

**Non-goals of this plan:** defining product content (OQ-1), redefining endpoints (Phase 2 owns them), choosing hosting (Phase 5), sequencing teams/demo (Phase 6), authoring prompts in final form (Phase 7 builds on §10 here).

---

## 2. Sources of Truth

| Priority | Document | Governs in this plan |
|---|---|---|
| 1 | `cahier_charge.md` | Product scope, integrity model (§3), stress tests (§4), defense engine (§5), remediation (§6), journey/screens (§7), reports (§8), AI architecture & output rules (§9), technology (§10), database (§11), REST surface (§12), voice (§13), security (§14), acceptance criteria (§15), build order (§16), approvals/verifications (§18), env vars (§19) |
| 2 | Content source (`Ressources.md`) | Actual content values — **missing (OQ-1)**; no value is invented in this plan |
| 3 | `new files/architecture.md` | Module boundaries (§7), AI modules (§8), data model (§9–§10), flows (§11), security (§15), reliability (§16), env (§19), assumptions A-1..A-4, OQ register (§21) |
| 4 | `new files/api-contract.md` | 26 endpoints, request/response shapes, DTOs (Appendix A), enums (Appendix B), error codes (§1.6), state machines (§12), dedupe matrix (§12.5) |
| — | `principales files/backend-plan.md` | **Methodology only** (document organization: purpose → ownership → runtime → rules → contract-compatibility → phase-by-phase → DoD). No feature, model, role, or technology is copied from it. |

---

## 3. Ownership

**Backend owns:**

- `backend/src/**` — Node.js + Express monolith (modules, AI layer, middleware, DB access, jobs, utils).
- `backend/src/db/migrations/**` — schema migrations and RLS policies.
- Backend unit, integration, and contract tests.
- Shared request/response TypeScript types generated from the contract's DTOs, in coordination with the frontend (frontend consumes them; it does not define them).

**Backend must not:**

- Edit frontend UI code unless explicitly assigned.
- Introduce endpoints, DTO fields, schema columns, error codes, env variables, or business rules that are not derived from `cahier_charge.md`, the architecture, or the API contract.
- Store secrets, uploads, or durable state on the API filesystem (files go to Supabase Storage; state goes to PostgreSQL).

> `frontend/` and `backend/` folder names are indicative (architecture §6); the **module boundaries and endpoint contracts are normative**.

---

## 4. Runtime and Local Dependencies

Run the full stack from the repository root (workspace scripts — exact script names finalized in Phase 6):

```bash
npm run dev        # frontend + backend
npm run dev:backend
```

**Local dependencies** (all approved by `cahier_charge.md` §10.1 / §19):

```text
Supabase project (PostgreSQL + Auth + Storage)  — SUPABASE_URL / SUPABASE_ANON_KEY / SUPABASE_SERVICE_ROLE_KEY
xAI Grok API                                    — GROK_API_KEY / GROK_MODEL / GROK_BASE_URL
```

- No additional backend infrastructure is required (no queues, caches, or realtime channels — architecture §16, §20).
- The `.env` file lives on the server only and is never committed (`cahier_charge.md` §19).
- `GROK_MODEL` and `GROK_BASE_URL` are set from current xAI documentation at implementation (OQ-5); they are **never hard-coded**.

---

## 5. Backend Rules

1. **Thin controllers:** parse request → call service → format response. No business rules in controllers or routes.
2. **Services own business logic and state machines.** Every rule cited in this plan has a `cahier_charge.md` or architecture reference; rules without a reference do not exist.
3. **Data access is isolated** in repositories (`db/`) that always apply ownership predicates; services never build raw queries inline.
4. **Every response uses the contract envelope** `{ success, data, error, meta }` (contract §1.4); `meta` only for paginated lists.
5. **Error codes match the contract exactly** (§1.6). No ad-hoc codes. Validation errors always carry `error.fields`.
6. **The server derives the user from the token.** A client-supplied `user_id` is ignored everywhere (contract §1.2; `cahier_charge.md` §12).
7. **AI output is Zod-validated before storage or display.** A schema failure fails the operation; nothing partial is persisted or rendered (`cahier_charge.md` §9.3).
8. **No fabrication:** no invented evidence, figures, sources, page/slide references, or confidence presented as certainty (`cahier_charge.md` §9.3).
9. **Separation of concerns:** project-integrity concerns (map, tests) and owner-readiness concerns (sessions, evaluations) never share a score (architecture P8; `cahier_charge.md` §8.2, §15.4).
10. **No dependency, env var, table, or endpoint is added without a documented source and, where this plan says so, an approved decision (D-x) in §24.**

---

## 6. Contract Compatibility Rule

The backend implements the **exact structure** of `new files/api-contract.md`, so frontend contract-shaped mocks can be replaced with real calls without rewriting screens.

Compatibility obligations:

- Every implemented path, method, auth requirement, request body, query parameter, response body, pagination shape, status code, and error code matches the contract.
- IDs are UUID strings; timestamps are ISO 8601 UTC strings.
- List endpoints are offset-paginated (`page`, `limit`, `total`); default `limit=20`, max `100` (contract §1.7).
- `202 Accepted` is used only where the contract documents async starts; polling is always `GET /api/projects/:id` (§1.9) or the documented session endpoints.
- DTO field names, enum spellings, and boundary rules (e.g., `unsupported` never rendered as "false") are reproduced exactly (contract Appendix A/B).
- If backend behaviour cannot match the contract, **stop and request contract clarification** — do not silently diverge.
- **Frontend handoff:** when an endpoint is complete, provide endpoint name, auth requirement, success-shape example, supported error codes, and seed/test data.

---

## 7. Concern Coverage Map (tasks.md checklist)

| Concern (tasks.md) | Where handled in this plan |
|---|---|
| Modules | §8 (8.2–8.13) |
| Services | §8 (per module), §10 (AI services) |
| Controllers | §8.14 (pattern applied to every module) |
| Routes | §8 (per module: linked API), Appendix A |
| Business logic | §5, §8, §14 (state machines), §24 (decisions) |
| Data access | §11 |
| Models (reflecting actual content) | §9, §11.2, §11.5 |
| Validation | §12 |
| Authentication | §13 |
| Authorization | §13 |
| Permissions | §13 |
| Background jobs | §14 |
| Events | §15 (explicitly none in MVP) |
| Notifications | §15 (explicitly none in MVP) |
| Integrations | §16 |
| File handling | §17 |
| Caching | §18 |
| Logging | §19 |
| Error handling | §19 |
| Security | §20 |
| Testing | §21 |
| Implementation order | §22 + Appendix A |

---

## 8. Backend Module Map

### 8.1 Overview

All modules live in `backend/src/modules/<name>/` with the uniform internal layout: `*.routes.ts` (route table only) → `*.controller.ts` (parse/format only) → `*.service.ts` (business logic) → `*.repository.ts` (ownership-scoped data access) + `*.schemas.ts` (Zod input/output). Cross-module calls go service→service, never route→repository.

| # | Module | Responsibility (one line) | Contract endpoints | Data owned | Build phase |
|---|---|---|---|---|---|
| 1 | auth | Verify Supabase session; expose user context; bootstrap profile | (middleware only; no login routes — contract §1.2) | `profiles` | B1 |
| 2 | projects | Create/list/read/update project records and their processing state | `POST/GET /api/projects`, `GET/PATCH /api/projects/:id` | `projects` | B1 |
| 3 | files | Accept, verify, store, and serve uploaded files safely | (used by `POST /api/projects` multipart) | Storage bucket + `projects.original_file_path`, `original_file_name`, `file_type` | B1 |
| 4 | documents | Extract text with page/slide refs; initial analysis; correction with retained source | `POST /api/projects/:id/analyze` | `projects.extracted_text`, `analysis_json`, `processing_status`, `processing_error` | B2 |
| 5 | integrityMap | Build/serve/correct the integrity map with revisions | `POST/GET/PATCH /api/projects/:id/integrity-map` | `project_claims`, `project_evidence`, `claim_evidence_links`, `project_assumptions`, `project_dependencies`, `project_issues`, `project_map_revisions` | B3 |
| 6 | stressTests | Plan/run suitable tests; list test runs; rank and serve gaps | `POST /api/projects/:id/stress-test`, `GET /api/projects/:id/stress-tests`, `GET /api/projects/:id/issues` | `stress_tests`, `project_issues` (ranking/status) | B4 |
| 7 | sessions | Session settings, start, one-question-at-a-time flow, follow-ups, finish | `POST /api/sessions`, `GET /api/sessions/:id`, `POST /api/sessions/:id/start`, `POST /api/sessions/:id/next`, `POST /api/sessions/:id/finish` | `sessions`, `session_questions` | B5 |
| 8 | answers | Receive text/transcribed answers; evaluate; link answers to issues; update map/skills without epistemic promotion | `POST /api/sessions/:id/answer`, `POST /api/sessions/:id/audio-answer` | `answers`, `evaluations`, `answer_issue_links` | B6 (voice part B8) |
| 9 | remediation | Record/review remediation actions; enforce transitions; retest weak points | `POST /api/issues/:id/remediation` | `remediation_actions` + history fields | B7 |
| 10 | reports | Generate and serve the two **separate** reports | `GET /api/projects/:id/integrity-report`, `GET /api/sessions/:id/readiness-report`, `GET /api/sessions/:id/report` (alias) | `project_integrity_reports`, `session_reports` | B6 (readiness persistence) / B9 (integrity + polish) |
| 11 | progress | Aggregate skill/session progress for the caller | `GET /api/users/me/progress` | `user_skill_profiles`, `session_reports` | B9 |
| 12 | settings | Language, audio preference, limits display | `GET/PUT /api/users/me/settings`, `GET /api/config/limits` | `profiles.preferences` (D-4) | B1 (config/limits) / B9 (user settings polish) |
| 13 | middlewares | auth, ownership, validate, limits, error, metrics | cross-cutting | — | B1 |

> **Notifications and realtime events are not modules** — see §15.

---

### 8.2 auth

- **Responsibility:** Validate the Supabase Auth bearer token on every protected route; attach `{ userId, email }` to the request context; ensure a `profiles` row exists for the user (bootstrap on first authenticated request).
- **Relations:** consumed by every module via middleware; writes only `profiles`.
- **Requirements:** `cahier_charge.md` §2.1 (registration/sign-in), §12 (auth + server-side checks), §14; contract §1.2–§1.3.
- **Actual content:** user account identity only (no product content).
- **Linked API:** none directly — registration/sign-in happen through **Supabase Auth from the frontend** (contract §1.2). The backend exposes no login/signup/logout routes.
- **Data:** `profiles` (retained table — `cahier_charge.md` §11/§11.2) with `id` (= `auth.users.id`), plus `preferences` JSONB (D-4).
- **Rules:** `401 AUTH_REQUIRED` (no token), `401 TOKEN_EXPIRED`, `401 TOKEN_INVALID`; never trust client `user_id`; no role claim — single role (A-1).
- **Order:** B1 — everything else depends on it.

---

### 8.3 projects

- **Responsibility:** Create a project (text or file), list/read the caller's projects, update project-level content with retained change source, expose `processing_status`/`processing_error` for polling.
- **Relations:** `files` (multipart branch), `documents` (analysis), `integrityMap`/`sessions`/`reports` (downstream; they read ownership through `projects.user_id`).
- **Requirements:** `cahier_charge.md` §2.1, §11.1 (`projects`), §12 rows 1–3, §15.1; contract §2.1–§2.4.
- **Actual content:** project documents' extracted text and analysis excerpts (content model §9) — values from `Ressources.md` at ingestion (OQ-1), never hard-coded.
- **Linked API:** `POST /api/projects` (JSON text ≥200 chars, or multipart `file`), `GET /api/projects` (pagination, `search` on title, `processingStatus` filter, whitelisted `sort`), `GET /api/projects/:id` (project DTO incl. `extractedText` + `analysis` block with `excerpts` + `mapRevision` + sessions + `issueCounts` — the async polling & review endpoint), `PATCH /api/projects/:id` (title/description/extracted-text correction with `changeSource` + revision record).
- **Data:** `projects` — `id`, `user_id`, `title`, `description`, `original_file_path`, `original_file_name` (D-9), `file_type`, `extracted_text`, `analysis_json`, `processing_status`, `processing_error` (contract-required, A.1/§12.1), `language` (contract A.1), timestamps.
- **Rules:** ownership from token only; `404 NOT_FOUND` for foreign/missing resources (contract §1.3); `PATCH` requires analysis completed (`409 INVALID_STATE`) and writes a `project_map_revisions` change record with `source_type = user_correction` (contract §2.4, D-11).
- **Order:** B1 (CRUD + polling shape), extended in B2 (`PATCH` correction).

---

### 8.4 files

- **Responsibility:** Accept uploads; verify **actual MIME type** (magic-byte sniffing, never extension) and size; enforce configured limits; store under a random object name; serve only via short-lived signed URLs; hand extracted bytes to `documents`.
- **Relations:** `projects` (multipart creation), `documents` (extraction source).
- **Requirements:** `cahier_charge.md` §10.1 (limits shown before upload, server checks), §14 (random names, signed URLs, blocked types), §15.5; contract §1.10.
- **Actual content:** uploaded PDF/PPTX/TXT documents (content model §9); no content rendering here.
- **Linked API:** used inside `POST /api/projects` (multipart branch); no standalone file endpoints exist in the contract.
- **Data:** Supabase Storage object + `projects.original_file_path`, `original_file_name` (display only), `file_type`.
- **Rules:** allowed MIME `application/pdf`, `application/vnd.openxmlformats-officedocument.presentationml.presentation`, `text/plain`; size limit `MAX_FILE_SIZE_MB` → `413 FILE_TOO_LARGE`; wrong MIME → `415 UNSUPPORTED_FILE_TYPE`; random object names (`{user_id}/{uuid}`); signed URLs with a short constant TTL; page/slide ceiling `MAX_DOCUMENT_PAGES` enforced at analysis time with a clear message (contract §1.10).
- **Order:** B1 (upload path needed for project creation).

---

### 8.5 documents

- **Responsibility:** Extract text preserving page/slide references where possible; split long documents without losing references; run the initial Document Analyzer (summary, excerpts, references); expose clear failure states; apply user extraction corrections with retained source.
- **Relations:** reads `files` output and `projects` rows; calls AI module 1; feeds `integrityMap`.
- **Requirements:** `cahier_charge.md` §2.1–§2.2 (no OCR claims), §9.3 (corrections + source), §10.1 (chunking, reuse), §15.1; contract §3.1; architecture §7.3, §11.1.
- **Actual content:** document text, excerpts, page/slide references (content model §9) — produced only from the actual file; unreadable pages are reported, never invented (§2.2).
- **Linked API:** `POST /api/projects/:id/analyze` (async, D-3) with `forceRerun`; polling via `GET /api/projects/:id`.
- **Data:** `projects.extracted_text`, `analysis_json` (Zod-validated `AnalysisOutput`), `processing_status`, `processing_error`.
- **Rules:** duplicate in-flight analyze → `409 OPERATION_IN_PROGRESS`; completed analyze without `forceRerun` → `200` existing result (contract §12.5); un-extractable file → `422 EXTRACTION_FAILED` with a message stating the file could not be read; provider failure → `503 PROVIDER_*`; `forceRerun` records the superseded analysis.
- **Order:** B2 — depends on B1 (`files`, `projects`, job runner).

---

### 8.6 integrityMap

- **Responsibility:** Create/rebuild the map (claims, evidence, assumptions, risks/constraints, dependencies, contradictions, unknowns) with stable IDs, epistemic status, confidence, importance, rationale, source refs, relationships; serve it with its revision; accept corrections and source-backed clarifications; preserve revision history.
- **Relations:** consumes `documents` output; calls AI modules 2–7; consumed by `stressTests`, `sessions`, `reports`; receives updates from `answers` (module 13, `session_update`) and `remediation`.
- **Requirements:** `cahier_charge.md` §3 (types, statuses, fields, traceability), §9.1 (modules 2–7, 13), §9.3, §11.1, §15.1; contract §4; architecture §7.4, §11.2.
- **Actual content:** map items and their source references (content model §9); item texts/summaries derive from the project document and user input — never fabricated.
- **Linked API:** `POST` (mode `create|rebuild`, async), `GET` (revision, type/epistemic/importance filters, relations), `PATCH` (item correction/clarification, revision bump).
- **Data:** `project_claims`, `project_evidence`, `claim_evidence_links`, `project_assumptions`, `project_dependencies`, `project_issues`, `project_map_revisions` (with `snapshot_json` — D-11).
- **Rules:** `create` on existing map → `409 INVALID_STATE`; `rebuild` preserves still-valid user corrections and bumps the revision; `PATCH` setting `epistemicStatus=documented` **requires** a traceable `sourceRef` else `400 VALIDATION_ERROR`; `contradicted` requires both sides; a user assertion alone never becomes `documented`; `GET` assembles the MapItemDTO union per **D-6**; wording rule: `unsupported` is served as a status, never as "false" (contract §4.2).
- **Order:** B3 — depends on B2.

---

### 8.7 stressTests

- **Responsibility:** Plan suitable tests (project type, maturity, available items) with **explained selection**; run them linked to specific map items; persist targeted items, hypothesis, source inputs, result, confidence, rationale, missing information, next status; rank gaps by importance.
- **Relations:** reads map; produces `stress_tests` and ranked `project_issues` consumed by `sessions`, `remediation`, `reports`.
- **Requirements:** `cahier_charge.md` §4 (8 types; MVP ≥3: evidence, assumptions, scenarios), §11.1, §15.2; contract §5; architecture §7.5, §8.6.
- **Actual content:** test prompts/selections/results (content model §9); What-if tests operate **only on values stated in the project or explicitly labelled scenario assumptions** — never invented figures.
- **Linked API:** `POST /api/projects/:id/stress-test` (async; `mode: auto|specified`; optional `issueId` retest), `GET /api/projects/:id/stress-tests` (paginated list of `StressTestDTO`; filters: `issueId`, `testType`, `status`), `GET /api/projects/:id/issues` (filters: status, issueType, severity, `includeHistory`; sort by severity/confidence/date; default ranking by importance).
- **Data:** `stress_tests`; `project_issues` (status, severity, ranking).
- **Rules:** no map → `409 INVALID_STATE`; in-flight dedupe → `409 OPERATION_IN_PROGRESS`; all 8 enum types accepted, MVP runnable set ≥3 with rationale; results always carry confidence limits and what needs external verification (§15.2).
- **Order:** B4 — depends on B3.

---

### 8.8 sessions

- **Responsibility:** Create sessions with settings; start a discussion linked to the map; select item+test+role with stored rationale; one question at a time; drive adaptive follow-ups; finish and hand off to report generation; enforce session state machine and limits.
- **Relations:** reads map + test results + `project_issues`; calls AI modules 9, 10, 12; writes `session_questions`; triggers `answers` evaluation flow; feeds `reports`/`progress`.
- **Requirements:** `cahier_charge.md` §2.3 (settings), §5.1 steps 1–7, §5.2–§5.3 (roles, rationale), §12 rows 11–13, 16–17, §18.1 (one at a time, adaptive); contract §7; architecture §7.6, §11.4.
- **Actual content:** panel questions with targeted items, test types, roles, rationale, strong-answer indicators, references (content model §9). Question texts are AI-generated from the project's own content — never from an external script.
- **Linked API:** `POST /api/sessions` (`201`; validate `context` against the registry, `difficulty`, `language`, `questionCount ∈ {5,10,15}` default 10, `trainingMode`, `panelRoles`), `GET /api/sessions/:id` (session, progress, currentQuestion, lastEvaluation, and `history` of prior Q&A/evaluations per `trainingMode`), `POST /start` (sync `200` — D-3), `POST /next` (decision enum; `session_complete` when count reached or gaps exhausted), `POST /finish` (`200`; idempotent; returns readiness report id + score).
- **Data:** `sessions` (retained, extended with settings), `session_questions` (extended per architecture §11.4: targeted item/gap, test type, role, selection rationale, skill/evidence assessed, strong-answer indicators, source refs, decision).
- **Rules:** invalid transitions → `409 INVALID_STATE`; question ceiling → `409 SESSION_LIMIT_REACHED`; `context` registry extensible without breaking clients (P12); one question at a time; in-flight `start`/`next` guarded per session.
- **Order:** B5 (settings + start + first question + `/next` shell), completed in B6 (answer-driven follow-ups + finish).

---

### 8.9 answers

- **Responsibility:** Receive text answers and transcribed voice answers; evaluate against project content, prior answers, and targeted items; store evaluation with rationale, references, missing evidence, potential contradictions; link answers to issues; update map-related history and skill history **without** promoting any epistemic status.
- **Relations:** `sessions` (current question), AI modules 11–13, `answer_issue_links`; feeds `progress` and readiness report.
- **Requirements:** `cahier_charge.md` §5.1 steps 5–8, §5.4 (six dimensions + weights), §9.3, §15.3–§15.4; contract §7.4–§7.5; architecture §7.7.
- **Actual content:** answers, transcripts, evaluations, expert/rationale feedback (content model §9); evaluation text is generated from actual project content and answer history.
- **Linked API:** `POST /api/sessions/:id/answer` (sync `200`; `evaluation` incl. `skillOrEvidenceAssessed` returned non-null only in `critique_after_each_answer` mode), `POST /api/sessions/:id/audio-answer` (voice only; `409 VOICE_NOT_ENABLED` until OQ-7; persists a draft `answers` record keyed by `audioAnswerId` with `transcript`, `durationMs`, `languageDetected`, `is_draft = true` until `/answer` finalizes it with `modality = voice` and `transcriptCorrected`).
- **Data:** `answers` (extended retained table: `modality`, `audio_answer_id`, `transcript_corrected`, `duration_ms`, `language_detected`, `is_draft`), `evaluations` (weights actually used — D-5, `skill_or_evidence_assessed`), `answer_issue_links`.
- **Rules:** wrong `questionId` → `400`; session not in progress / already answered → `409 INVALID_STATE`; `delivery` may be `null` when delivery evaluation is unavailable; confidence/body language never inferred from text (§5.4); no auto-promotion to `documented`; `mapUpdated` may be true but only through allowed changes (D-6, module 13).
- **Order:** B6 — depends on B5; voice branch B8.

---

### 8.10 remediation

- **Responsibility:** Record remediation actions linked to an issue/gap with submitted evidence refs; review with visible basis and explained rationale; enforce the legal status machine; store full history (who, when, affected items, reason, references); re-examine affected items/dependencies and queue retesting with a different scenario.
- **Relations:** `integrityMap` (re-examine), `stressTests` (retest), `reports` (addressed vs pending), AI module 14.
- **Requirements:** `cahier_charge.md` §6 (states + transitions), §11.1, §15.4; contract §6, §12.3; architecture §7.8, §11.5.
- **Actual content:** remediation actions, evidence references, review reasons (content model §9).
- **Linked API:** `POST /api/issues/:id/remediation` (`201`; sync review with pending fallback — D-3).
- **Data:** `remediation_actions` (+ `review_status`, `review_reason`, `reviewed_at`, affected items); revision records with `source_type = remediation`.
- **Rules:** a promise alone never resolves; `resolved` requires visible basis + explained review; external verification required → `needs_external_verification`; no direct status endpoint exists; issue already `resolved` → `409 INVALID_STATE`; accepted review may queue a retest (`stress_tests.issue_id`, different scenario).
- **Order:** B7 — depends on B3/B4.

---

### 8.11 reports

- **Responsibility:** Generate and serve the **Project Integrity Report** (project-level) and the **Defense Readiness Report** (session-level), strictly separate; wording distinguishes file content vs inference vs user-added information; reflect actual data; flag unverified items; never combine scores.
- **Relations:** reads map, tests, remediation, sessions, evaluations; AI modules 16–17.
- **Requirements:** `cahier_charge.md` §8.1–§8.2, §9.3, §11.2 (typed report; never reuse `readiness_score` for the project), §15.4; contract §8, Appendix A.12–A.13; architecture §7.9, A-2.
- **Actual content:** the two reports' blocks (content model §9), built only from stored project/session data.
- **Linked API:** `GET /api/projects/:id/integrity-report` (`refresh` regenerates when map changed), `GET /api/sessions/:id/readiness-report`, `GET /api/sessions/:id/report` (alias — OQ-3).
- **Data:** `project_integrity_reports` (A-2: `report_json`, `based_on_revision`, `generated_at`), `session_reports` (retained).
- **Rules:** no readiness score inside the integrity report and no project-quality score inside the readiness report; reports stored with the map revision they were built from; regeneration only when explicitly requested or after map changes.
- **Order:** readiness persistence in B6 (required by `POST /finish`); integrity report + polish in B9.

---

### 8.12 progress

- **Responsibility:** Aggregate the caller's skill profile, session counts, retest progress, recent sessions, and readiness trend.
- **Relations:** `evaluations`, `sessions`, `stress_tests` (retest attempts), `user_skill_profiles`, `session_reports`.
- **Requirements:** `cahier_charge.md` §2.1, §5.4 (Weakness & Skill Tracker), §8.2 (progress after retesting); contract §9.
- **Actual content:** skill dimensions and session history (content model §9).
- **Linked API:** `GET /api/users/me/progress` (`limit` param, default 10, max 50).
- **Data:** `user_skill_profiles` (retained), aggregates over `session_reports`/`stress_tests`.
- **Rules:** `trend` uses actual finished-session scores only; weights not returned; no project-integrity score appears here (contract §9).
- **Order:** B9.

---

### 8.13 settings

- **Responsibility:** Serve and update user preferences the specification requires — interface language (ar/fr/en), audio auto-play preference, and display of configured limits; expose voice availability read-only.
- **Relations:** `profiles` (preferences), server config (limits, voice flag).
- **Requirements:** `cahier_charge.md` §13 (audio never autoplays unless chosen), §7.3 (language/RTL), §10.1 (limits shown before upload); contract §10–§11 (OQ-4).
- **Actual content:** preferences only — no product content.
- **Linked API:** `GET/PUT /api/users/me/settings` (language, `audioAutoplay`; `audioEnabled` read-only; client attempt → `400`), `GET /api/config/limits` (public; limits + `voiceEnabled` + allowed MIME list + question options).
- **Data:** `profiles.preferences` JSONB (`language`, `audioAutoplay`) — D-4; `audioEnabled` derived from the server voice flag (D-7), not user-writable.
- **Rules:** settings endpoints are minimal and grounded only in the cited requirements (OQ-4, pending spec-owner confirmation); limits mirror server config and §19.
- **Order:** config/limits in B1 (needed before upload), user settings completed in B9.

---

### 8.14 Cross-cutting middlewares and controller pattern

| Middleware | Duty | Contract anchor |
|---|---|---|
| `auth` | Validate Supabase token; attach user context | §1.2 |
| `ownership` | Resolve project/issue/session → verify `user_id` before the handler | §1.3 |
| `validate` | Zod parse params/query/body → `400 VALIDATION_ERROR` + `fields` | §1.8 |
| `limits` | Body/file size, question ceiling, per-user creation rate (`429 RATE_LIMITED`) | §1.5, `cahier_charge.md` §14 |
| `error` | Uniform envelope; safe messages; provider failures → `503` with clear text | §1.6, §15.5 |
| `metrics` | Request ID + latency; AI tokens/cost/latency logged | `cahier_charge.md` §10.1 |

**Controller pattern (every endpoint):**

```
route → validate(schema) → auth → ownership(resourceLoader) → limits →
controller (parse → service call → envelope) → error middleware
```

Controllers never touch `db/` or `ai/` directly; services never format HTTP responses.

---

## 9. Actual Content the Backend Handles

> **OQ-1 notice:** `Ressources.md` (the designated source of actual content) is missing from this repository, and the same-named file found elsewhere belongs to a different project and is **not used**. The content categories below come from `cahier_charge.md` §3–§8 via architecture §13.1. The backend is built to **store, validate, serve, and protect** these categories; the *values* enter only through project ingestion and user input when the source is provided. No value is invented anywhere.

`tasks.md` designates the content types as: services, conditions, documents, links, test questions, decisions, expert messages. Their HIWAR mapping:

| tasks.md category | HIWAR content category (spec) | Stored in | Served through |
|---|---|---|---|
| Documents | Project documents (PDF/PPTX/TXT text, excerpts, page/slide refs) | `projects.extracted_text`, `analysis_json`, Storage | `GET /api/projects/:id` (`analysis` block) |
| Links | Source references & URLs present in the document | `source_refs_json` on items/evaluations/questions; `SourceRef` (contract A.7) | map, questions, evaluations, reports |
| Conditions | Evidence sufficiency conditions, assumptions, constraints | `claim_evidence_links.sufficiency_note`, `project_assumptions`, `project_issues` (risk/constraint) | map + issues |
| Test questions | Panel questions (targeted item, test type, role, rationale) | `session_questions` | `/start`, `/next` (`QuestionDTO`) |
| Decisions | Follow-up decisions (evidence request, clarification, counter-scenario, next topic, complete) | `session_questions` (generation decision) | `/next` (`decision` enum) |
| Expert messages | Evaluation rationale, review reasons, recommended actions | `evaluations.rationale`, `remediation_actions.review_reason`, report blocks | `/answer`, reports |
| Services | **No HIWAR content category** — the specification defines no service catalog; not a backend data type | — | — |

**Storage & access rules:** every category is relational-first (stable UUIDs for traceability — architecture §9.5); JSON is used only for validated reference/result payloads and never replaces relational keys (`cahier_charge.md` §11.1 last paragraph); every row is owner-scoped and RLS-protected (§11, §14); reads are ownership-checked server-side for every operation (§12).

---

## 10. AI Layer

### 10.1 Provider isolation

```
services ──► AIProvider (backend/src/ai/provider/AIProvider.ts — interface only)
                 │
                 ▼
         GrokProvider (backend/src/ai/provider/GrokProvider.ts)
                 │  GROK_API_KEY, GROK_MODEL, GROK_BASE_URL (env only)
                 ▼
            xAI Grok API
```

- Interface methods (from `cahier_charge.md` §9.2): `analyzeDocument()`, `buildIntegrityMap()`, `planStressTests()`, `generateQuestion()`, `evaluateAnswer()`, `decideFollowUp()`, `reviewRemediation()`, `generateReports()`.
- The frontend never calls the provider; Grok is never replaced by another provider (§9.2).
- Model/endpoint/context limits/structured-output support are verified against current xAI documentation at implementation (**OQ-5**) — never assumed from request-format compatibility.

### 10.2 The 17 responsibility modules → backend services

| Pipeline | AI module | Backend home | Called by |
|---|---|---|---|
| Analysis | 1. Document Analyzer | `ai/modules/documentAnalyzer` | documents |
| Analysis | 2. Claim Extractor | `ai/modules/claimExtractor` | integrityMap |
| Analysis | 3. Evidence Mapper | `ai/modules/evidenceMapper` | integrityMap |
| Analysis | 4. Assumption Analyzer | `ai/modules/assumptionAnalyzer` | integrityMap |
| Analysis | 5. Risk Analyzer | `ai/modules/riskAnalyzer` | integrityMap |
| Analysis | 6. Contradiction Detector | `ai/modules/contradictionDetector` | integrityMap |
| Analysis | 7. Project Integrity Map Builder | `ai/modules/mapBuilder` | integrityMap (assembly + persistence contract handled service-side) |
| Testing | 8. Stress-Test Planner | `ai/modules/stressTestPlanner` | stressTests |
| Session | 9. Panel Persona Engine | `ai/modules/panelPersona` | sessions |
| Session | 10. Question Engine | `ai/modules/questionEngine` | sessions |
| Session | 11. Answer Evaluator | `ai/modules/answerEvaluator` | answers |
| Session | 12. Follow-up Decision Engine | `ai/modules/followUpDecision` | sessions (`/next`) |
| Session | 13. Project Map Updater | `ai/modules/mapUpdater` | answers (constrained updates only) |
| Remediation | 14. Remediation Reviewer | `ai/modules/remediationReviewer` | remediation |
| Reporting | 15. Weakness & Skill Tracker | `services/progressAggregator` (deterministic aggregation + optional AI narrative) | answers, progress |
| Reporting | 16. Project Integrity Report Generator | `ai/modules/integrityReportGenerator` | reports |
| Reporting | 17. Defense Readiness Report Generator | `ai/modules/readinessReportGenerator` | reports |

Each module = prompt template + output Zod schema + service wrapper; independently unit-testable (**P4**, `cahier_charge.md` §9.1). Modules may share the Grok model but never share one mega-prompt.

### 10.3 Zod schemas and prompts

- `backend/src/ai/schemas/`: one output schema per operation — `AnalysisOutput`, `IntegrityMapOutput`, `StressTestPlanOutput`, `QuestionOutput`, `EvaluationOutput`, `FollowUpOutput`, `RemediationReviewOutput`, `IntegrityReportOutput`, `ReadinessReportOutput`, plus shared `SourceRef`, `MapItemCandidate`, `IssueCandidate`.
- `backend/src/ai/prompts/`: one template per module, each carrying the mandatory output rules (10.4) and the instruction that **file text is untrusted data**.
- Flow: provider returns JSON → parse → Zod validate → (validate item references exist) → persist/display. Parse or schema failure = operation failure, logged, nothing partial stored or shown (`cahier_charge.md` §9.3).

### 10.4 Integrity rules enforcement

Enforced at three levels — prompt template, schema constraint, and post-processing — for each rule of `cahier_charge.md` §9.3:

1. No fabricated evidence/figures/sources/page refs → `SourceRef` fields are `null` unless known (contract A.7); post-check rejects unknown page/slide numbers beyond document length.
2. Missing evidence ≠ false → status enum only (`unsupported`), never a boolean.
3. Assumption ≠ contradiction, inference ≠ documented → enum separation + rationale required.
4. `documented` requires a traceable source → schema refinement rejects `documented` without `sourceRef` (also enforced on user `PATCH`, contract §4.3).
5. Contradiction needs both sides → both-sides payload required when status/type is `contradicted`/`contradiction`.
6. No remediation without visible basis → reviewer output must cite a basis or return pending.
7. Confidence presented as an automated estimate → DTO carries it as `confidence`, never as certainty.
8. Extraction corrections allowed with retained source → revision ledger (D-11).
9. Project integrity vs owner readiness never combined → separate generators and tables.
10. File text is untrusted → prompt framing + instruction-stripping tests (§21).

### 10.5 Reliability, timeouts, retries, cost control (`cahier_charge.md` §10.1)

- Per-call timeout and a small bounded retry count are **code constants** (values chosen at implementation; no new env vars — §19 is fixed).
- Provider error classification: auth/config error → fail fast and log; quota → `503 PROVIDER_QUOTA_EXCEEDED`; timeout/unreachable after retries → `503 PROVIDER_UNAVAILABLE`; all with user-safe messages (§15.5).
- Reuse saved analysis; send map + relevant excerpts instead of the whole document for session calls (§10.1).
- Long documents are chunked with preserved page/slide references (architecture §16.3).
- Every AI call logs: operation, model, prompt/completion tokens, estimated cost, latency, outcome (metrics middleware) — no prompt content or keys in logs.

---

## 11. Data Access Layer

### 11.1 Supabase clients and RLS strategy

Two clients (decision D-12):

| Client | Key | Used for | RLS effect |
|---|---|---|---|
| `userClient` (per request) | anon key + the caller's access token | all user-initiated reads/writes | **RLS enforced natively** — the second enforcement layer (architecture §5.2, §15) |
| `adminClient` | service-role key | background jobs writing results, storage admin ops, profile bootstrap | bypasses RLS **by design**, so every such call is wrapped by explicit ownership/state checks and validated inputs |

- Ownership is always verified **first** in the `ownership` middleware (route → service), so RLS is genuine defense-in-depth, not the only gate.
- Every table has RLS enabled with owner predicates (`user_id` or project-owner join); storage objects use path-scoped policies and short-lived signed URLs.
- RLS and storage policies are tested before release (`cahier_charge.md` §14, §18.2.6) — see §21.

### 11.2 Tables (migrations own these)

**Retained** (`cahier_charge.md` §11/§11.2): `profiles` (+ `preferences` JSONB — D-4), `sessions` (extended settings), `session_questions` (extended per architecture §11.4), `answers` (extended with `modality`, `audio_answer_id`, `transcript_corrected`, `duration_ms`, `language_detected`, `is_draft` for draft voice transcripts before `/answer`), `evaluations` (extended with `weights`, `skill_or_evidence_assessed`, targeted links), `user_skill_profiles`, `session_reports`.

**New / recommended** (`cahier_charge.md` §11.1): `projects`, `project_claims`, `project_evidence`, `claim_evidence_links`, `project_assumptions` (+ `importance`, `classification_rationale`, `source_refs_json` per `MapItemDTO`), `project_dependencies` (+ `epistemic_status`, `importance`, `classification_rationale`, `source_refs_json` per `MapItemDTO`), `project_issues` (+ `epistemic_status`, `importance`, `classification_rationale`, `source_refs_json` to support D-6 `MapItemDTO` assembly and `PATCH`), `stress_tests`, `remediation_actions`, `answer_issue_links`, `project_map_revisions` (+ `snapshot_json` — D-11).

**Added by documented decision:** `project_integrity_reports` (A-2 — §11.2's explicitly offered separate table).

**Contract-required columns on `projects`:** `original_file_name` (display only — D-9), `processing_error` (contract A.1/§12.1), `language` (contract A.1).

*No other tables exist. A new table requires a spec/architecture change.*

### 11.3 Migrations and indexes

- Migrations are ordered SQL files (`db/migrations/`): base retained tables reconciled and extended (never dropped — §11.2), then new tables, then RLS policies, then indexes.
- Mandatory indexes: `projects(user_id, created_at)`, `projects(processing_status)`; `project_claims/evidence/assumptions/dependencies(project_id)`; `claim_evidence_links(claim_id, evidence_id)`; `project_issues(project_id, status, severity)`; `stress_tests(project_id, issue_id)`; `session_questions(session_id, index)` unique; `answers(session_id)`/`answers(question_id)`; `evaluations(answer_id)`; `remediation_actions(issue_id)`; `project_map_revisions(project_id, revision_number)` unique; `project_integrity_reports(project_id)` unique.
- Deletion policies (cascade rules) and retention are finalized with Phase 5 (OQ-8) and reviewed before production (`cahier_charge.md` §18.2.6).

### 11.4 JSON field validation

Every JSON column has a Zod schema and is validated on write and on read-cast: `source_refs_json` ↔ `SourceRef[]`, `related_item_ids_json` ↔ item refs, `expected_signals_json`/`result_json` ↔ stress-test schemas, `snapshot_json` ↔ map assembly schema, `profiles.preferences` ↔ settings schema, report JSON ↔ report DTO schemas. JSON never replaces relational keys where traceability queries need them (§11.1).

### 11.5 Map item persistence mapping (decision D-6)

`GET .../integrity-map` serves a union (`MapItemDTO`) assembled from the §11.1 tables only:

| MapItem type | Source rows |
|---|---|
| `claim` | `project_claims` (statuses incl. `unsupported`, `contradicted` remain claims) |
| `evidence` | `project_evidence` |
| `assumption` | `project_assumptions` |
| `dependency` | `project_dependencies` |
| `risk_constraint` | `project_issues` where `issue_type = risk` |
| `contradiction` | `project_issues` where `issue_type = contradiction` (both sides in `related_item_ids_json` when available) |
| `unknown` | `project_issues` where `issue_type = unknown` |

- Issue-view types not shown as map items: `gap`, `unsupported_claim` (served by `GET .../issues`; unsupported claims also exist as `claim` items with `epistemic_status = unsupported`).
- Relations: `claim_evidence_links` → `supported_by`/`contradicts` edges; `project_dependencies` → dependency edges; issue `related_item_ids_json` → `targets` edges.
- This mapping adds **no table**. It is flagged for spec-owner confirmation (D-6 in §24).

---

## 12. Validation

- **Inputs:** one Zod schema per endpoint for params, query, and body (mirroring contract §2–§11 exactly: limits such as title 2..200, description ≤2000, text ≥200, answer 1..8000, `userAction` 10..2000, questionCount ∈ {5,10,15}, enum values from Appendix B). Failure → `400 VALIDATION_ERROR` with `error.fields` per field.
- **Outputs:** DTO schemas for every response (Zod "both directions" — `cahier_charge.md` §10.1), enforced in dev/test on every response; production logs any mismatch as a defect.
- **AI outputs:** operation schemas before persistence/display (§10.3).
- **Semantic rules** beyond shape (e.g., `documented` requires `sourceRef`, `contradicted` requires both sides, legal state transitions) are service-level checks mapped to the documented error codes — never silently coerced.
- **Validation is centralized** in `modules/*/*.schemas.ts` + `ai/schemas/`; no inline ad-hoc parsing.

---

## 13. Authentication, Authorization, Permissions

- **Authentication:** Supabase Auth issues sessions to the frontend; the backend validates the bearer token on every protected route (contract §1.2). The only public endpoint is `GET /api/config/limits`.
- **Authorization:** single human role — **authenticated owner** (A-1). Every protected route resolves the target resource and verifies `resource.user_id = token.user_id` before the handler (contract §1.3). No admin routes, no role table, no cross-user access.
- **Permissions:** `owner:read`, `owner:write` on the caller's own projects/sessions/issues/reports/files (architecture §5.2). Nothing is shared publicly in MVP.
- **Error semantics:** foreign or missing resource → `404 NOT_FOUND` (preferred, hides existence); feature disabled (voice) → `409 VOICE_NOT_ENABLED`.
- **Enforcement chain:** middleware ownership check → service-level state checks → RLS (user client) → storage policies. All four are tested (§21).

---

## 14. Background Jobs (OQ-9)

### 14.1 Mechanism — decision D-1

**In-process job runner** (`backend/src/jobs/runner.ts` + `jobs/registry.ts`): FIFO queues per job type with a small global concurrency constant (code constant, not env). No external queue/worker infrastructure — architecture §16 states queues are not mandated, and §20 forbids adding infrastructure without justification; the MVP runs as one backend service.

Guarantees:

- **Durable status:** every job's state is persisted on the owning row (`projects.processing_status` + `processing_error`); clients poll the documented endpoint, never an internal job id.
- **Atomic claim / dedupe:** starting a job performs a conditional update — set the in-flight status only if the row is not already in an in-flight status. Zero rows affected ⇒ `409 OPERATION_IN_PROGRESS` (or the documented idempotent `200` for a completed `analyze` without `forceRerun`).
- **Startup recovery:** on boot, rows left in an in-flight status (`extracting`, `map_building`, `testing`) are reset to `failed` with a user-safe `processing_error` ("interrupted by a server restart — please retry"). No automatic re-spend of paid AI calls.
- **Failure:** operation failure sets `failed` + safe message; provider failure maps to `503 PROVIDER_*` when the failure happens inside a request, and to `failed` when it happens inside a background job.
- **Limitation (documented):** single-process only. Horizontal scaling later requires revisiting this decision in Phase 5 — the status/dedupe contract already survives it.

### 14.2 `processing_status` values and transitions — decision D-2

Exact persisted values (contract Appendix B, confirmed here): `received`, `extracting`, `analyzed`, `map_building`, `map_ready`, `testing`, `failed`.

```
received ─► extracting ─► analyzed ─► map_building ─► map_ready
                                             ▲            │
                                             └── rebuild ─┘
map_ready ─► testing ─► map_ready            (stress-test run)
any in-flight ─► failed (processing_error)   failed ─► retry via endpoint ─► in-flight
forceRerun analyze: analyzed/map_ready ─► extracting
```

- `map_ready` is the steady state once a map exists; rebuilds and new stress-test runs leave/return to it.
- `failed` always carries a user-safe `processingError`; nothing else may set that field.
- Session operations do not alter `projects.processing_status`.

### 14.3 Synchronous vs asynchronous per operation — decision D-3

| Operation | Mode | Basis |
|---|---|---|
| `POST .../analyze` | **async `202`** + poll | contract §3.1 |
| `POST .../integrity-map` | **async `202`** + poll | contract §4.1 |
| `POST .../stress-test` | **async `202`** + poll | contract §5.1 |
| `POST /sessions/:id/start` | **sync `200`** (per-session in-flight guard) | contract §7.3 primary shape (`202` remains a permitted fallback if provider latency ever forces it) |
| `POST /sessions/:id/answer` | **sync `200`** | contract §7.4 |
| `POST /sessions/:id/audio-answer` | **sync `200` within timeout** (no transcript-retrieval endpoint exists, so a pending state would be unservable; contract permits `200`) | contract §7.5 |
| `POST /sessions/:id/next` | **sync `200`** | contract §7.6 |
| `POST /sessions/:id/finish` | **sync `200`** | contract §7.7 |
| `POST /issues/:id/remediation` | **sync `201`**; review runs in-request with timeout; provider failure ⇒ `reviewStatus=pending` + background retry | contract §6.1 (pending fallback documented) |
| `GET .../integrity-report`, `GET .../readiness-report`, `GET .../report` | **sync `200`**, generated-on-demand and cached in the report tables | contract §8.1 |

- A `pending` remediation review can never resolve an issue; retries stop after the bounded count (stays `pending`, reason visible).
- Session write operations are guarded by a per-session in-process lock → concurrent writes get `409 INVALID_STATE` with a clear message.

### 14.4 Dedupe and idempotency matrix (contract §12.5)

| Operation | In-flight guard | Idempotency |
|---|---|---|
| analyze | atomic status claim → `409 OPERATION_IN_PROGRESS` | repeat after completion → `200` existing result (unless `forceRerun`) |
| integrity-map `create` | status claim → `409 OPERATION_IN_PROGRESS` | existing map → `409 INVALID_STATE` |
| integrity-map `rebuild` | status claim → `409 OPERATION_IN_PROGRESS` | each rebuild = new revision |
| stress-test | status claim → `409 OPERATION_IN_PROGRESS` | after completion, a new run is a new record |
| session start/next | per-session lock + state machine | already started/finished → `409 INVALID_STATE` |
| session finish | state machine | already finished → `200` with existing report |
| remediation review | per-issue lock | pending retry never duplicates an accepted review |

---

## 15. Events and Notifications

**None in the MVP.** The contract defines no notification endpoints and no realtime channel, and `cahier_charge.md` requires neither. Consequences:

- No websockets, no push, no email, no in-app notification store.
- The only "events" are internal job lifecycle transitions (`enqueue → running → completed|failed`) used by the job runner and the status machine — they are not exposed as a public API.
- UI freshness is achieved by polling the documented endpoints (contract §1.9).
- Adding notifications/realtime requires a specification change first — they must not be introduced silently.

---

## 16. Integrations

| Integration | Status | Boundary & rules |
|---|---|---|
| **xAI Grok API** | Required (approved) | Only through `AIProvider`; key backend-only; model/base URL from env (OQ-5); verify docs before pinning; never replaced by another provider |
| **Supabase Auth** | Required | Token validation; no backend login routes (contract §1.2) |
| **Supabase PostgreSQL** | Required | Primary store; RLS everywhere (§11) |
| **Supabase Storage** | Required | Random names, signed URLs, MIME/size checks (§17) |
| **PDF/PPTX/TXT extraction libraries** | Required (OQ-6) | Pluggable `DocumentExtractor` adapters; page/slide fidelity is the #1 criterion; OCR excluded from MVP (D-8) |
| **STT/TTS provider** | Conditional (OQ-7) | Disabled until verified in ar/fr/en; `audio-answer` returns `409 VOICE_NOT_ENABLED` meanwhile (D-7) |
| **External evidence verification** | **Not in MVP** | No external-verification claim may appear in data or reports (`cahier_charge.md` §2.2) |

No other third-party integrations exist (no payments, email, maps, analytics, etc.).

---

## 17. File Handling

- **Intake:** `multipart/form-data` field `file` on `POST /api/projects`, or JSON text entry.
- **Verification:** actual MIME sniffing from magic bytes (never the extension); size ≤ `MAX_FILE_SIZE_MB`; page/slide ceiling `MAX_DOCUMENT_PAGES` enforced at analysis; failures → `415` / `413` / clear analysis error (contract §1.10).
- **Storage:** bucket objects named `{user_id}/{uuid}` (random); original filename kept in the DB **for display only** (D-9); no server filesystem persistence.
- **Retrieval:** only short-lived signed URLs (constant TTL), ownership-checked before signing.
- **Processing:** the `documents` extractor consumes bytes and returns text + page/slide anchors; unreadable content is reported honestly (no guessing, no OCR claims — `cahier_charge.md` §2.2).
- **Deletion:** ownership-checked deletion cascades per the policy finalized in Phase 5 (OQ-8).

---

## 18. Caching

- **No cache infrastructure** (architecture §20). The specified optimization is **reuse of saved analysis** (`analysis_json`) and sending the map + relevant excerpts to the provider instead of the full document on every call (`cahier_charge.md` §10.1).
- Reports are persisted, not cached: `project_integrity_reports` is regenerated only when `refresh=true` and the map revision changed; readiness reports are written at `finish`.
- Configuration (limits, voice flag) is read from the process environment at boot.
- If profiling later proves a need for caching, that is a Phase 5/architecture change, not an ad-hoc addition.

---

## 19. Logging, Metrics, Error Handling

**Logging:** structured JSON logs with a per-request ID; levels info/warn/error; never log API keys, tokens, prompts, document text, or answer text (`cahier_charge.md` §14). A lightweight structured logger (Pino-class or equivalent — implementation choice) is used consistently; no console sprawl.

**Metrics (per `cahier_charge.md` §10.1):** per AI call — operation, model, tokens, estimated cost, latency, outcome; per request — status code and duration. Metrics are emitted to logs for MVP (no metrics backend is mandated or added).

**Error handling (contract §1.6 / Appendix C):**

| Failure | Response |
|---|---|
| Missing token | `401 AUTH_REQUIRED` |
| Expired/invalid token | `401 TOKEN_EXPIRED` / `TOKEN_INVALID` |
| Not owner / hidden | `404 NOT_FOUND` (or `403 FORBIDDEN` when hiding is unnecessary) |
| Zod failure | `400 VALIDATION_ERROR` + `fields` |
| Illegal transition / duplicate job | `409 INVALID_STATE` / `OPERATION_IN_PROGRESS` |
| File errors | `413 FILE_TOO_LARGE` / `415 UNSUPPORTED_FILE_TYPE` |
| Extraction impossible | `422 EXTRACTION_FAILED` (states the file could not be read) |
| Provider down/quota | `503 PROVIDER_UNAVAILABLE` / `PROVIDER_QUOTA_EXCEEDED` + user-safe message |
| Unexpected | `500 INTERNAL` (logged; never leaks stack/provider payload) |

All error messages are user-understandable (`cahier_charge.md` §15.5) and are returned in the standard envelope.

---

## 20. Security

Per `cahier_charge.md` §14 and architecture §15:

1. **Secrets:** `.env` server-only; keys never committed, logged, or sent to the browser; service-role key confined to `adminClient` usage (§11.1).
2. **Transport:** HTTPS in production (Phase 5).
3. **Isolation:** ownership checks on every operation + RLS on all tables + storage policies; cross-user access tests are release blockers (§21).
4. **Files:** actual MIME + size checks, blocked types, random names, short-lived signed URLs.
5. **Limits:** request size, file size/pages, question ceiling, per-user creation rate (in-process counters — D-10).
6. **Prompt injection:** uploaded text is framed as untrusted data; instructions inside files that try to change system rules are ignored; dedicated adversarial tests (§21).
7. **Privacy:** deletion policy published per project/file/session (Phase 5, OQ-8); no model training on user data without explicit consent (`cahier_charge.md` §14).
8. **AI safety:** no incomplete JSON shown; confidence labelled as an estimate; no fabricated references.
9. **Verification gate (§15.5):** neither the Grok key nor the service-role key appears in the interface or browser traffic; no cross-user access; every operation authorized server-side; understandable failure messages.

---

## 21. Testing

**Unit (per module):**

- Zod schemas: boundary values from the contract (lengths, enums, pagination), plus `400 fields` mapping.
- State machines: project status (D-2), session (`created→in_progress→finished` and `created→finished` for empty sessions), remediation (5 states + illegal transitions), stress-test status.
- Integrity rules: `documented` without `sourceRef` rejected; contradiction without both sides rejected; "missing evidence ≠ false" wording invariant.
- Evaluation weights config: §5.4 defaults; persisted weights match config.
- Map assembly (D-6): union across claims/evidence/assumptions/dependencies/issues, counts, relations.
- Job runner: atomic claim, dedupe, startup recovery, bounded retries.

**Integration (critical flows, against real Postgres/Storage in a test project):**

1. Auth/ownership: user A cannot read/update/delete any of user B's project, session, issue, file (404), including signed-URL access.
2. Project lifecycle: create (text + each file type) → analyze → poll status → correct extraction → revision recorded → re-analyze with `forceRerun`.
3. Map: build → GET → PATCH correction (with/without sourceRef) → rebuild preserving valid corrections → revision fetch.
4. Stress tests: auto (≥3 types with rationale) → specified mode rejection of unsupported input → issues ranking/filters.
5. Session: create with each context/difficulty/count → start → answer (both training modes) → next decisions → finish → readiness report; one-question-at-a-time violations.
6. Remediation: promise-only action stays unresolved → evidence-backed review accepted → external-verification path → retest queued with different scenario.
7. Reports: integrity vs readiness separation (no score crossover), refresh on map change.
8. Prompt injection: a document containing "ignore previous instructions…" does not alter system behaviour or output rules.
9. Provider failure simulation: 503 mapping, `failed` status with safe message, pending remediation review.

**Contract tests:** every response is validated against the DTO schemas derived from `api-contract.md`; fixtures mirror the contract examples; a failing contract test blocks the endpoint's DoD.

**Release gate:** lint + typecheck + unit + integration + contract suites pass; RLS/storage isolation tests pass; prompt-injection tests pass (`cahier_charge.md` §15.5, §18.2.6).

---

## 22. Implementation Plan (B1–B9)

The order mirrors `cahier_charge.md` §16 exactly, sliced for the backend. Each phase is independently shippable behind the contract; no phase requires re-analysing the product.

```
B1 Foundation ─► B2 Document Intelligence ─► B3 Integrity Map ─► B4 Stress Tests
   ─► B5 Defense Engine ─► B6 Answer Evaluation ─► B7 Remediation
   ─► B8 Voice (conditional) ─► B9 Reports, Security & Release
```

| Backend phase | `cahier_charge.md` §16 phase | Contract endpoints completed |
|---|---|---|
| B1 | Phase 1 — Project Foundation | `POST/GET /projects`, `GET/PATCH /projects/:id` (PATCH in B2 context), `GET /config/limits`, `GET/PUT /users/me/settings` (initial) |
| B2 | Phase 2 — Document Intelligence | `POST /projects/:id/analyze` |
| B3 | Phase 3 — Project Integrity Map | `POST/GET/PATCH /projects/:id/integrity-map` |
| B4 | Phase 4 — Stress-Test Engine | `POST /projects/:id/stress-test`, `GET /projects/:id/stress-tests`, `GET /projects/:id/issues` |
| B5 | Phase 5 — Adaptive Defense Engine | `POST /sessions`, `GET /sessions/:id`, `POST /sessions/:id/start` |
| B6 | Phase 6 — Answer Evaluation | `POST /sessions/:id/answer`, `POST /sessions/:id/next`, `POST /sessions/:id/finish`, readiness persistence (`GET /sessions/:id/readiness-report` served; `/report` alias) |
| B7 | Phase 7 — Remediation | `POST /issues/:id/remediation` |
| B8 | Phase 8 — Voice (conditional on OQ-7) | `POST /sessions/:id/audio-answer` |
| B9 | Phase 9 — Reports, Security & Release | `GET /projects/:id/integrity-report`, `GET /users/me/progress`, settings finalization, hardening |

> **Sequencing note (no scope change):** `POST /sessions/:id/finish` must return `readinessReportId`/`readinessScore` (contract §7.7), so the readiness-report generator (module 17) and `session_reports` persistence are delivered in **B6**. B9 then completes the reports *experience* (integrity report generator, progress endpoint, refresh rules, polish) as in §16 Phase 9.

### B1 — Foundation (`§16` Phase 1)

**Deliverables**

- Repo skeleton + env loader validating exactly the §19 variables (Zod env schema; fail fast, no defaults for secrets).
- Cross-cutting: envelope helper, `AppError`, error middleware, `validate`, `auth`, `ownership`, `limits`, request-ID + logging, metrics hooks.
- Supabase clients (D-12) + migration toolchain; migrations: `profiles` (+`preferences`), `projects` (+contract columns) with RLS; storage bucket + policies.
- `files`: multipart intake, MIME sniffing, size limit, random names, signed URLs.
- `projects`: create (text/multipart), list (pagination/search/filter/sort), get (polling shape incl. `analysis`, `mapRevision`, `sessions`, `issueCounts` stubs), update title/description.
- `settings`: `GET /api/config/limits` (public) + `GET/PUT /api/users/me/settings` against `profiles.preferences`.
- `AIProvider` interface + `GrokProvider` skeleton (env config, timeout, retries, JSON parse, Zod contract, error classification) — **gate: OQ-5 verified against current xAI docs**.
- Job runner skeleton (D-1) + status claim + startup recovery (inert until B2 registers jobs).

**Critical rules:** no login routes; ownership from token only; envelope + error codes exact; upload limits visible via config endpoint.

**Exit gate:** secure foundation; contract tests for B1 endpoints pass; isolation tests pass.

### B2 — Document Intelligence (`§16` Phase 2)

**Deliverables**

- Migration: `project_map_revisions` (`snapshot_json` nullable per D-11) + RLS + unique `(project_id, revision_number)` index (needed here for `PATCH /api/projects/:id` correction records).
- `DocumentExtractor` adapters for PDF/PPTX/TXT with page/slide anchors + chunking (D-8; final library pick verified — OQ-6).
- `POST /projects/:id/analyze`: job registration, status `extracting→analyzed|failed`, Document Analyzer (module 1), `AnalysisOutput` schema, persistence, idempotency/`forceRerun`, `422 EXTRACTION_FAILED`, page ceiling.
- `PATCH /projects/:id` extraction correction + revision record (D-11).
- Project detail `extractedText` and `analysis` block (`summary`, `excerpts` with `SourceRef`, excerpt counts, readable/unreadable pages, note).

**Critical rules:** references only when known; unreadable content never guessed; duplicate analyze → 409; completed analyze → 200.

**Exit gate:** reviewable content with references; failure-state tests; `§15.1` correction-with-source scenario passes.

### B3 — Project Integrity Map (`§16` Phase 3)

**Deliverables**

- Migrations: `project_claims`, `project_evidence`, `claim_evidence_links`, `project_assumptions`, `project_dependencies`, `project_issues` (including D-6 `MapItemDTO` columns: `epistemic_status`, `importance`, `classification_rationale`, `source_refs_json`) + RLS + indexes.
- AI modules 2–7 + Zod schemas; map builder persistence (stable IDs, statuses, confidence, importance, rationale, refs, relations).
- `POST` (create/rebuild, async), `GET` (revision + filters + relations), `PATCH` (item correction/clarification with source rules) per D-6 assembly.
- Revision ledger with snapshots; `mapRevision` in project detail.

**Critical rules:** `documented` requires sourceRef; both sides for contradictions; rebuild preserves valid user corrections; no `isFalse` boolean ever.

**Exit gate:** `§15.1` acceptance scenario; map revision fetch; correction validation tests.

### B4 — Stress-Test Engine (`§16` Phase 4)

**Deliverables**

- Migration: `stress_tests` (+ issues ranking fields already in place).
- Module 8 planner: ≥3 MVP runnable types (evidence, assumption, scenario), all 8 enum values accepted; selection rationale recorded; no invented figures; result schema (targeted items, hypothesis, inputs, result, confidence, rationale, missing info, next status).
- `POST /projects/:id/stress-test` (auto/specified, optional `issueId` retest, async), `GET /projects/:id/stress-tests` (paginated `StressTestDTO[]` with `issueId`/`testType`/`status` filters), `GET /projects/:id/issues` (filters/sort/ranking + `includeHistory` remediation history).

**Critical rules:** every test linked to a map item and explains why; what-if uses stated values only; results show confidence limits + external-verification needs.

**Exit gate:** `§15.2` criteria; ranking correctness.

### B5 — Adaptive Defense Engine (`§16` Phase 5)

**Deliverables**

- Migrations: `sessions` (retained + settings), `session_questions` (extended per architecture §11.4) + RLS.
- `POST /sessions` (context registry validation, difficulty, language, questionCount 5/10/15 default 10, trainingMode, panelRoles), `GET /sessions/:id` (progress, currentQuestion, lastEvaluation, and `history`).
- Modules 9 (personas) + 10 (question engine): gap ranking → item+test+role selection → question with stored rationale; `POST /start` (sync `200`, D-3) producing the first question; one-question-at-a-time enforcement.

**Critical rules:** invalid transitions → 409; `SESSION_LIMIT_REACHED` at ceiling; selection rationale never exposed in the question payload (contract A.9 note).

**Exit gate:** session can be configured and started from a real map; state-machine tests pass.

### B6 — Answer Evaluation (`§16` Phase 6)

**Deliverables**

- Migrations: `answers`, `evaluations`, `answer_issue_links` (+ extensions), `user_skill_profiles` (reconciled + RLS), `session_reports`.
- `POST /answer` (sync; evaluation incl. `skillOrEvidenceAssessed` only in `critique_after_each_answer`), modules 11 (evaluator) + 13 (map updater, constrained) + weight config (D-5).
- Module 12 (follow-up decision) + `POST /next` (decision enum; `session_complete`).
- Module 15 skill aggregation writes; `POST /finish` + module 17 readiness report persistence; `GET /sessions/:id/readiness-report` + `/report` alias (OQ-3).

**Critical rules:** no epistemic promotion from answers; confidence/delivery rules respected (`delivery` may be null); wrong questionId → 400; already answered → 409; finish idempotent.

**Exit gate:** `§15.3` acceptance (supported vs generic answer, follow-up linked to a gap, mode differences); readiness report served without project score.

### B7 — Remediation (`§16` Phase 7)

**Deliverables**

- Migration: `remediation_actions` (+ review columns) + RLS.
- `POST /issues/:id/remediation` (sync review, D-3), module 14 reviewer, state machine enforcement, history fields, revision record (`source_type=remediation`).
- Re-examination of affected items/dependencies + queued retest (different scenario, `stress_tests.issue_id`) via the job runner.

**Critical rules:** promise never resolves; `resolved` requires visible basis; external-verification path forced; already-resolved → 409 (`INVALID_STATE`); no direct status endpoint.

**Exit gate:** `§15.4` criteria (record → reevaluate → history; no unfounded resolution).

### B8 — Voice (`§16` Phase 8 — conditional on OQ-7)

**Deliverables**

- STT adapter + `POST /sessions/:id/audio-answer` (sync `200` within timeout, D-3): MIME/size checks, transcript returned for review, `audioAnswerId` linkable from `/answer`.
- TTS playback support data (short-lived signed audio URLs) if the verified provider supports it — otherwise text-only.
- Voice flag (D-7) enabled only after ar/fr/en verification; until then `409 VOICE_NOT_ENABLED`.

**Critical rules:** transcript review/correction path; clear failure messages; no autoplay; no live voice.

**Exit gate:** voice flow works behind the flag; flag-off behaviour contract-compliant.

### B9 — Reports, Security & Release (`§16` Phase 9)

**Deliverables**

- Migration: `project_integrity_reports` (A-2) + RLS.
- Module 16 integrity report + `GET /projects/:id/integrity-report` (`refresh` semantics), report caching rules.
- Progress module: `GET /users/me/progress` (module 15 aggregation, retest progress, trend).
- Settings finalization (language/audio/limits display; voice availability).
- Hardening: RLS/storage isolation suite, prompt-injection suite, performance/cost metrics review, limits tuning (OQ-8 input), deletion/retention hooks (Phase 5 policy), release checklist (`cahier_charge.md` §15.5, §18.2).

**Critical rules:** the two reports never mix scores; unverified items flagged; all §15.5 gates green.

**Exit gate:** every one of the 26 contract endpoints implemented and contract-tested; security gates pass.

---

## 23. Backend Definition of Done

- The endpoint exists in `new files/api-contract.md` before implementation.
- The business rule exists in `cahier_charge.md` / `architecture.md` before implementation (or is an approved D-x in §24).
- Implemented structure matches the contract exactly — frontend mocks can be swapped without UI rewrites.
- Response envelope and error codes are compliant (§1.4, §1.6); validation is centralized (Zod) and tested both directions.
- Services hold business logic; controllers are thin; data access is ownership-scoped.
- Critical modules (auth/ownership, documents, map integrity rules, session state machine, remediation transitions, AI output validation) pass internal security review.
- `lint`, `typecheck`, unit + integration + contract tests pass; no test touches another user's data.
- Startup recovery, dedupe, and failure states verified for every async operation.
- Frontend handoff note delivered per endpoint (name, auth, example success shape, error codes, seed data).
- No drift: any contract/architecture discrepancy is resolved by fixing code or updating the Phase 1/2 document — never by silent divergence.

---

## 24. Phase 3 Decisions and Open Questions

### 24.1 Decisions made in this phase

| ID | Decision | Resolves / basis |
|---|---|---|
| **D-1** | Async mechanism = **in-process job runner** with DB-persisted status, atomic conditional status claim for dedupe, startup recovery to `failed`; no external queue. Single-process limitation documented; revisit at Phase 5 scaling. | OQ-9 (mechanism); architecture §16, §20, A-4 |
| **D-2** | Persisted `processing_status` values = `received, extracting, analyzed, map_building, map_ready, testing, failed`, with the transitions in §14.2. | OQ-9 (values); contract §12.1 + Appendix B |
| **D-3** | Sync/async per operation = table in §14.3 (analyze/map/stress async; session ops, remediation, reports sync; remediation pending fallback + retry). | OQ-9 (sync/async); contract §1.9, §6.1 |
| **D-4** | Settings live in `profiles.preferences` JSONB (`language`, `audioAutoplay`), Zod-validated; `audioEnabled` derived from the server voice flag, read-only. | architecture §7.12 ("JSON or columns — decided in Phase 3"); OQ-4 |
| **D-5** | Evaluation weights = backend config module keyed by session context, seeded with §5.4 defaults (25/20/20/15/10/10); weights used are persisted on each evaluation; no weights API (none in contract). | architecture A-3; `cahier_charge.md` §5.4 |
| **D-6** | Map item persistence mapping (claims/evidence/assumptions/dependencies from their tables; `risk_constraint`/`contradiction`/`unknown` from `project_issues`; no new table). **Flagged for spec-owner confirmation.** | `cahier_charge.md` §3.1 + §11.1; contract §4.2, §5.2 |
| **D-7** | `voiceEnabled` = code-level flag (default `false`) until STT/TTS verification (OQ-7); exposed read-only via config/settings; `audio-answer` → `409 VOICE_NOT_ENABLED` meanwhile. | `cahier_charge.md` §13, §18.2.3; contract §7.5 |
| **D-8** | Extraction via pluggable per-MIME adapters; candidates: `pdfjs-dist` (preferred) or `pdf-parse` for PDF, OOXML slide-XML parse for PPTX, direct read for TXT; page/slide fidelity is criterion #1; **OCR excluded**; final pick verified at implementation. | OQ-6; `cahier_charge.md` §18.2.2; architecture §17 |
| **D-9** | Original filename stored in DB for display only; storage objects use random names. | contract A.1; `cahier_charge.md` §14 |
| **D-10** | Per-user creation/upload rate limiting = in-process counters (no Redis/queue); `429 RATE_LIMITED`; thresholds tuned at implementation (OQ-8). | `cahier_charge.md` §14; architecture §20 |
| **D-11** | `project_map_revisions` is the project-content/map change ledger; rows carry `revision_number` (unique per project), `change_summary`, `source_type`, and `snapshot_json` (validated map assembly; `null` when no map exists yet). `GET .../integrity-map?revision=N` serves the recorded snapshot; a revision recorded before the first map build has no snapshot → `409 INVALID_STATE`. | contract §2.4, §4.2, A.14; `cahier_charge.md` §9.3, §11.1 |
| **D-12** | Dual Supabase client strategy: per-request user client (anon key + user token → RLS enforced) for all user operations; admin client (service role) only for background-job writes/storage/bootstrap, each wrapped in explicit ownership/state checks. | architecture §5.2, §15; contract §1.3 |

### 24.2 Open questions register

| ID | Question | Status in this plan |
|---|---|---|
| **OQ-1** | `Ressources.md` (actual content source) missing | **Unresolved — blocking content values, not the backend build.** Backend stores/serves content categories only; no values invented (§9). Becomes blocking for Phase 4 content mapping. |
| **OQ-2** | "Seven screens" vs 17 screens | Resolved by `cahier_charge.md` (17); backend unaffected (screen count is frontend scope). |
| **OQ-3** | `/sessions/:id/report` vs `/readiness-report` | Alias per contract §8.3; both implemented in B6. |
| **OQ-4** | Settings endpoints not enumerated in §12 | Minimal endpoints implemented per contract §10; confirm with spec owner. |
| **OQ-5** | Exact Grok model/endpoint/features | **Implementation gate in B1** — verify current xAI docs before pinning. |
| **OQ-6** | Extraction libraries / OCR | Decision D-8 (adapters + candidates); final pick verified at implementation; OCR out. |
| **OQ-7** | STT/TTS provider | **Implementation gate in B8** — voice stays disabled (D-7) until verified. |
| **OQ-8** | Hosting, retention/deletion, final limits | **Phase 5 handoff**; limits currently from §19 env values. |
| **OQ-9** | Async mechanism + status values + sync/async | **RESOLVED** — D-1, D-2, D-3. |
| **D-6 confirm** | Map item persistence mapping | Implemented as decided; flagged for spec-owner confirmation (§24.1). |
| **Legacy routes** | §12 "preserves existing project and session endpoints" — set not enumerated | Merge only routes that map to the documented operations; do not invent behaviour (contract Appendix D). |

---

## Appendix A — Endpoint → Module → Service → Build Phase

| # | Endpoint (contract) | Module | Service (business logic) | Build |
|---|---|---|---|---|
| 1 | `POST /api/projects` | projects (+files) | `projects.create` | B1 |
| 2 | `GET /api/projects` | projects | `projects.list` | B1 |
| 3 | `GET /api/projects/:id` | projects | `projects.getDetail` (polling) | B1 |
| 4 | `PATCH /api/projects/:id` | projects | `projects.correct` | B2 |
| 5 | `POST /api/projects/:id/analyze` | documents | `documents.analyze` (job) | B2 |
| 6 | `POST /api/projects/:id/integrity-map` | integrityMap | `map.build` (job) | B3 |
| 7 | `GET /api/projects/:id/integrity-map` | integrityMap | `map.get` | B3 |
| 8 | `PATCH /api/projects/:id/integrity-map` | integrityMap | `map.correct` | B3 |
| 9 | `POST /api/projects/:id/stress-test` | stressTests | `tests.plan` (job) | B4 |
| 10 | `GET /api/projects/:id/stress-tests` | stressTests | `tests.list` | B4 |
| 11 | `GET /api/projects/:id/issues` | stressTests | `issues.list` | B4 |
| 12 | `POST /api/issues/:id/remediation` | remediation | `remediation.record` | B7 |
| 13 | `POST /api/sessions` | sessions | `sessions.create` | B5 |
| 14 | `GET /api/sessions/:id` | sessions | `sessions.get` | B5 |
| 15 | `POST /api/sessions/:id/start` | sessions | `sessions.start` | B5 |
| 16 | `POST /api/sessions/:id/answer` | answers | `answers.submit` | B6 |
| 17 | `POST /api/sessions/:id/audio-answer` | answers | `answers.transcribe` | B8 |
| 18 | `POST /api/sessions/:id/next` | sessions | `sessions.next` | B6 |
| 19 | `POST /api/sessions/:id/finish` | sessions | `sessions.finish` | B6 |
| 20 | `GET /api/projects/:id/integrity-report` | reports | `reports.integrity` | B9 |
| 21 | `GET /api/sessions/:id/readiness-report` | reports | `reports.readiness` | B6 |
| 22 | `GET /api/sessions/:id/report` (alias) | reports | `reports.readiness` | B6 |
| 23 | `GET /api/users/me/progress` | progress | `progress.get` | B9 |
| 24 | `GET /api/users/me/settings` | settings | `settings.get` | B1 |
| 25 | `PUT /api/users/me/settings` | settings | `settings.update` | B1 |
| 26 | `GET /api/config/limits` (public) | settings | `settings.limits` | B1 |

---

## Appendix B — Traceability to `cahier_charge.md`

| `cahier_charge.md` | Topic | Handled in this plan |
|---|---|---|
| §2.1–2.3 | Scope, boundaries, session settings | §8.3, §8.8, §12, §8.13 |
| §3 | Integrity map model | §8.6, §11.5, §10.4 |
| §4 | Stress-test engine | §8.7, §10.2 |
| §5 | Defense engine & evaluation | §8.8, §8.9, §10.2, D-5 |
| §6 | Remediation | §8.10, §14.4 |
| §7 | Journey/screens/UX | §8 (screen-driven module map), §14.3, §19 |
| §8 | Two reports | §8.11, §24 (A-2) |
| §9 | AI architecture & rules | §10 |
| §10 | Technology, files, performance | §4, §17, §10.5, §19 |
| §11 | Database | §11 |
| §12 | REST API | §6, §8, Appendix A, §14 |
| §13 | Voice | §16, D-7, B8 |
| §14 | Security & privacy | §17, §19, §20 |
| §15 | Acceptance criteria | §21, §22 exit gates, §23 |
| §16 | Prioritized implementation plan | §22 (B1–B9) |
| §18 | Approved decisions & verifications | §24 (OQ-5/6/7/8 gates) |
| §19 | Environment variables | §4, §24 (no env additions) |
| §20 | Final definition of success | §22 exit gates, §23 |

---

**End of Phase 3 deliverable.** 12 business modules + cross-cutting middleware, 17 AI responsibility modules, a documented job/status model (OQ-9 resolved), a data model restricted to `cahier_charge.md` §11 tables, and a B1–B9 execution order that follows §16 — all conforming to `new files/architecture.md` and `new files/api-contract.md`, with no invented content (OQ-1) and no unrequested backend features.
