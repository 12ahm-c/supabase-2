# حِوار | HIWAR — Master Development Plan

**Document:** `new files/master-plan.md` (Phase 6)  
**Companions:** `new files/architecture.md` (Phase 1) · `new files/api-contract.md` (Phase 2) · `new files/backend-plan.md` (Phase 3) · `new files/frontend-plan.md` (Phase 4) · `new files/infra-plan.md` (Phase 5)  
**Version:** MVP — Specification v2.0

**Source-of-truth hierarchy:** `cahier_charge.md` (structure, 17 screens, 10-step journey, NFRs, §15 acceptance criteria, §16 implementation phases, §18–§19 constraints) → content source (`Ressources.md` — see `OQ-1`) → `new files/architecture.md` → `new files/api-contract.md` → `new files/backend-plan.md` / `new files/frontend-plan.md` / `new files/infra-plan.md` → this document.

> **Scope discipline (`tasks.md` rule):** Every phase, screen, endpoint, table, AI module, and infrastructure element in this master plan traces directly to `cahier_charge.md` and `new files/` Phase 1–5 specs. Nothing is carried over from `principales files/master-plan.md` (ShopManager: POS, inventory, debt, invoices, admin/employee RBAC, MongoDB, Redis, Socket.IO, FCM, cron jobs).

> **Content readiness note (`OQ-1`):** The actual content source (`Ressources.md`) is absent from the workspace. All phases below specify exact **content categories, schemas, and screen slots** grounded in `cahier_charge.md` §3–§8 and `api-contract.md`. Static UI copy, rubric labels, and illustrative demo data (`cahier_charge.md` §17) are finalized only once `Ressources.md` is provided (blocking static copy freeze in Phase 9 / `F9`). No actual content value is invented here.

---

## Table of Contents

1. [Purpose and Guiding Principles](#1-purpose-and-guiding-principles)
2. [Consolidated Decision & Open-Question Baseline](#2-consolidated-decision--open-question-baseline)
3. [Phase Architecture (9 Vertical Delivery Phases)](#3-phase-architecture-9-vertical-delivery-phases)
4. [Parallel Execution & Contract-First Strategy](#4-parallel-execution--contract-first-strategy)
5. [Detailed Phase Plans (Phase 1 – Phase 9)](#5-detailed-phase-plans-phase-1--phase-9)
6. [Cross-Phase Definition of Done & Release Acceptance Gates](#6-cross-phase-definition-of-done--release-acceptance-gates)
7. [Risk Management and Rollback Plan](#7-risk-management-and-rollback-plan)
8. [Change Control & Post-MVP Boundaries](#8-change-control--post-mvp-boundaries)

---

## 1. Purpose and Guiding Principles

This Master Plan unifies architectural boundaries (`architecture.md`), the 26 REST endpoint contracts (`api-contract.md`), the backend module/AI build (`backend-plan.md`), the 17-screen responsive/RTL UI build (`frontend-plan.md`), and hosting/security/CI/retention governance (`infra-plan.md`) into an incremental, dependency-ordered execution roadmap aligned with `cahier_charge.md` §16.

### Guiding Principles

1. **Contract-first synchronization:** `new files/api-contract.md` (26 endpoints, `{ success, data, error, meta }` envelope, Zod DTOs, exact enums) is the binding boundary between backend (`B1`–`B9`) and frontend (`F1`–`F9`). No silent divergence is permitted.
2. **Vertical, journey-ordered increments:** Instead of building isolated horizontal layers without end-to-end validation, execution follows the **9 product phases of `cahier_charge.md` §16** matching the 10-step user journey (`cahier_charge.md` §7.1):
   Foundation → Document Intelligence → Project Integrity Map → Stress-Test Engine → Adaptive Defense Engine → Answer Evaluation → Remediation → Voice (conditional) → Reports, Security & Release.
3. **Traceability chain integrity (`cahier_charge.md` §3.3):** Every build increment preserves stable UUID links across:
   `Claim → Evidence → Gap/Risk → Stress Test → Question → Answer → Remediation Action → Report`.
4. **Domain & epistemic honesty invariants (`cahier_charge.md` §3.2, §8.2, §9.3, §15.4):**
   - `unsupported` renders as **"not supported in the file"** — never `"false"`.
   - Project Integrity score and Defense Readiness score remain strictly separated across DB, API, UI, and reports.
   - AI outputs are validated with Zod before persistence or UI rendering; incomplete JSON is never displayed.
   - Uploaded documents are treated as untrusted data (prompt-injection defense mandatory).
   - No admin role or cross-user sharing exists in MVP (`A-1`: single human role = authenticated owner with RLS + server-side ownership checks).
5. **Separation of structure and actual content (`OQ-1`):** Code and specs wire the structures from `cahier_charge.md`; real domain content enters only via user ingestion or an approved `Ressources.md`.

---

## 2. Consolidated Decision & Open-Question Baseline

All prior phase decisions govern execution uniformly across backend, frontend, database, and infra:

| Source | Decisions Incorporated | Open Gates Managed Across Phases |
|---|---|---|
| **Phase 1 (`architecture.md`)** | `A-1` (single human role: authenticated owner), `A-2` (separate `project_integrity_reports` table), `A-3` (context-keyed evaluation weights config), `A-4` (async polling + dedupe), 17 AI responsibility modules via backend-only `AIProvider` (`xAI Grok`), 17 screens (`OQ-2`) | `OQ-1` (`Ressources.md` missing), `OQ-5` (Grok model/endpoint/docs), `OQ-6` (PDF/PPTX libs, no OCR), `OQ-7` (STT/TTS verification) |
| **Phase 2 (`api-contract.md`)** | 26 REST endpoints (21 in `§12` + 5 justified `⚙️` extensions), `GET /api/config/limits` public only, offset pagination (`page`/`limit`/`total`), `GET /api/sessions/:id/report` alias (`OQ-3`), Settings endpoints (`OQ-4`), `202` + `GET /api/projects/:id` polling (`§1.9`) | Consumed as binding contract by Phases 3–4 |
| **Phase 3 (`backend-plan.md`)** | `D-1` (in-process FIFO job runner + startup recovery), `D-2` (7-state `processing_status`), `D-3` (sync/async matrix), `D-4` (`profiles.preferences` JSONB), `D-5` (weights config), `D-6` (`project_issues` mapping for risk/contradiction/unknown), `D-7` (`voiceEnabled=false` flag), `D-8` (pluggable PDF/PPTX/TXT extractors, OCR excluded), `D-9` (random storage path `{user_id}/{uuid}`), `D-10` (in-process rate counters), `D-11` (`project_map_revisions` snapshots), `D-12` (dual Supabase client) | `D-6` spec-owner confirmation; `OQ-5` at Phase 1 (`B1`), `OQ-6` at Phase 2 (`B2`), `OQ-7` at Phase 8 (`B8`) |
| **Phase 4 (`frontend-plan.md`)** | `F-D1` (layered Auth/Prefs Context + typed query/polling hook + `sessionStorage` draft recovery + unit/component/contract-mock/a11y suites; pinned at `F1`), `VITE_USE_MOCKS` transport swap, 17-screen route table, RTL (`ar`) / LTR (`fr`/`en`) | `OQ-1` blocks static copy/demo dataset freeze before final QA (`Phase 9`) |
| **Phase 5 (`infra-plan.md`)** | `I-D1` (Static CDN + single Node.js Express instance + isolated Supabase per `dev`/`staging`/`prod`), `I-D2` (PWA deferred for MVP), `I-D3` (immediate hard cascade deletion, 30-day sanitized logs, strict no-model-training policy), `I-D4` (`20 MB / 200 pages / 15 questions` staging calibration baseline) | `OQ-8` resolved structurally; Staging calibration executed before Production launch (`Phase 9`) |

---

## 3. Phase Architecture (9 Vertical Delivery Phases)

Execution follows `cahier_charge.md` §16 strictly, synchronized 1:1 with `backend-plan.md` (`B1`–`B9`), `frontend-plan.md` (`F1`–`F9`), and `infra-plan.md` CI/Staging/Production gates:

```text
Phase 1: Project Foundation (B1 + F1 + Infra Dev/CI + Supabase Core)
   │
   ▼
Phase 2: Document Intelligence (B2 + F2 + Extraction Benchmark)
   │
   ▼
Phase 3: Project Integrity Map (B3 + F3)
   │
   ▼
Phase 4: Stress-Test Engine (B4 + F4)
   │
   ▼
Phase 5: Adaptive Defense Engine (B5 + F5)
   │
   ▼
Phase 6: Answer Evaluation (B6 + F6)
   │
   ▼
Phase 7: Remediation (B7 + F7)
   │
   ▼  (conditional gate: OQ-7 ar/fr/en verification)
Phase 8: Voice — Async STT/TTS (B8 + F8 + Storage Audio Rules)
   │
   ▼  (gate: OQ-1 content freeze + Staging Calibration + §15 Acceptance)
Phase 9: Reports, Security & Release (B9 + F9 + Staging QA + Production Deploy)
```

> **Why this partitioning (`tasks.md` rule):** `cahier_charge.md` §15 states HIWAR only achieves its product vision when analysis, integrity map, stress tests, adaptive panel, remediation, and two separate reports all trace together end-to-end. Vertical slicing keeps every screen, table, AI pipeline, and endpoint integrated step-by-step instead of leaving AI modules unverified until the end.

---

## 4. Parallel Execution & Contract-First Strategy

Within each Phase `N` (`1..9`), Backend, Frontend, Database, and Infrastructure proceed in parallel without blocking:

1. **Day 0 of Phase `N` — Contract & Schema Alignment:** Confirm the phase's endpoint shapes in `new files/api-contract.md`, Zod DTOs, and pending DB migrations.
2. **Backend Track (`B<N>`):**
   - Author SQL migration + RLS policies in `backend/src/db/migrations/` (run on Dev/Staging Supabase).
   - Implement repository, service, AI module(s) + Zod output schema, controller, routes, unit + contract + integration tests.
   - Publish endpoint handoff fixture/notes (`backend-plan.md` §6, §23).
3. **Frontend Track (`F<N>`):**
   - Implement screens and components against contract-shaped `*.mock.ts` via `services/apiTransport.ts` (`frontend-plan.md` §6).
   - Pin state/test libraries at `F1` (`F-D1`) and build all 6 required UI states (`loading`, `empty`, `error`, `success`, `save`, `recovery`) plus RTL (`ar`) / LTR (`fr`/`en`).
4. **Integration & Phase Handshake:**
   - Toggle `VITE_USE_MOCKS=false`, run end-to-end phase verification against the Dev/Staging backend and real Supabase Auth/Postgres/Storage, and verify every **Completion Criterion** before opening Phase `N+1`.

*(No Phase `N+1` endpoint or UI may ship into `main` until Phase `N` passes its CI validation gate and handshake checkpoint.)*

---

## 5. Detailed Phase Plans (Phase 1 – Phase 9)

---

### Phase 1 — Project Foundation (`cahier_charge.md` §16 Phase 1)

- **Goal:** Establish a secure, contract-compliant monorepo foundation with Supabase Auth, RLS-protected projects & preferences, safe file upload intake, env-validated server config, an xAI Grok `AIProvider` skeleton, and Screens `#1`, `#2`, `#3`, `#4`, `#5`, `#17` (initial).
- **Dependencies:**
  - Preceding specs: `architecture.md`, `api-contract.md`, `backend-plan.md` (`B1`), `frontend-plan.md` (`F1`), `infra-plan.md`.
  - **External verification gate (`OQ-5` / `cahier_charge.md` §18.2.1):** Verify current xAI documentation before configuring `GROK_MODEL` and `GROK_BASE_URL` in `.env` (no hardcoded model/endpoint).
  - Tooling pin (`F-D1`): Select exact frontend query/test libraries at `F1` setup.

| Track | Concrete Tasks |
|---|---|
| **Backend (`B1`)** | - Workspace skeleton (`backend/src/`), Zod env loader enforcing the exact 11 `.env` variables from `cahier_charge.md` §19 (fail fast if missing secrets).<br>- Cross-cutting middlewares: `{ success, data, error, meta }` envelope, `AppError`, `auth` (Supabase JWT verification), `ownership` (server-side `resource.user_id === token.user_id`), `validate` (Zod), `limits` (`D-10` in-process per-user rate limiters), structured JSON logger + request ID (`infra-plan.md` §13.1), metrics hooks.<br>- Dual Supabase clients (`D-12`: `userClient` + `adminClient`).<br>- `files` module: multipart intake, magic-byte MIME sniffing (`pdf`, `pptx`, `txt`), size enforcement (`MAX_FILE_SIZE_MB`), random `{user_id}/{uuid}` storage paths (`D-9`), short-lived signed URLs, failed-insert storage rollback (`infra-plan.md` §12.1).<br>- `projects` module (`POST /api/projects`, `GET /api/projects`, `GET /api/projects/:id` initial polling shape), `settings` module (`GET /api/config/limits` public + `GET/PUT /api/users/me/settings` with `voiceEnabled = false` per `D-7`).<br>- `AIProvider` interface + `GrokProvider` skeleton (`GROK_API_KEY` server-only, timeouts, bounded retries, token/cost/latency logging).<br>- In-process FIFO job runner skeleton (`D-1`) + startup recovery hook. |
| **Frontend (`F1`)** | - React + Vite + TypeScript setup, Tailwind CSS, central `services/apiClient.ts` (bearer injection, `401` refresh-and-retry, envelope unwrapping), `services/apiTransport.ts` mock adapter (`VITE_USE_MOCKS`), Zod client schemas, `i18n/` (`ar` RTL / `fr` / `en` LTR), `PublicLayout`, RTL-aware `AppShell`.<br>- Build **Screen #1 Landing Page (`/`)**, **Screen #2 Authentication (`/auth`)** (Supabase Auth + privacy notice link), **Screen #3 Dashboard (`/dashboard`)**, **Screen #4 New Project (`/projects/new`)**, **Screen #5 Document Upload (`/projects/upload`)** (displaying `/api/config/limits` before upload + explicit no-OCR note), and **Screen #17 Settings (`/settings`)** (language, audio setting placeholder, limits display).<br>- Implement all 6 cross-cutting states (`loading`, `empty`, `error`, `success`, `save`, offline/interrupted banner). |
| **Database** | - Initial SQL migrations: `profiles` (extended with `preferences` JSONB per `D-4`) and `projects` (`id`, `user_id`, `title`, `description`, `original_file_path`, `original_file_name`, `file_type`, `extracted_text`, `analysis_json`, `processing_status`, `processing_error`, `language`, timestamps).<br>- Enable RLS + owner-scoped policies on `profiles` and `projects`.<br>- Configure private Supabase Storage bucket (`project-documents`) with `{user_id}` prefix ownership RLS (`infra-plan.md` §6.2). |
| **Integration** | - Wire Supabase Auth signup/signin (`VITE_SUPABASE_URL` + `VITE_SUPABASE_ANON_KEY`) end-to-end with Express `auth` middleware.<br>- Verify mock → real backend swap for `GET /api/config/limits`, `POST/GET /api/projects`, `GET/PUT /api/users/me/settings`.<br>- Confirm CORS allows only configured frontend origin (`infra-plan.md` §8.2). |
| **Infrastructure** | - Create isolated **Development** and **Staging** Supabase projects + `.env.example` (empty values; `.env` git-ignored).<br>- Configure CI validation gate on PR/main: `lint`, `typecheck`, unit/contract tests, both builds, and `frontend/dist` secret scan confirming zero `GROK_API_KEY` or `SUPABASE_SERVICE_ROLE_KEY` (`infra-plan.md` §9.3, §11.2).<br>- Provision Staging CDN (frontend) + single Staging Node.js host (`NODE_ENV=staging`) with root `npm run dev` locally. |
| **Testing** | - Unit: env Zod schema validation, file magic-byte MIME filter, `AppError` / envelope formatter, frontend i18n/RTL toggle + client form Zod tests.<br>- Contract: `POST/GET /api/projects`, `GET /api/projects/:id`, `GET /api/config/limits`, `GET/PUT /api/users/me/settings`.<br>- Integration/Security: User A cannot read User B's project or generate User B's signed URL (`404 NOT_FOUND`); spoofed `.pdf` fails with `415 UNSUPPORTED_FILE_TYPE`; oversized upload fails with `413 FILE_TOO_LARGE`. |

- **Expected Output:** Authenticated users can register/sign in, see pre-upload limits, create text or file projects securely stored in Supabase, manage language preferences, and browse their dashboard on mobile and desktop (RTL/LTR).
- **Completion Criteria:**
  - All `B1` endpoints pass contract tests and return exact envelope shapes.
  - Cross-user RLS and storage isolation test passes (User A → `404` on User B).
  - Secret scan proves zero server secrets in `frontend/dist` and browser network calls (`cahier_charge.md` §15.5).
  - Screens `#1–#5` and `#17` (initial) pass all 6 UI states in `ar` (RTL), `fr`, and `en`.

---

### Phase 2 — Document Intelligence (`cahier_charge.md` §16 Phase 2)

- **Goal:** Extract text from PDF, PPTX, and TXT files while preserving page/slide references, produce initial AI document analysis with honest reporting of unreadable pages, and let owners review and correct extracted text with retained change source.
- **Dependencies:**
  - Phase 1 complete and signed off.
  - **External verification gate (`OQ-6` / `cahier_charge.md` §18.2.2):** Benchmark and select PDF/PPTX extraction libraries (`D-8`: page/slide fidelity first; **OCR excluded from MVP** unless separately approved).

| Track | Concrete Tasks |
|---|---|
| **Backend (`B2`)** | - Implement pluggable `DocumentExtractor` adapters (`pdf`, `pptx`, `txt`) preserving page/slide numbers, tracking `extractedPages`, `readablePages`, `unreadablePages`, `unreadableNote`, and bounding extraction by `MAX_DOCUMENT_PAGES` (`D-8`).<br>- Implement long-document reference-preserving chunking (`cahier_charge.md` §10.1).<br>- Implement AI Module **#1 Document Analyzer** via `GrokProvider.analyzeDocument()` with Zod `AnalysisOutput` validation + untrusted-document prompt framing (`cahier_charge.md` §9.3, §14).<br>- Register `analyze` job on in-process job runner (`D-1`): `received/analyzed/failed → extracting → analyzed | failed`, atomic claim dedupe (`409 OPERATION_IN_PROGRESS`), `forceRerun` support, `422 EXTRACTION_FAILED` with clear user message on unreadable files, `503 PROVIDER_*` mapping (`D-3`).<br>- Implement `POST /api/projects/:id/analyze` (`202` async or `200` existing result), enrich `GET /api/projects/:id` (`extractedText`, `analysis`), and implement `PATCH /api/projects/:id` for user extraction corrections recording `source_type = user_correction` in `project_map_revisions`. |
| **Frontend (`F2`)** | - Build **Screen #6 Project Analysis / Document Review (`/projects/:id/analysis`)** (`frontend-plan.md` §9.6): trigger `analyze`, bounded status polling on `GET /api/projects/:id` (`§10.2`), extraction stats + prominent `unreadableNote` callout, initial summary card, page/slide-badged excerpt list (`SourceRef`, never fabricated), `forceRerun` control.<br>- Build extraction review & correction modal/editor (`PATCH /api/projects/:id`) showing explicit `user_correction` attribution and saving unsent edits in `sessionStorage` on network drop. |
| **Database** | - Migration: `project_map_revisions` (`id`, `project_id`, `revision_number`, `change_summary`, `source_type`, `snapshot_json` nullable per `D-11`, `created_at`) + RLS policies + unique `(project_id, revision_number)` index. |
| **Integration** | - Swap `analyze` and `PATCH /projects/:id` mocks to live Staging backend; verify async `202` → `extracting` → `analyzed` UI polling and restart recovery (`D-1`). |
| **Infrastructure** | - Verify `MAX_DOCUMENT_PAGES` and extraction heap memory footprint on Staging single Node instance against sample PDF/PPTX up to baseline limits (`I-D4`).<br>- Verify AI call metrics logging (`operation`, `model`, `tokens`, `estimatedCostUsd`, `latencyMs`, `outcome`) emits zero document text or prompts (`infra-plan.md` §13.1–§13.2). |
| **Testing** | - Unit: PDF/PPTX/TXT page-anchor extractor tests, chunking tests, Zod `AnalysisOutput` rejection of malformed/fabricated refs, job runner atomic claim & startup crash recovery (`extracting → failed`).<br>- Integration/Contract: `POST /analyze` (sync cached `200` vs async `202` vs concurrent `409`), scanned/unreadable PDF returning `422 EXTRACTION_FAILED` cleanly (`cahier_charge.md` §15.5), `PATCH /projects/:id` recording `user_correction` revision.<br>- Adversarial: Prompt-injection string inside uploaded TXT/PDF ignored by Document Analyzer (`cahier_charge.md` §14). |

- **Expected Output:** Users upload PDF/PPTX/TXT or paste text, monitor analysis status, inspect summary and page/slide-anchored excerpts (including honest unreadable-page notices), and save traceable extraction corrections.
- **Completion Criteria:**
  - `POST /analyze`, `GET /projects/:id`, and `PATCH /projects/:id` pass contract & integration tests.
  - Unreadable/corrupt file yields clear UX message without claiming unread pages were analyzed (`cahier_charge.md` §2.2, §15.5).
  - Server restart during `extracting` cleanly resets row to `failed` without duplicate AI billing (`D-1`).
  - Prompt-injection test passes in CI/Staging.

---

### Phase 3 — Project Integrity Map (`cahier_charge.md` §16 Phase 3)

- **Goal:** Build and visualize HIWAR's traceable Project Integrity Map distinguishing claims, evidence, assumptions, risks/constraints, dependencies, contradictions (both sides + sources), and unknowns without conflating missing evidence with falsehood.
- **Dependencies:** Phase 2 complete and signed off; `D-6` (`project_issues` mapping) confirmed with spec owner (`backend-plan.md` §24.2).

| Track | Concrete Tasks |
|---|---|
| **Backend (`B3`)** | - Implement AI Modules **#2 Claim Extractor, #3 Evidence Mapper, #4 Assumption Analyzer, #5 Risk Analyzer, #6 Contradiction Detector, #7 Project Integrity Map Builder** (`GrokProvider.buildIntegrityMap()`), reusing saved `analysis_json` + referenced excerpts (`cahier_charge.md` §10.1).<br>- Enforce `cahier_charge.md` §9.3 rules in Zod schemas + post-processing: never emit `documented` without a non-empty `SourceRef`; contradictions require both sides (`source_item` / `related_item_ids_json`); never fabricate page refs; no `isFalse` boolean.<br>- Implement async `POST /api/projects/:id/integrity-map` (`create` vs `rebuild`, preserving valid user corrections across rebuilds and creating `project_map_revisions` snapshots per `D-11`).<br>- Implement `GET /api/projects/:id/integrity-map` (filters by `type`, `epistemicStatus`, `importance`, optional `revision=N`) and `PATCH /api/projects/:id/integrity-map` (user corrections/clarifications enforcing `SourceRef` for `documented` + `source_type` ledger entry). |
| **Frontend (`F3`)** | - Build **Screen #7 Project Integrity Map (`/projects/:id/map`)** (`frontend-plan.md` §9.7): async build/rebuild trigger + polling (`map_building → map_ready`), revision badge + historical revision switcher, importance/type/epistemic filters, responsive card + visual relationship graph.<br>- Strictly enforce neutral UX (`cahier_charge.md` §7.3): render `unsupported` as localized **"not supported in the file"** (never `"false"`), no red/green categorical pass/fail judgment colors, confidence displayed as automated estimate.<br>- Build **Screen #8 Claims & Evidence Details (`/projects/:id/map/items/:itemId`)** (`§9.8`): linked evidence/dependencies/issues, `SourceRef` chips, contradiction `bothSides` comparison, and inline correction/clarification drawer (`PATCH /api/projects/:id/integrity-map`) with client Zod checks. |
| **Database** | - Migrations: `project_claims`, `project_evidence`, `claim_evidence_links`, `project_assumptions`, `project_dependencies`, `project_issues` (`issue_type`, `severity`, `confidence`, `related_item_ids_json`, `status`, `recommended_action`) + foreign keys, indexes, cascade deletes, and owner-scoped RLS on all 6 tables. |
| **Integration** | - Connect Screens `#7` and `#8` to live `POST/GET/PATCH /integrity-map`; verify `project_map_revisions` snapshots increment monotonically and `GET .../integrity-map?revision=N` renders prior revisions accurately (`409 INVALID_STATE` on pre-map text-only revisions per `D-11`). |
| **Infrastructure** | - Confirm Staging DB query performance on full map graph assembly (`D-6` multi-table joins) and index coverage before Phase 4. |
| **Testing** | - Unit: `D-6` map assembly invariants, rejection of `documented` without `SourceRef`, rejection of single-sided `contradicted`, rebuild correction preservation.<br>- Integration/Contract: Full build → `GET` → `PATCH` (`documented` guard + clarification) → `rebuild` → historical `?revision=N` query.<br>- UI/A11y/RTL: Verify Screen `#7` card/graph readability on mobile & desktop, RTL mirroring, icon+text semantic badges (no color-only coding), and localization of `"not supported in the file"` in `ar`/`fr`/`en`. |

- **Expected Output:** Interactive, filterable, source-linked Project Integrity Map (plus item detail and revision history) cleanly separating documented facts, inferences, unsupported claims, assumptions, contradictions, and unknowns.
- **Completion Criteria:**
  - Meets `cahier_charge.md` §15.1 acceptance criteria (extracts core claims & evidence, distinguishes assumptions/unknowns/unsupported/contradictions, links non-fabricated page/slide refs, preserves user correction source).
  - All 3 `integrity-map` endpoints pass contract tests; zero raw JSON or `isFalse` concepts appear anywhere.

---

### Phase 4 — Stress-Test Engine (`cahier_charge.md` §16 Phase 4)

- **Goal:** Plan, justify, run, and persist traceable stress tests (at least 3 runnable MVP types: Evidence Challenge, Assumption Challenge, What-if/Counter-scenario; supporting all 8 enum types) and rank identified gaps by importance.
- **Dependencies:** Phase 3 complete (`map_ready` project state required before stress testing).

| Track | Concrete Tasks |
|---|---|
| **Backend (`B4`)** | - Implement AI Module **#8 Stress-Test Planner** (`GrokProvider.planStressTests()`) accepting `mode: "auto" | "specified"`, selecting ≥3 suitable types in `auto` based on project type/maturity/map items and storing explicit selection rationale.<br>- Enforce `cahier_charge.md` §4.1, §9.3, §15.2: every test links to specific map item IDs / `issue_id`; What-if tests use stated project values only (or clearly labeled scenario assumptions — never invented figures); results include `missingInformation`, `confidence`, and external-verification flags.<br>- Implement async `POST /api/projects/:id/stress-test` (`testing → map_ready` on `D-1` runner, dedupe `409`, optional `issueId` targeted retest), `GET /api/projects/:id/stress-tests` (paginated `StressTestDTO[]` with `issueId`/`testType`/`status` filters), and `GET /api/projects/:id/issues` (gap ranking by severity/importance/confidence, filters). |
| **Frontend (`F4`)** | - Build **Screen #9 Stress Test Results (`/projects/:id/stress-tests`)** (`frontend-plan.md` §9.9): run mode selector (`auto` vs `specified` across the 8 types), polling during `testing`, `StressTestDTO` cards showing `testType`, `selectionRationale` ("Why chosen"), linked `targetItemIds`, `hypothesisOrQuestion`, `sourceInputs`, `result`, `confidence` estimate, `missingInformation`, and `requiresExternalVerification` badge.<br>- Display ranked `IssueDTO` priority gaps panel with severity/status/type filters and direct navigation to Screen #10 (Session Config) or Screen #13 (Remediation Center). |
| **Database** | - Migration: `stress_tests` (`id`, `project_id`, nullable `session_id`, `issue_id`, `test_type`, `test_prompt`, `expected_signals_json`, `result_json`, `status`, `created_at`) + indexes on `(project_id, issue_id)` + RLS. |
| **Integration** | - Connect Screen `#9` end-to-end to `POST /stress-test`, `GET /stress-tests`, and `GET /issues`; verify clicking a targeted item opens `#8` item details and remediation-triggered retests filter cleanly by `issueId`. |
| **Infrastructure** | - Track Staging Grok token usage & latency per stress-test batch in observability logs (`infra-plan.md` §13.2) to validate timeout headroom. |
| **Testing** | - Unit: `Stress-Test Planner` Zod validation (rejects empty `targetItemIds` or empty `selectionRationale`; ≥3 types in `auto` mode), gap ranking comparator.<br>- Integration/Contract: `POST /stress-test` (both `auto` and `specified`), `GET /stress-tests` pagination/filtering, `GET /issues` ordering, `409 INVALID_STATE` when map is absent.<br>- UI: Verify scenario assumptions vs project facts labels, confidence-estimate labels, and `sessionStorage` filter state recovery. |

- **Expected Output:** Users run automated or targeted stress tests linked to specific integrity map items, understand why each test ran, inspect confidence limits and missing information, and view ranked priority gaps.
- **Completion Criteria:**
  - Meets `cahier_charge.md` §15.2 acceptance criteria (≥3 runnable MVP types, item-linked, explained rationale, no ungrounded invented figures, explicit confidence/external-verification limits).
  - All 3 endpoints pass contract + RLS integration tests.

---

### Phase 5 — Adaptive Defense Engine (`cahier_charge.md` §16 Phase 5)

- **Goal:** Configure virtual defense sessions (context, difficulty, language, question count 5/10/15 default 10, training mode, 3 distinct panel roles) and run a one-question-at-a-time panel session driven by map gaps and stress-test results.
- **Dependencies:** Phase 4 complete (`stress-test` results & ranked `project_issues` available to inform gap ranking; `POST /sessions` requires `map_ready` project).

| Track | Concrete Tasks |
|---|---|
| **Backend (`B5`)** | - Implement `sessions` module (`POST /api/sessions`, `GET /api/sessions/:id`, `POST /api/sessions/:id/start` sync `200` per `D-3` with per-session in-flight lock).<br>- Implement extensible session context registry (`hackathon`, `graduation_project`, `investor`, `manager_official`, `research_study`, `custom` — `architecture.md` P12) and validate `questionCount ∈ {5, 10, 15}` (default `10`).<br>- Implement AI Modules **#9 Panel Persona Engine** (Technical expert, Decision-maker, Strategic critic — distinct priorities & questioning styles per `cahier_charge.md` §5.2) and **#10 Question Engine** (`GrokProvider.generateQuestion()`): rank gaps → choose item + stress test + role → generate first question + persist internal `selectionRationale`, `skillOrEvidenceAssessed`, `strongAnswerIndicators`, `sourceRefs`.<br>- Enforce one active question at a time (`api-contract.md` §12.2) and ensure `QuestionDTO` sent to the client on `/start` and `GET /sessions/:id` does **NOT** leak `selectionRationale` or `strongAnswerIndicators` pre-answer (`api-contract.md` A.9). |
| **Frontend (`F5`)** | - Build **Screen #10 Session Configuration (`/projects/:id/sessions/new`)** (`frontend-plan.md` §9.10): extensible context selector, difficulty, language (`ar`/`fr`/`en`), question count (`5 | 10 | 15`, default `10`), training mode (`critique_after_each_answer` vs `continuous_simulation_then_review`), 3 panel roles display/config.<br>- Build **Screen #11 Virtual Panel Session (`/sessions/:id`)** shell (`§9.11`): active panel role badge, `testType` chip, always-visible `questionText` + `sourceRefs` (`cahier_charge.md` §13), progress meter (`answeredCount / totalQuestions`), collapsible question history drawer, text answer workspace (prepared for F6/F8), and `sessionStorage` + `GET /api/sessions/:id` reconnect recovery (`§11`). |
| **Database** | - Migrations: `sessions` (retained + context, difficulty, language, question_count, training_mode, panel_roles_json, status, timestamps) and `session_questions` (extended with `issue_id`, `stress_test_id`, `targeted_item_id`, `test_type`, `panel_role`, `selection_rationale`, `skill_or_evidence_assessed`, `strong_answer_indicators_json`, `source_refs_json`, `question_order`) + RLS. |
| **Integration** | - Connect Screen `#10` → `POST /sessions` → `/start` → Screen `#11` real session lifecycle; test browser refresh / connection interruption mid-session restoring exact active question and history via `GET /api/sessions/:id`. |
| **Infrastructure** | - Verify `MAX_QUESTIONS_PER_SESSION` hard ceiling enforcement (`cahier_charge.md` §19) and per-session in-memory lock stability on Staging single Node instance (`backend-plan.md` §14.3). |
| **Testing** | - Unit: session settings Zod validation (`default 10`), session state machine (`created → in_progress → finished`), `QuestionDTO` projection stripping pre-answer rationale.<br>- Integration/Contract: `POST /sessions`, `GET /sessions/:id`, `POST /start` (`409 INVALID_STATE` on already-started session or unmapped project), non-equal panel turn distribution logic across 3 distinct personas. |

- **Expected Output:** Users configure a tailored defense session, start the panel, and face context-aware questions anchored in their project's actual gaps and stress tests with zero pre-answer rationale leaks and resilient session recovery.
- **Completion Criteria:**
  - All 3 `sessions` start/config endpoints pass contract & ownership tests.
  - Questions store linked `targetedItem`, `testType`, `panelRole`, and hidden rationale fields per `cahier_charge.md` §5.3.
  - Mid-session page reload/reconnect restores state seamlessly on desktop and mobile RTL/LTR.

---

### Phase 6 — Answer Evaluation (`cahier_charge.md` §16 Phase 6)

- **Goal:** Evaluate user answers against project content, prior answers, and targeted items across the 6 weighted dimensions; run adaptive follow-up decisions; update answer↔issue links without unfounded epistemic promotion; support both immediate critique and continuous simulation modes; generate the Defense Readiness Report upon `/finish`.
- **Dependencies:** Phase 5 complete.

| Track | Concrete Tasks |
|---|---|
| **Backend (`B6`)** | - Implement AI Modules **#11 Answer Evaluator** (`GrokProvider.evaluateAnswer()`), **#12 Follow-up Decision Engine** (`GrokProvider.decideFollowUp()`), **#13 Project Map Updater** (constrained: NEVER auto-promotes `user_asserted` → `documented` — `cahier_charge.md` §5.1, §9.3), **#15 Weakness & Skill Tracker**, and **#17 Defense Readiness Report Generator** (`session_reports`).<br>- Implement context-keyed evaluation weights config (`D-5` seeded with `25%` accuracy / `20%` evidence & arguments / `20%` project understanding / `15%` clarity / `10%` handling objections / `10%` delivery; persisted per evaluation).<br>- Enforce `cahier_charge.md` §5.4: never infer vocal confidence or body language from text (`delivery = null` when text-only); distinguish supported vs generic answers; populate `missingEvidence`, `potentialContradictions`, `skillOrEvidenceAssessed`.<br>- Implement `POST /api/sessions/:id/answer` (sync `200`, respects training vs continuous simulation payload gating), `POST /api/sessions/:id/next` (follow-up decisions: `request_evidence`, `clarification`, `counter_scenario`, `follow_up`, `next_topic`, `session_complete`), `POST /api/sessions/:id/finish` (idempotent `200`, persists Readiness Report), and `GET /api/sessions/:id/readiness-report` (+ `/report` alias per `OQ-3`). |
| **Frontend (`F6`)** | - Complete **Screen #11** text answer submission (`POST /answer` with draft persistence in `sessionStorage` + retry on timeout) and Next Question / Finish transitions (`POST /next`, `POST /finish`).<br>- Build **Screen #12 Answer Feedback (`/sessions/:id/feedback` + inline training panel)** (`frontend-plan.md` §9.12): immediate display after `/answer` in `critique_after_each_answer` mode; suppressed during `continuous_simulation_then_review` until session end (`cahier_charge.md` §2.3, §7.3). Displays 6 dimension scores + applied weights (`delivery: null` handled cleanly), `rationale`, `selectionRationale`, `skillOrEvidenceAssessed`, `strongAnswerIndicators`, `missingEvidence`, `potentialContradictions`, and adaptive next-step reason. |
| **Database** | - Migrations: `answers`, `evaluations` (6 dimension scores + `weights_json`, `rationale`, `generic_answer_flag`), `answer_issue_links`, `user_skill_profiles` (reconciled + extended), `session_reports` (readiness report payload & estimate) + RLS on all 5 tables. |
| **Integration** | - End-to-end test of both modes: (1) immediate critique loop checking generic answer → adaptive gap-linked follow-up → updated evaluation; (2) continuous simulation verifying critique stays hidden until `/finish`. |
| **Infrastructure** | - Verify per-call Grok timeouts and budget/quota logging under multi-turn Q&A sequences on Staging (`infra-plan.md` §13.2–§13.3). |
| **Testing** | - Unit: evaluation weights sum = 100%, `delivery = null` rule for text answers, continuous-mode field stripping, no auto-promotion of `epistemic_status` to `documented`.<br>- Integration/Contract: `POST /answer` (wrong `questionId` → `400`, duplicate answer → `409`), `POST /next` decision branching, `POST /finish` idempotency, `GET /readiness-report` & `/report` alias ensuring **zero** project integrity score contamination (`cahier_charge.md` §8.2, §15.4). |

- **Expected Output:** Full adaptive defense loop where panel questions adapt based on answer quality, generic answers draw targeted follow-ups, modes behave cleanly, and finishing produces a saved Readiness Report.
- **Completion Criteria:**
  - Meets `cahier_charge.md` §15.3 acceptance criteria (questions linked to map/tests, adaptive follow-up linked to gap, evaluation distinguishes supported vs generic answer with rationale, training vs simulation modes preserved).
  - Readiness Report never includes or merges Project Integrity score.

---

### Phase 7 — Remediation (`cahier_charge.md` §16 Phase 7)

- **Goal:** Allow owners to record concrete remediation actions with evidence references, automatically review whether a visible basis exists without resolving on promises alone, maintain immutable change history, re-examine dependencies, and queue targeted retests with different scenarios.
- **Dependencies:** Phase 6 complete (or parallel after Phase 4 with Phase 5–6, integrated cleanly before Phase 9).

| Track | Concrete Tasks |
|---|---|
| **Backend (`B7`)** | - Implement `remediation` module + `POST /api/issues/:id/remediation` (`201 Created`, sync review with `pending` background-retry fallback per `D-3`).<br>- Implement AI Module **#14 Remediation Reviewer** (`GrokProvider.reviewRemediation()`): enforce the 5-state machine (`open`, `in_progress`, `provisionally_resolved`, `needs_external_verification`, `resolved` — `cahier_charge.md` §6). Hard rules: promise-only actions stay `in_progress`/`open`; `resolved` requires visible evidence/information + explained automated review; external verification requirements stay `needs_external_verification`; `already resolved → 409 INVALID_STATE`.<br>- Write immutable history entry (who, when, affected items, status-change reason, `submitted_evidence_refs_json`) and `project_map_revisions` record (`source_type = remediation`).<br>- Trigger dependency re-examination + enqueue targeted stress-test retest (`stress_tests.issue_id`, **different scenario**) on the `D-1` job runner.<br>- Extend `GET /api/projects/:id/issues?includeHistory=true` with remediation history entries. |
| **Frontend (`F7`)** | - Build **Screen #13 Remediation Center (`/projects/:id/remediation`)** (`frontend-plan.md` §9.13): ranked `IssueDTO` queue grouped by the 5 remediation states, action submission drawer (`userAction` + `submittedEvidenceRefs` attaching page/slide/excerpts/URLs), clear explanation why promise-only input did not resolve a gap, immutable history timeline, and queued retest status polling + link to Screen #9 (`StressTestDTO` filtered by `issueId`). |
| **Database** | - Migration: `remediation_actions` (`id`, `project_id`, `issue_id`, `user_action`, `submitted_evidence_refs_json`, `review_status`, `review_reason`, `prior_issue_status`, `next_issue_status`, `retested_stress_test_id`, timestamps) + indexes + RLS. |
| **Integration** | - Connect Screen `#13` → `POST /api/issues/:id/remediation` → `GET /api/projects/:id/issues?includeHistory=true` → queued `GET /api/projects/:id/stress-tests?issueId=...`; verify map revision increments and downstream dependencies refresh. |
| **Infrastructure** | - Verify `pending` remediation retry safety on backend restart and confirm Staging deletion cascades remove `remediation_actions` on project deletion (`infra-plan.md` §12.1). |
| **Testing** | - Unit: 5-state transition table + illegal transition guards, promise-only rejection rule, external-verification lock.<br>- Integration/Contract: Submit promise-only remediation (remains non-resolved with explanation) → submit evidence-backed remediation (accepted + map revision + re-examined dependencies + different-scenario retest queued) → attempt remediation on `resolved` issue (`409 INVALID_STATE`). |

- **Expected Output:** Complete closed-loop remediation center tracking user actions, resisting unfounded resolutions, preserving audit history, and triggering new-scenario retesting.
- **Completion Criteria:**
  - Meets `cahier_charge.md` §15.4 remediation rules (record, reevaluate, preserve history, never resolve without explained basis).
  - Re-examination and different-scenario retest verified end-to-end.

---

### Phase 8 — Voice: Asynchronous STT / TTS (`cahier_charge.md` §16 Phase 8 — Conditional on `OQ-7`)

- **Goal:** Enable optional asynchronous voice interaction (play question audio on user action, record microphone answer, transcribe via STT, allow user review/correction before evaluation) **only after** verifying a compatible STT/TTS provider across Arabic, French, and English (`OQ-7`).
- **Dependencies:**
  - Phase 6 complete (`POST /answer` and Screen #11 live).
  - **Mandatory external gate (`OQ-7` / `cahier_charge.md` §2.2, §13, §18.2.3):** Benchmark candidate STT/TTS providers for `ar`, `fr`, `en` accuracy, cost, and data privacy (no model training without consent). **If unverified or unsupported, `voiceEnabled` stays `false` (`D-7`) and Phase 9 ships cleanly with text-only Q&A.**

| Track | Concrete Tasks |
|---|---|
| **Backend (`B8`)** | - Implement backend-only STT/TTS provider adapter (only if `OQ-7` verification passes; credentials added to backend env schema via documented infra update per `infra-plan.md` §9.1).<br>- Flip code/env feature gate `voiceEnabled` (`D-7`); keep `409 VOICE_NOT_ENABLED` behavior verified when disabled.<br>- Implement `POST /api/sessions/:id/audio-answer` (sync `200` within bounded timeout per `D-3`): validate audio MIME/size, store under random `{user_id}/{uuid}`, transcribe via STT, return `audioAnswerId` + `transcript` for user review before `POST /api/sessions/:id/answer` submits it.<br>- Optionally generate short-lived signed TTS playback URLs on `QuestionDTO` (text remains mandatory alongside audio). |
| **Frontend (`F8`)** | - Enable async voice UI inside **Screen #11** when `voiceEnabled === true` (`frontend-plan.md` §9.11, `cahier_charge.md` §13): question text **always visible**, play/pause/replay controls with loading state, **zero default autoplay**, explicit mic permission UX, recording timer, upload progress, re-record control, editable transcript review box before calling `POST /answer`, and understandable error fallback to text input.<br>- Activate `audioAutoplay` preference toggle in **Screen #17 Settings**. |
| **Database / Storage** | - Configure private Supabase Storage prefix/bucket rules (`{user_id}/{uuid}`, short-lived signed URLs, cascade delete with session/project/account per `infra-plan.md` §6.2, §12.1) and optional `audio_answer_id` reference metadata on `answers` if persisted. |
| **Integration** | - Verify full async round-trip (`play question → record → upload → review/edit transcript → POST /answer → delivery score populated only when verified`). Test graceful fallback when mic permission is denied or STT fails. |
| **Infrastructure** | - Register verified STT/TTS secrets in Staging/Production encrypted secret store (backend-only; add to `frontend/dist` secret check if applicable) and monitor STT/TTS cost/latency metrics (`infra-plan.md` §13.2). |
| **Testing** | - Flag-off tests: confirm `POST /audio-answer` → `409 VOICE_NOT_ENABLED` and voice UI remains hidden (`D-7`).<br>- Flag-on tests (per verified language `ar`/`fr`/`en`): MIME/size check (`415`/`413`), transcript edit reflected in evaluated answer, autoplay disabled by default, storage cleanup on project/account deletion. |

- **Expected Output:** Conditional async voice defense flow (never live low-latency audio) with mandatory text visibility, transcript correction, and clear error fallbacks; safely inert when `voiceEnabled=false`.
- **Completion Criteria:**
  - Verified against `cahier_charge.md` §13 and §15.3 (if enabled) OR cleanly verified disabled (`409 VOICE_NOT_ENABLED`, text-only parity) without blocking Phase 9 release.

---

### Phase 9 — Reports, Security & Release (`cahier_charge.md` §16 Phase 9)

- **Goal:** Deliver the two strictly separated reports (Project Integrity Report & Defense Readiness Report) plus User Progress/Session History; complete full `Ressources.md` copy/demo freeze (`OQ-1`), Staging limits calibration (`OQ-8` / `I-D4`), security/RLS/prompt-injection hardening (`§15.5`), and Production launch.
- **Dependencies:**
  - Phases 1–7 complete (Phase 8 included if `OQ-7` passed, otherwise text-only `voiceEnabled=false`).
  - **`OQ-1` resolution gate:** Supply `Ressources.md` to finalize any remaining static domain copy and the clearly labeled illustrative judge/demo project (`cahier_charge.md` §17) without inventing content.

| Track | Concrete Tasks |
|---|---|
| **Backend (`B9`)** | - Implement AI Module **#16 Project Integrity Report Generator** and `GET /api/projects/:id/integrity-report` (`refresh=true` regeneration only when `mapRevision` changed — `backend-plan.md` §18). Enforce wording distinction (`documented` from file vs `inferred` vs `user_asserted`), unverified-items list, priority gaps, addressed vs remaining items, and page/slide references (`cahier_charge.md` §8.1).<br>- Implement `progress` module (`GET /api/users/me/progress`) aggregating `user_skill_profiles`, session history, and retest progress trends.<br>- Finalize `settings` (`GET/PUT /api/users/me/settings`) and verify strict score separation across `project_integrity_reports` and `session_reports` (`cahier_charge.md` §8.2, §15.4). |
| **Frontend (`F9`)** | - Build **Screen #14 Project Integrity Report (`/projects/:id/integrity-report`)** (`frontend-plan.md` §9.14): integrity metrics, supported vs `"not supported in the file"` claims, assumptions/risks/contradictions/unknowns, stress-test summary, priority gaps, addressed vs needs-verification items, source origin badges, `SourceRef` links, and refresh trigger.<br>- Build **Screen #15 Defense Readiness Report (`/sessions/:id/readiness-report`)** (`§9.15`): estimated readiness score, 6-dimension breakdown, struggled questions, retesting progress, training plan — visually and structurally separated from Screen #14.<br>- Build **Screen #16 User Progress / Session History (`/progress`)** (`§9.16`) linking sessions, projects, and skill trends.<br>- Perform full cross-app accessibility audit (`§13.4`), RTL (`ar`) / LTR (`fr`/`en`) layout QA, responsive mobile/desktop QA, demo data labeling check (`§17`), and production bundle audit. |
| **Database** | - Migration: `project_integrity_reports` (`id`, `project_id`, `map_revision`, `report_json`, timestamps — per `A-2`) + RLS.<br>- **Pre-release schema/security audit (`cahier_charge.md` §11.1, §18.2.6):** verify all indexes, unique constraints, and cascade deletion chains (`infra-plan.md` §12.1) across all 19 tables in Staging before Production migration. |
| **Integration** | - Execute the **9-step Judge Demo Scenario (`cahier_charge.md` §17)** end-to-end on Staging with an explicitly labeled illustrative demo project (never presented as real user data). |
| **Infrastructure** | - **Staging Calibration (`I-D4` / `§18.2.4`):** Benchmark worst-case 200-page PDF/PPTX memory, extraction latency, and Grok token/USD spend on Staging; lock Production `MAX_FILE_SIZE_MB`, `MAX_DOCUMENT_PAGES`, `MAX_QUESTIONS_PER_SESSION`, and per-user rate limits (`D-10`).<br>- Verify xAI Grok zero-training/data-retention account settings (`infra-plan.md` §12.2) and publish deletion & privacy policy link on Auth/Settings screens (`cahier_charge.md` §14).<br>- Configure Production Supabase daily backups, run mandatory **Staging backup restore drill** (`infra-plan.md` §15.1), enable production alerts (`infra-plan.md` §13.3), take pre-migration DB snapshot, deploy Production via manual approval gate, and run post-deploy smoke test (`GET /api/config/limits`, auth, upload, health). |
| **Testing** | - Full regression: all unit, contract (all 26 endpoints), integration, cross-user RLS/storage isolation, prompt-injection adversarial tests, provider-down (`503`) / unreadable-file (`422`) UX resilience tests, secret-scan gate (`frontend/dist`), and mobile/desktop RTL accessibility QA. |

- **Expected Output:** Complete production-ready HIWAR MVP supporting the full 10-step journey across all 17 screens, two separate evidence-traceable reports, security hardening, and verified judge demo flow.
- **Completion Criteria:**
  - All `cahier_charge.md` §15.1–§15.5 acceptance criteria verified green on Staging.
  - All items in `infra-plan.md` §14 (Security Hardening and Pre-Release Checklist) checked off.
  - All 26 contract endpoints pass contract and cross-user isolation suites.
  - Staging restore drill documented and Production smoke tests green.

---

## 6. Cross-Phase Definition of Done & Release Acceptance Gates

### 6.1 Mandatory Definition of Done per Phase (`Phase 1`–`Phase 9`)

No phase is complete until **every** item below passes:

1. **Contract & Schema Fidelity:** Endpoints, DTOs, Zod schemas, enums, status codes, and `{ success, data, error, meta }` envelopes match `new files/api-contract.md` verbatim.
2. **Traceability & Epistemic Rules:** Any touched map, test, question, answer, remediation, or report code preserves `Claim → Evidence → Gap → Stress Test → Question → Answer → Remediation → Report` IDs, distinguishes file/inferred/user-added origin, never renders `unsupported` as `"false"`, and never merges Integrity and Readiness scores.
3. **UI Completeness & RTL/A11y:** Every touched screen implements all 6 states (`loading`, `empty`, `error`, `success`, `save`, `recovery`), works in `ar` (RTL) and `fr`/`en` (LTR) across mobile & desktop viewports, and passes keyboard/label/`aria-live` checks.
4. **Verification Gate:** `lint`, `typecheck`, unit tests, contract tests, and phase-specific integration/security tests pass in CI; zero secrets appear in `frontend/dist` or application logs.
5. **Phase Handshake:** Mock → real integration smoke test passes on Dev/Staging and is signed off before starting the next phase.

### 6.2 Final MVP Success Gate (`cahier_charge.md` §15 & §20)

Per `cahier_charge.md` §15: **if the Integrity Map (§15.1) and Stress-Test (§15.2) criteria are not met, the release MUST be labeled only as a prototype discussion simulator — NOT as having achieved HIWAR's intended differentiation.**

MVP release requires every gate in `cahier_charge.md` §15.1–§15.5 and `infra-plan.md` §14 to pass simultaneously on Staging prior to Production promotion.

---

## 7. Risk Management and Rollback Plan

| Risk | Mitigation Across Phases | Rollback / Containment |
|---|---|---|
| **Unverified xAI Grok capabilities or breaking API specs (`OQ-5`)** | Gate Phase 1 (`B1`) on reading current xAI documentation; isolate behind `AIProvider`; configure `GROK_MODEL` / `GROK_BASE_URL` solely in `.env` (`cahier_charge.md` §9.2). | Switch `GROK_MODEL` via hosting env var + restart; degrade cleanly to `503 PROVIDER_*` without UI crash or leaked keys. |
| **Missing `Ressources.md` delaying static copy/demo freeze (`OQ-1`)** | Build structural schemas, enums, DTOs, and i18n keys cleanly in Phases 1–8 without fabricating domain data; ingest real copy cleanly at Phase 9 gate. | Do not ship fabricated sample projects as real reports (`§8.2`, `§17`); clearly label any illustrative demo dataset. |
| **Grok outage, latency spikes, or budget overrun** | Reuse saved `analysis_json`; send map + relevant excerpts instead of full file (`§10.1`); enforce `D-10` rate caps + Stage calibration (`I-D4`) + budget alerts (`infra-plan.md` §13.3). | Tighten `MAX_FILE_SIZE_MB` / `MAX_DOCUMENT_PAGES` / `MAX_QUESTIONS_PER_SESSION` in Production `.env` and restart; in-flight async jobs reset safely on boot (`D-1`). |
| **PDF/PPTX extraction memory OOM or unreadable scans (`OQ-6`)** | Benchmark 200-page files in Phase 2 (`B2`) and Staging calibration (`I-D4`); enforce magic-byte MIME + `MAX_FILE_SIZE_MB`; reject scanned-only docs honestly (`422 EXTRACTION_FAILED`). | Lower `MAX_DOCUMENT_PAGES` / `MAX_FILE_SIZE_MB` in `.env`; keep OCR excluded from MVP scope (`D-8`). |
| **STT/TTS poor Arabic/French/English accuracy or cost (`OQ-7`)** | Keep Phase 8 gated behind `voiceEnabled = false` (`D-7`); mandate user transcript review/correction before answer submission. | Keep `voiceEnabled = false`; app remains 100% functional in text mode across all 17 screens. |
| **Prompt injection in uploaded files** | Wrap file text as untrusted data; validate all AI outputs with Zod + post-checks (`documented` requires `SourceRef`); run adversarial test suite (`§14`, Phase 2/9). | Reject malformed AI output cleanly (`failed` / `503`) before DB write or UI display; patch prompt wrapper and deploy. |
| **Contract or migration regression during deploy** | Contract-first CI checks, pre-migration Staging run, pre-migration Production DB snapshot (`infra-plan.md` §11.2). | Roll back CDN & Node release to prior artifact; restore pre-migration DB snapshot if schema rollback is required. |

---

## 8. Change Control & Post-MVP Boundaries

### 8.1 Specification Change Control

- **API/DTO changes:** Require updating `new files/api-contract.md` first, validating compatibility with `cahier_charge.md` and `architecture.md`, and regenerating shared contract tests before editing backend or frontend handlers.
- **Schema/RLS/Env changes:** Any new table, column, enum value, or environment variable beyond `cahier_charge.md` §11 & §19 requires documented justification linked to `cahier_charge.md` or `Ressources.md`.
- **Single-instance boundary (`I-D1` / `D-1`):** Backend stays a single Node.js instance throughout MVP. Introducing Redis caches, external job queues, or dedicated worker processes triggers only under measured post-MVP load (`infra-plan.md` §5, §15.3).

### 8.2 Explicitly Out of MVP Scope (`cahier_charge.md` §1.5, §2.2, `I-D2`)

Do **not** schedule or implement during Phases 1–9 unless specification v2.0 is explicitly amended:
- Guaranteeing panel success or predicting real panel outcomes.
- Specialized legal, financial, or medical advice.
- Custom AI model training or fine-tuning (or training on user data).
- Video/animated avatars or low-latency live voice communication.
- Public project sharing, global user rankings, or admin/multi-role dashboards.
- External web fact-checking / third-party evidence verification services.
- OCR for scanned documents or diagram/image analysis (unless separately tested and approved per `§2.2`).
- Service-worker offline PWA caching of authenticated data (`I-D2`).

---

**End of Phase 6 deliverable.** This Master Plan unifies all Phase 1–5 specifications into an incremental 9-phase execution roadmap grounded strictly in `cahier_charge.md`, ready to be governed step-by-step by AI execution agents in **Phase 7 (`new files/ai-workflow.md`)**.
