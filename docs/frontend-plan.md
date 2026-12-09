# حِوار | HIWAR — Frontend Team Plan

**Document:** `new files/frontend-plan.md` (Phase 4)
**Companions:** `new files/architecture.md` (Phase 1) · `new files/api-contract.md` (Phase 2) · `new files/backend-plan.md` (Phase 3)
**Version:** MVP — Specification v2.0

**Source-of-truth hierarchy:** `cahier_charge.md` (structure, screens, UX, NFRs, constraints) → content source (`Ressources.md` — see OQ-1) → `new files/architecture.md` → `new files/api-contract.md` → this document.

> This is a **HOW** document for the frontend implementation. It never invents endpoints, DTO fields, business rules, or content values beyond `cahier_charge.md`, `new files/architecture.md`, and `new files/api-contract.md`. Where this plan and the API contract disagree, the contract/architecture governs and this plan is updated.

> **Content & Screen-Count Notes (OQ-1 & OQ-2):**
> - **OQ-1 (`Ressources.md` missing):** The designated source of actual content (`Ressources.md`) does not exist in this repository (the file found outside the workspace belongs to another project and is excluded). Consequently, **no actual content values** (service catalogs, sample claims, test questions, conditions, links, or expert messages) are fabricated here. Each screen below specifies the exact **content structures** it renders from `cahier_charge.md` §3–§8 via `new files/api-contract.md` DTOs; actual copy/illustrative demo datasets enter only when `Ressources.md` is supplied or via real user project ingestion.
> - **OQ-2 (Screen count):** `tasks.md` / `Agents.md` refer to "seven screens", whereas `cahier_charge.md` §7.2 (the authoritative structure reference) explicitly defines **17 screens**. All 17 screens are planned below without omission or addition.

---

## Table of Contents

1. [Purpose](#1-purpose)
2. [Sources of Truth](#2-sources-of-truth)
3. [Ownership](#3-ownership)
4. [Runtime and Local Environment](#4-runtime-and-local-environment)
5. [Frontend Rules and UI Integrity Invariants](#5-frontend-rules-and-ui-integrity-invariants)
6. [Mock Data and Backend Swap Rule](#6-mock-data-and-backend-swap-rule)
7. [Concern Coverage Map (tasks.md checklist)](#7-concern-coverage-map-tasksmd-checklist)
8. [Layouts, Navigation, Routes, and User Journey](#8-layouts-navigation-routes-and-user-journey)
9. [Screen-by-Screen Specification (All 17 Screens)](#9-screen-by-screen-specification-all-17-screens)
10. [State Management, Data Fetching, Polling, and Caching](#10-state-management-data-fetching-polling-and-caching)
11. [Cross-Cutting UI States and Connection-Interruption Recovery](#11-cross-cutting-ui-states-and-connection-interruption-recovery)
12. [Validation, Authorization-Based UI, and Security](#12-validation-authorization-based-ui-and-security)
13. [i18n, RTL/LTR, Responsive Behavior, and Accessibility](#13-i18n-rtlltr-responsive-behavior-and-accessibility)
14. [Phase-by-Phase Frontend Execution (F1–F9)](#14-phase-by-phase-frontend-execution-f1f9)
15. [Frontend Definition of Done](#15-frontend-definition-of-done)
16. [Phase 4 Decisions and Open Questions](#16-phase-4-decisions-and-open-questions)

---

## 1. Purpose

This plan enables the frontend team (human or AI agent) to build the **حِوار | HIWAR** web application in parallel with the backend without re-analysing the product from scratch. It translates `cahier_charge.md` §7–§15 and `new files/api-contract.md` into:

- the exact 17 screens, their goals, routes, and required UI elements,
- how each screen renders the actual HIWAR content structures (documents, map items, stress tests, panel questions, decisions, evaluations/expert rationale, remediation actions, references, and the two separate reports),
- strict UI integrity rules (no fabricated data, no "false" label for missing evidence, no score mixing, no pre-answer rationale leaks, no secret exposure),
- cross-cutting state, validation, RTL/i18n, responsive, voice, and recovery behavior,
- an incremental build sequence (`F1`–`F9`) synchronized with `cahier_charge.md` §16 and `new files/backend-plan.md` (`B1`–`B9`).

---

## 2. Sources of Truth

| Priority | Document | Governs in this plan |
|---|---|---|
| 1 | `cahier_charge.md` | 10-step user journey (§7.1), 17 screens (§7.2), UX & wording rules (§3.2, §7.3, §8, §9.3), session settings (§2.3), voice UX (§13), security boundaries (§14, §15.5), stack (`React + Vite + TypeScript`, Tailwind / component system — §10.1), build phases (§16) |
| 2 | Content source (`Ressources.md`) | Actual content values — **missing (OQ-1)**; no value is invented in this plan |
| 3 | `new files/architecture.md` | Presentation layer & folder layout (§4, §6), single human role (`A-1`), screen inventory mapping (§12), content model (§13.1), NFRs (§18) |
| 4 | `new files/api-contract.md` | All 26 REST endpoints, envelope `{ success, data, error, meta }`, DTOs (Appendix A.1–A.15), enums (Appendix B), error codes (§1.6), polling & state machines (§1.9, §12) |
| 5 | `new files/backend-plan.md` | Phase alignment (`B1`–`B9`), sync/async execution modes (`D-3`), voice feature gating (`D-7`) |
| — | `principales files/frontend-plan.md` | **Methodology only** (organization: purpose → ownership → runtime → rules → mocks/swap → phase work → DoD). Zero ShopManager screens, roles, or components copied. |

---

## 3. Ownership

**Frontend owns (`frontend/src/**`):**

- `pages/**` — the 17 screens grouped cleanly by domain (`landing`, `auth`, `dashboard`, `project`, `map`, `session`, `remediation`, `reports`, `settings`).
- `components/**` — reusable UI primitives and domain widgets (integrity map card/relationship visualizer, status badges, `SourceRef` citation chips, stress-test cards, panel role indicator, async voice recorder/player, report blocks).
- `layouts/**` — public layout + RTL-aware authenticated App Shell.
- `services/**` — central typed REST client (`apiClient`) + Supabase Auth client wrapper + contract-shaped mock adapter.
- `hooks/**` & `state/**` — query/polling hooks, draft/recovery persistence, settings/direction context.
- `i18n/**` — `ar` (RTL), `fr` (LTR), `en` (LTR) translation dictionaries and locale formatting.
- Frontend unit, component, accessibility, and contract-mock tests.

**Frontend must not:**

- Modify `backend/**` or database migrations unless explicitly assigned.
- Call the xAI Grok API directly or store `GROK_API_KEY` or `SUPABASE_SERVICE_ROLE_KEY` anywhere in browser code, `.env` `VITE_*` variables, or build artifacts (`cahier_charge.md` §9.2, §10.1, §15.5).
- Invent endpoints, DTO fields, error codes, or business state transitions outside `new files/api-contract.md`.
- Compute authoritative project integrity scores, readiness scores, or gap status transitions client-side — always display backend-computed values.

---

## 4. Runtime and Local Environment

Run from repository root (`npm run dev`) or frontend-only (`npm run dev:frontend`):

```text
Frontend dev server : http://localhost:5173   (Vite default)
Backend REST API    : http://localhost:5000/api (cahier_charge.md §19 PORT=5000; api-contract.md §1.1)
Auth provider       : Supabase Auth (VITE_SUPABASE_URL + VITE_SUPABASE_ANON_KEY only)
```

**Public frontend environment variables (safe for browser only):**

- `VITE_API_BASE_URL` (e.g., `http://localhost:5000/api`)
- `VITE_SUPABASE_URL`
- `VITE_SUPABASE_ANON_KEY`

No secret keys (`GROK_API_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, or future STT/TTS keys) ever exist in `VITE_*` variables (`cahier_charge.md` §10.1, §15.5).

---

## 5. Frontend Rules and UI Integrity Invariants

### 5.1 Engineering Rules

1. **Centralized API client:** All HTTP calls go through `services/apiClient.ts`, which injects `Authorization: Bearer <supabase_access_token>`, unwraps `{ success, data, error, meta }`, refreshes the Supabase session once on `401` (`TOKEN_EXPIRED`), and normalizes `error.code` / `error.fields` (`api-contract.md` §1.2, §1.4). No scattered `fetch` calls inside components.
2. **Typed against contract DTOs:** Shared TypeScript interfaces match `api-contract.md` Appendix A & B verbatim (UUIDs, ISO 8601 UTC timestamps, exact enum strings).
3. **Every async view handles all states:** Loading, Empty, Error (user-understandable message), Success, Save confirmation, and Connection-interruption recovery (`cahier_charge.md` §7.3, §15.5).
4. **Mobile-first responsive + RTL:** Every screen works across desktop and mobile viewports and supports RTL (`ar`) and LTR (`fr`, `en`) cleanly (`cahier_charge.md` §7.3, §10.1).
5. **Reusable component system:** Built with Tailwind CSS and accessible reusable primitives (`cahier_charge.md` §10.1); UI primitives stay presentation-focused without embedding API calls or business logic.

### 5.2 HIWAR Domain & Integrity Invariants (Mandatory from `cahier_charge.md`)

1. **"Unsupported" is NEVER "False":** Items with `epistemicStatus === "unsupported"` must be labeled **"not supported in the file"** (localized in `ar` / `fr` / `en`), never "false", "wrong", or "invalid" (`cahier_charge.md` §3.2, §7.3).
2. **No categorical color-coded judgments on the Integrity Map:** Use neutral semantic chips, icons, and text labels for epistemic statuses and relationships rather than red/green "true/false" pass/fail traffic-lighting (`cahier_charge.md` §7.3).
3. **Distinguish origin of information:** Visual labels and reports must clearly separate: (a) *stated in the file* (`documented` with `SourceRef`), (b) *automated inference* (`inferred`), and (c) *user-asserted / user-added* (`user_asserted`, `user_correction`, `user_clarification`) (`cahier_charge.md` §3.2, §8.1).
4. **Never combine Project Integrity and Defense Readiness:** Project Integrity Report and Defense Readiness Report live on separate screens and never merge scores (`cahier_charge.md` §1.3, §8.2, §15.4).
5. **Confidence & scores are automated estimates:** Display `confidence`, `overallEstimate`, and `readinessScoreEstimate` explicitly as automated estimates — never as factual certainty or outcome guarantees (`cahier_charge.md` §5.4, §9.3).
6. **Never display incomplete JSON:** If an operation fails or returns incomplete state, show a clear status/error message — never raw or partial JSON (`cahier_charge.md` §9.3).
7. **Never fabricate references or unreadable content:** When `SourceRef` fields (`page`, `slide`, `url`) are `null`, omit or label them as unreferenced; when `unreadablePages > 0`, show `unreadableNote` honestly (`cahier_charge.md` §2.2, §3.3).
8. **Never leak question rationale before answering:** During Screen #11 (Virtual Panel Session), display only `QuestionDTO` (`panelRole`, `questionText`, `testType`, `targetedItem`, `sourceRefs`). `selectionRationale`, `skillOrEvidenceAssessed`, and `strongAnswerIndicators` appear only in Screen #12 (Answer Feedback) (`api-contract.md` Appendix A.9).
9. **No confidence/body-language inference from text; optional voice:** Never imply vocal confidence or body language from text answers; show `delivery: null` gracefully when voice evaluation is unavailable; audio never autoplays unless enabled by the user (`cahier_charge.md` §5.4, §13).
10. **Demo data labeling:** Any illustrative/demo project data shown for presentation must be clearly marked as illustrative and never presented as a real user's report (`cahier_charge.md` §8.2, §17).

---

## 6. Mock Data and Backend Swap Rule

Before backend phases (`B1`–`B9`) complete, frontend development may run against contract-shaped mocks via a service adapter (`services/apiTransport.ts`).

**Mock rules:**

- Every mock response must use the exact envelope `{ success, data, error, meta }` (`api-contract.md` §1.4).
- All mock IDs are valid UUIDs; timestamps are ISO 8601 UTC strings; enums come strictly from `api-contract.md` Appendix B.
- List mocks implement offset pagination (`?page=1&limit=20`, `meta: { page, limit, total }`).
- Async mocks (`analyze`, `integrity-map`, `stress-test`) simulate `202 Accepted` followed by `processingStatus` transitions on `GET /api/projects/:id`.
- Mock files live under `frontend/src/mocks/` (clearly named `*.mock.ts`) and are **explicitly marked as illustrative mocks** (`cahier_charge.md` §8.2, §17).

**Backend swap rule:**

- Screens and hooks import only typed service functions (`projectsService`, `mapService`, `sessionsService`, etc.) — **never** direct mock files.
- Switching from mocks to the real Express backend is a single environment/provider toggle in `services/apiClient.ts` (`VITE_USE_MOCKS` or transport swap), requiring zero screen rewrites.

---

## 7. Concern Coverage Map (tasks.md checklist)

| Concern (`tasks.md`) | Where handled in this plan |
|---|---|
| Screens (all 17 per `cahier_charge.md` §7.2; see OQ-2) | §9 (9.1–9.17) |
| Pages, Layouts, Navigation, Routes | §8 |
| Components, Forms, Tables, Dashboards, Modals | §9 (per screen) + §5.1 |
| State management | §10.1 |
| Loading, Empty, Error, Save, Recovery states | §11 + §9 (per screen) |
| Validation | §12.1 |
| Authentication flow & Authorization-based UI | §12.2–§12.3 |
| API integration, Data fetching, Caching | §5.1, §6, §10.1–§10.2 |
| Responsive behavior & Mobile/desktop | §13.3 |
| Accessibility considerations | §13.4 |
| RTL & Arabic / French / English | §13.1–§13.2 |
| Mapping each screen to `ressources/` / `cahier_charge.md` content | §9 (Content Rendered block per screen + OQ-1 notice) |
| Execution phases & Definition of Done | §14 (`F1`–`F9`), §15 |

---

## 8. Layouts, Navigation, Routes, and User Journey

### 8.1 Layouts

1. **Public Layout (`layouts/PublicLayout.tsx`):**
   - Clean top bar with HIWAR branding, language switcher (`ar | fr | en`, setting `dir="rtl"` for `ar` and `dir="ltr"` for `fr`/`en`), and Sign In / Get Started CTA.
   - Used by Screen #1 (Landing) and Screen #2 (Authentication).
2. **Authenticated App Shell (`layouts/AppShell.tsx`):**
   - Responsive sidebar (desktop) / collapsible drawer + bottom action bar (mobile), respecting `dir="rtl"` mirroring.
   - Primary navigation: Dashboard (`/dashboard`), New Project (`/projects/new`), Progress & History (`/progress`), Settings (`/settings`), Sign Out.
   - Contextual project sub-navigation (when inside `/projects/:id/*`): Overview/Analysis, Integrity Map, Stress Tests & Gaps, Remediation, Panel Sessions, Integrity Report — visibly reflecting project `processingStatus` readiness so users follow the journey order naturally (`cahier_charge.md` §7.1).
   - Persistent network/connection banner when offline or recovering from an interrupted request (§11).

### 8.2 Complete Route Table (17 Screens)

| # | Screen (`cahier_charge.md` §7.2) | Route | Auth | Page module |
|---|---|---|---|---|
| 1 | Landing Page | `/` | Public | `pages/landing/LandingPage` |
| 2 | Authentication | `/auth` | Public (redirects if signed in) | `pages/auth/AuthPage` |
| 3 | Dashboard | `/dashboard` | Protected | `pages/dashboard/DashboardPage` |
| 4 | New Project | `/projects/new` | Protected | `pages/project/NewProjectPage` |
| 5 | Document Upload | `/projects/upload` | Protected | `pages/project/DocumentUploadPage` |
| 6 | Project Analysis / Document Review | `/projects/:id/analysis` | Protected | `pages/project/ProjectAnalysisPage` |
| 7 | Project Integrity Map | `/projects/:id/map` | Protected | `pages/map/IntegrityMapPage` |
| 8 | Claims & Evidence Details | `/projects/:id/map/items/:itemId` *(also reachable as route/drawer from #7)* | Protected | `pages/map/ItemDetailPage` |
| 9 | Stress Test Results | `/projects/:id/stress-tests` | Protected | `pages/map/StressTestResultsPage` |
| 10 | Session Configuration | `/projects/:id/sessions/new` | Protected | `pages/session/SessionConfigPage` |
| 11 | Virtual Panel Session | `/sessions/:id` | Protected | `pages/session/PanelSessionPage` |
| 12 | Answer Feedback | `/sessions/:id/feedback` *(plus inline critique panel in training mode)* | Protected | `pages/session/AnswerFeedbackPage` |
| 13 | Remediation Center | `/projects/:id/remediation` | Protected | `pages/remediation/RemediationCenterPage` |
| 14 | Project Integrity Report | `/projects/:id/integrity-report` | Protected | `pages/reports/IntegrityReportPage` |
| 15 | Defense Readiness Report | `/sessions/:id/readiness-report` | Protected | `pages/reports/ReadinessReportPage` |
| 16 | User Progress / Session History | `/progress` | Protected | `pages/reports/ProgressPage` |
| 17 | Settings | `/settings` | Protected | `pages/settings/SettingsPage` |

### 8.3 User Flow & Navigation Guards (`cahier_charge.md` §7.1)

```
#1 Landing ─► #2 Auth ─► #3 Dashboard
                            │
                            ├──► #4 New Project ──(file path)──► #5 Document Upload
                            │         │ (text path)                     │
                            │         └────────────────┬────────────────┘
                            │                          ▼
                            │           #6 Project Analysis / Document Review
                            │                          │
                            │                          ▼
                            │           #7 Project Integrity Map ◄──► #8 Claims & Evidence Details
                            │                          │
                            │                          ▼
                            │           #9 Stress Test Results
                            │                          │
                            │           ┌──────────────┴──────────────┐
                            │           ▼                             ▼
                            │  #10 Session Config           #13 Remediation Center
                            │           │                             │ (retest via #9)
                            │           ▼                             │
                            │  #11 Virtual Panel Session ◄────────────┘
                            │           │
                            │           ▼ (per answer in training / post-session in sim)
                            │  #12 Answer Feedback
                            │           │ (after /finish)
                            │           ▼
                            │  #15 Defense Readiness Report
                            │
                            ├──► #14 Project Integrity Report
                            ├──► #16 User Progress / Session History
                            └──► #17 Settings
```

**Flow guards:**
- Unauthenticated visitors hitting any protected route redirect to `/auth?redirect=<target>`.
- Screen #7 disables/prompts analysis first if `processingStatus` is before `analyzed`; Screen #9/#10/#13 prompt building the Integrity Map first if `mapRevision === null` (matching backend `409 INVALID_STATE` guards).
- All resource URLs rely on server-side ownership checks (`404 NOT_FOUND` renders a safe "Project/Session not found" screen with back-to-dashboard CTA).

---

## 9. Screen-by-Screen Specification (All 17 Screens)

> For every screen, **"Content Rendered"** maps only the structural content categories from `cahier_charge.md` §3–§8 and `api-contract.md`. Actual static copy/domain examples depend on `Ressources.md` (`OQ-1`).

### 9.1 Screen #1 — Landing Page (`/`)

- **Goal (`cahier_charge.md` §1.1–§1.4, §7.2):** Introduce HIWAR's two connected experiences (project stress testing + adaptive defense training), target audiences, and clear entry into authentication without overstated claims.
- **Components:** Hero section (tagline, core promise), two-experience comparison cards (generic simulator vs HIWAR traceable map, per §1.3), audience/use-case cards (student, hackathon, entrepreneur, employee, researcher — §1.4), explicit MVP scope/transparency note (§1.5, §2.2), primary CTA to `/auth` (or `/dashboard` if signed in).
- **API:** None (static + Supabase Auth session check).
- **Content Rendered (`OQ-1`):** Product identity/positioning from `cahier_charge.md` §1; localized UI strings (`ar`/`fr`/`en`); no fabricated competitor claims or fake user metrics.
- **States:** Instant render; language/RTL switcher works immediately; redirects authenticated users optionally via "Go to Dashboard".

### 9.2 Screen #2 — Authentication (`/auth`)

- **Goal (`cahier_charge.md` §2.1, §7.2, §10.1):** User registration and sign-in via Supabase Auth.
- **Components & Forms:** Tabbed Sign In / Create Account form (`email`, `password`, confirm password on signup, optional profile name), password visibility toggle, inline validation errors, redirect handling.
- **API:** Supabase Auth SDK (`signInWithPassword`, `signUp`) — no custom backend login endpoints (`api-contract.md` §1.2).
- **Content Rendered:** Auth form labels, password rules, privacy notice link (no model training without consent — §14).
- **States:** Loading spinner on submit, clear auth error banner (wrong credentials, unconfirmed email, network retry), disabled double-submit.

### 9.3 Screen #3 — Dashboard (`/dashboard`)

- **Goal (`cahier_charge.md` §2.1, §7.1 step 1, §7.2):** Central hub showing the user's projects, recent sessions, reports access, and skill progress snapshot.
- **Components:**
  - KPI summary strip (project count, finished sessions, latest estimated readiness score — never combined with project integrity).
  - Projects Table / Card Grid (responsive: cards on mobile, table on desktop) with search input (`title`), `processingStatus` filter dropdown, sort selector (`-updatedAt`, `-createdAt`, `title`), pagination controls (`page`, `limit`).
  - Quick status badges (`received` → `map_ready` / `failed`), `issueCount`, `sessionCount`, and direct action links (Continue Analysis, Open Map, Start Defense, View Integrity Report).
  - Recent Sessions & Progress summary card linking to `/progress` and `/projects/new`.
- **API:** `GET /api/projects` (`ProjectSummaryDTO[]`), `GET /api/users/me/progress` (summary snippet).
- **Content Rendered:** User-owned project titles, statuses, counts, and finished session summaries from `api-contract.md` A.3 & A.15.
- **States:** Skeleton loading cards; Empty state ("Create your first project" CTA to `/projects/new`); Error banner with retry; connection-recovery refresh.

### 9.4 Screen #4 — New Project (`/projects/new`)

- **Goal (`cahier_charge.md` §2.1, §7.1 step 2, §7.2):** Choose between entering project text directly or uploading a document (PDF/PPTX/TXT), and capture project metadata.
- **Components & Forms:**
  - Input mode selector: **Write / Paste Text** vs **Upload Document** (routes/transitions to Screen #5 or embeds the upload panel).
  - Form fields (text path): `title` (2..200 chars), `description` (optional, ≤2000), `language` selector (`ar | fr | en`), `projectText` textarea (min 200 chars with live character counter).
  - Submit button creating project and navigating directly to Screen #6 (`/projects/:id/analysis`) to run analysis.
- **API:** `POST /api/projects` (JSON content type A), `GET /api/config/limits` (to display text/file constraints upfront).
- **Validation:** Client-side Zod schema matching `api-contract.md` §2.1 (`title` 2..200, `projectText` ≥200).
- **States:** Submitting spinner, field-level `VALIDATION_ERROR` mapping (`error.fields`), `429 RATE_LIMITED` clear cooldown message, local unsaved-text draft preservation on connection drop.

### 9.5 Screen #5 — Document Upload (`/projects/upload`)

- **Goal (`cahier_charge.md` §2.1, §10.1, §14, §7.2):** Safely upload a PDF, PPTX, or TXT project file with upfront visibility of server-configured limits.
- **Components & Forms:**
  - **Pre-upload Limits Banner (mandatory per `cahier_charge.md` §10.1):** Populated from `GET /api/config/limits` showing `maxFileSizeMB`, `maxDocumentPages`, and allowed file types (`PDF`, `PPTX`, `TXT`), plus explicit note that scanned-image OCR is not supported in MVP (`§2.2`).
  - Drag-and-drop / file picker (`accept=".pdf,.pptx,.txt"`), `title` (defaults to filename stem if omitted), `description`.
  - Upload progress indicator + pre-flight file size check before sending `multipart/form-data`.
- **API:** `GET /api/config/limits`, `POST /api/projects` (multipart content type B).
- **Errors & Validation:** Maps `413 FILE_TOO_LARGE`, `415 UNSUPPORTED_FILE_TYPE` ("Actual file type does not match allowed PDF/PPTX/TXT formats"), `429 RATE_LIMITED`, and network failure retry.
- **States:** Loading limits before enabling dropzone; upload progress bar; success redirect to `/projects/:id/analysis`.

### 9.6 Screen #6 — Project Analysis / Document Review (`/projects/:id/analysis`)

- **Goal (`cahier_charge.md` §2.1, §7.1 step 3, §9.3, §15.1, §7.2):** Run/monitor extraction and initial analysis, review extracted text and page/slide-referenced excerpts, surface unreadable pages honestly, and allow user corrections with retained change source.
- **Components:**
  - Processing status banner & step indicator (`received → extracting → analyzed | failed`) with "Start Analysis" / "Re-analyze (`forceRerun`)" trigger.
  - Extraction metrics bar: `extractedPages`, `readablePages`, `unreadablePages`, and prominent warning callout displaying `unreadableNote` when `unreadablePages > 0` (`§2.2`: never claim unread content was analyzed).
  - **Initial Summary Card** (`analysis.summary`).
  - **Extracted Excerpts List** (`analysis.excerpts[]`) with `SourceRef` page/slide badges (`Page X` / `Slide Y` when non-null; never fabricated).
  - **Review & Correction Modal / Editor:** Displays `project.extractedText` for editing, with required `changeSource = "user_correction"` badge and optional `note` explaining why the correction was made (`PATCH /api/projects/:id`).
  - Primary CTA to proceed to Screen #7 ("Build / Open Integrity Map").
- **API:** `GET /api/projects/:id` (polling during `extracting`), `POST /api/projects/:id/analyze`, `PATCH /api/projects/:id`.
- **States:** Active polling indicator (e.g., every 2–3s while `extracting`), clear `EXTRACTION_FAILED` / `failed` recovery card with `processingError` and retry/re-upload action, `503 PROVIDER_*` degraded banner, save confirmation toast on `PATCH`, local unsaved-correction recovery if connection drops.

### 9.7 Screen #7 — Project Integrity Map (`/projects/:id/map`)

- **Goal (`cahier_charge.md` §3, §7.1 step 4, §7.3, §7.2):** Provide an understandable, visual representation of claims, evidence, assumptions, risks/constraints, dependencies, contradictions, and unknowns — **not** raw JSON or a bare technical table.
- **Components:**
  - Top toolbar: Build / Rebuild Map button (`POST /api/projects/:id/integrity-map`), current `revisionNumber` + `sourceType` indicator, counts summary strip across the 7 `ItemType` categories.
  - **Filter bar (`cahier_charge.md` §7.3):** Multi-select by `ItemType` (7 types), `EpistemicStatus` (6 values), and `minImportance` (`1..5`), plus view toggle (**Visual Relationship Graph / Grouped Cards**).
  - **Visual Map Canvas & Cards:** Cards grouped or linked visually via `relations` edges (`supported_by`, `contradicts`, dependency edges, `targets`). Each card displays:
    - `type` icon & label, item `text`, `importance` (1–5), `confidence` (explicitly labeled *"Estimated confidence"*),
    - `epistemicStatus` neutral chip — **`unsupported` MUST display "Not supported in the file"**, never "False" and never red/green categorical true/false styling (`§7.3`),
    - origin distinction badge (documented in file vs inferred vs user-asserted),
    - `SourceRef` page/slide chips (only when non-null).
  - Clicking any card or relation opens Screen #8 (`/projects/:id/map/items/:itemId` or detail view).
- **API:** `POST /api/projects/:id/integrity-map` (`create` | `rebuild`), `GET /api/projects/:id` (poll `map_building` → `map_ready`), `GET /api/projects/:id/integrity-map`.
- **States:** Async build polling state; empty state prompting "Build Integrity Map"; filter-empty state; `409 INVALID_STATE` guard if analysis is incomplete; `503 PROVIDER_*` retry banner.

### 9.8 Screen #8 — Claims & Evidence Details (`/projects/:id/map/items/:itemId`)

- **Goal (`cahier_charge.md` §3.3, §7.2, §9.3, §15.1):** Deep-dive into a single map item, its linked evidence/dependencies/issues, traceability rationale, and source-backed correction or clarification.
- **Components:**
  - Item header: `type`, `epistemicStatus` (neutral wording), `importance`, `confidence` (labeled automated estimate), `claimType` / `evidenceType` / `sufficiency`.
  - `classificationRationale` callout explaining why the system classified the item this way.
  - `sourceRefs` citation list (`page`, `slide`, `excerpt`, `url` if present in document).
  - **Contradiction Comparison Panel** (when `type === "contradiction"` or `epistemicStatus === "contradicted"`): displays `bothSides` (`sideA` vs `sideB` with respective `SourceRef`s — `cahier_charge.md` §9.3 rule 5).
  - **Linked Items Section:** Navigable links (`relatedItems`) to connected claims, evidence, assumptions, and dependencies (clicking navigates to the linked item).
  - **Edit / Clarify Form (`Modal` or inline drawer):** Submits `PATCH /api/projects/:id/integrity-map` for either `user_correction` (`text`, `epistemicStatus`, `importance`, `note`) or `user_clarification` (`text`, required `sourceRef`).
- **Validation & Integrity Rules enforced in UI (`api-contract.md` §4.3):**
  - Changing `epistemicStatus` requires a `note`.
  - Selecting `epistemicStatus = "documented"` requires a valid `SourceRef` (`page`/`slide`/`excerpt`/`url`) — UI blocks submission and explains why if missing.
  - Selecting `contradicted` requires both conflicting sides referenced.
- **API:** `GET /api/projects/:id/integrity-map`, `PATCH /api/projects/:id/integrity-map`.
- **States:** Loading, item-not-found (`404` fallback), `400 VALIDATION_ERROR` field feedback, save success updating revision badge.

### 9.9 Screen #9 — Stress Test Results (`/projects/:id/stress-tests`)

- **Goal (`cahier_charge.md` §4, §7.1 step 5, §7.2, §15.2):** Run suitable stress tests, inspect why each test was selected, view test hypotheses/inputs/results/confidence limits, and inspect ranked project gaps.
- **Components:**
  - **Run Stress Tests Controls:** Mode selector (`auto` — planner selects ≥3 suitable types and explains why; `specified` — user picks from supported `TestType` checkboxes) + button to trigger `POST /api/projects/:id/stress-test` (and poll `GET /api/projects/:id` while `processingStatus === "testing"`).
  - **Stress Test Cards (`GET /api/projects/:id/stress-tests`):** Each card displays `testType`, `status`, **`selectionRationale`** ("Why this test was chosen"), `targetedItems` (clickable links to Screen #8), `hypothesis`, `sourceInputs` (marking any scenario assumptions explicitly), `result`, `confidence` (estimate + limits), `resultRationale`, `missingInformation[]` (what requires external verification), and `nextStatus`.
  - **Ranked Gaps Table / Cards (`GET /api/projects/:id/issues`):** Ordered by importance/severity (`critical → low`), filterable by `status`, `issueType`, `severity`, with quick links to Screen #13 (Remediation Center) and Screen #10 (Configure Defense Session).
- **API:** `POST /api/projects/:id/stress-test`, `GET /api/projects/:id/stress-tests`, `GET /api/projects/:id/issues`, `GET /api/projects/:id` (polling).
- **States:** Async `testing` progress state; empty state ("Run Stress Tests to examine your Integrity Map"); error handling (`409 INVALID_STATE` if no map, `409 OPERATION_IN_PROGRESS`, `503 PROVIDER_*`).

### 9.10 Screen #10 — Session Configuration (`/projects/:id/sessions/new`)

- **Goal (`cahier_charge.md` §2.3, §7.1 step 6, §7.2):** Configure an adaptive panel defense session before starting.
- **Components & Form:**
  - **Context selector:** Loaded from `SessionContext` registry (`hackathon`, `graduation_project`, `investor`, `manager_official`, `research_study`, `custom` — rendered dynamically from an extensible config map so future contexts require no structural rewrite, `architecture.md` P12).
  - **Difficulty selector:** `beginner`, `intermediate`, `advanced`, `very_difficult`.
  - **Language selector:** `ar`, `fr`, `en` (pre-filled from user settings, noting provider language coverage per `cahier_charge.md` §2.3).
  - **Question count:** Radio/pill group `5`, `10` (**default**), `15` (capped by `maxQuestionsPerSession` from `/api/config/limits`).
  - **Training mode:** `critique_after_each_answer` (immediate feedback after each answer) vs `continuous_simulation_then_review` (uninterrupted simulation, feedback shown after session finishes).
  - **Panel roles display/config:** Shows the 3 panel roles (`technical_expert`, `decision_maker`, `strategic_critic`) with their distinct focus descriptions (§5.2) and subset selection if permitted.
  - Submit CTA ("Create & Start Defense Session"): calls `POST /api/sessions` then navigates to `/sessions/:id`.
- **API:** `POST /api/sessions`, `GET /api/config/limits`, `GET /api/users/me/settings`.
- **States:** Loading limits/settings; `409 INVALID_STATE` prompt if Integrity Map is missing; validation feedback; disabled double-submit.

### 9.11 Screen #11 — Virtual Panel Session (`/sessions/:id`)

- **Goal (`cahier_charge.md` §5, §7.1 step 7, §7.3, §13, §7.2):** Conduct the one-question-at-a-time adaptive defense with the three virtual panel roles, supporting text answers and optional asynchronous voice rounds.
- **Components:**
  - **Session Header & Progress Bar:** `progress.currentIndex / progress.totalCount`, active `trainingMode` badge, `difficulty`, `context`, and "End Session Early" button (`POST /api/sessions/:id/finish` with confirmation modal).
  - **Active Panel Member & Question Card:**
    - Prominent **`panelRole`** badge/avatar (`Technical Expert`, `Decision-Maker`, `Strategic Critic` — visually differentiated by role priorities, not decorative avatars/video since video simulation is out of scope §1.5).
    - **`questionText` ALWAYS visible** (`cahier_charge.md` §13), even when audio playback is used.
    - `testType` badge, `targetedItem.summary` link, `sourceRefs` chips.
    - **Strict anti-leak rule:** Do NOT display `selectionRationale`, `skillOrEvidenceAssessed`, or `strongAnswerIndicators` here (`api-contract.md` A.9).
    - **Optional Audio Playback Bar (`question.audio.available === true` only):** Play / Pause / Replay controls + audio loading state; **never autoplays** unless `settings.audioAutoplay === true` (`cahier_charge.md` §13).
  - **Question History Drawer / Sidebar (`data.history`):** Lists prior questions and submitted answers (and evaluations only if `trainingMode === "critique_after_each_answer"` or session is `finished` — §7.3).
  - **Answer Input Area:**
    - **Text Mode:** Rich multi-line editor (`1..8000` chars) with live counter + Submit Answer button (`POST /api/sessions/:id/answer`).
    - **Async Voice Mode (rendered ONLY when `voiceEnabled === true` from `/api/config/limits`):**
      1. Explicit microphone permission prompt + status.
      2. Recording controls showing live **recording duration**, stop, and **re-record** option (`cahier_charge.md` §13).
      3. Upload & transcription progress (`POST /api/sessions/:id/audio-answer`) with clear failure message if recording/STT fails (`409 VOICE_NOT_ENABLED`, `503 PROVIDER_*`).
      4. **Mandatory Transcript Review & Correction step:** Displays `transcript` in an editable text box so the user can review and fix transcription errors before clicking Submit (`POST /api/sessions/:id/answer` with `audioAnswerId`).
  - **Post-Answer Flow:**
    - In `critique_after_each_answer`: displays inline/Screen #12 Answer Feedback + "Next Question" button (`POST /api/sessions/:id/next`).
    - In `continuous_simulation_then_review`: hides per-answer critique (`evaluation: null`), shows brief "Answer recorded" confirmation, and immediately advances via `POST /api/sessions/:id/next` (showing follow-up/counter-scenario/next-topic or transitioning to `POST /api/sessions/:id/finish` when `decision === "session_complete"`).
- **API:** `GET /api/sessions/:id` (initial load + connection recovery), `POST /api/sessions/:id/start`, `POST /api/sessions/:id/answer`, `POST /api/sessions/:id/audio-answer`, `POST /api/sessions/:id/next`, `POST /api/sessions/:id/finish`.
- **States:** Starting/generating question spinner; submitting/evaluating spinner; `409 SESSION_LIMIT_REACHED` graceful transition to Finish; local `sessionStorage`/`IndexedDB` draft backup of unsent `answerText` / `audioAnswerId` keyed by `(sessionId, questionId)` for recovery after connection interruption (§7.3).

### 9.12 Screen #12 — Answer Feedback (`/sessions/:id/feedback`)

- **Goal (`cahier_charge.md` §5.3–§5.4, §7.1 step 8, §7.2):** Explain how well an answer addressed the targeted gap, citing project content, prior answers, missing evidence, and potential contradictions.
- **Visibility Rule (`cahier_charge.md` §7.1, §7.3):**
  - In `critique_after_each_answer` mode: shown immediately after each answer (inline in session or dedicated feedback view before clicking Next).
  - In `continuous_simulation_then_review` mode: **blocked/deferred during the active session**; accessible once the session is `finished` alongside the Readiness Report.
- **Components:**
  - `quality` badge (`supported`, `partially_supported`, `generic`, `unaddressed`), `overallEstimate` score (explicitly labeled as an automated estimate).
  - 6 evaluation dimension bars (`accuracy`, `evidence_arguments`, `project_understanding`, `clarity`, `objection_handling`, `delivery` — showing *"Not evaluated (text-only)"* when `delivery === null`), alongside configured `weights`.
  - **`rationale`** (expert explanation comparing answer against project content and prior answers).
  - **`selectionRationale`**, **`skillOrEvidenceAssessed`**, and **`strongAnswerIndicators`** (now revealed per `api-contract.md` A.9).
  - **`missingEvidence[]`**, **`potentialContradictions[]`** (with `SourceRef`s), **`unknownsAcknowledged`** indicator, **`references[]`**, and **`issueLinks`** (`addressed` / `partially_addressed` / `unchanged` / `worsened`) + `mapUpdated` notice (explicitly noting that user answers never auto-promote items to `documented`).
- **API:** Returned from `POST /api/sessions/:id/answer` and `GET /api/sessions/:id` (`lastEvaluation` / `history`).
- **States:** Hidden/locked notice if user navigates to `/feedback` mid-simulation; empty/loading states on reload.

### 9.13 Screen #13 — Remediation Center (`/projects/:id/remediation`)

- **Goal (`cahier_charge.md` §6, §7.1 step 9, §7.2, §15.4):** Enable users to record concrete remediation actions linked to gaps, track honest resolution statuses, inspect change history, and trigger retesting with a new scenario.
- **Components:**
  - **Issues List & Status Filter (`GET /api/projects/:id/issues?includeHistory=true`):** Filter by the 5 `RemediationStatus` states (`open`, `in_progress`, `provisionally_resolved`, `needs_external_verification`, `resolved`) and `severity`.
  - **Record Remediation Modal / Form (`POST /api/issues/:id/remediation`):**
    - `userAction` (10..2000 chars: e.g., added evidence, changed figure, corrected claim, clarified assumption, added fallback plan, changed design, documented source).
    - `submittedEvidenceRefs[]` builder (`kind`, `page`/`slide`/`excerpt`/`url`/`note` — `SourceRef` form).
    - Optional `note` (≤1000 chars).
    - Clear helper note: *"Promises alone do not resolve a gap; resolution requires a visible basis or external verification."*
  - **Remediation History Timeline (`issue.remediations[]`):** Displays each `RemediationActionDTO`: `userAction`, `submittedEvidenceRefs`, `reviewStatus` (`pending | accepted | rejected`), `reviewReason`, `reviewedAt`, `affectedItemIds`, and `createdAt`.
  - **Retest Action:** Button on provisionally/remediated gaps to launch `POST /api/projects/:id/stress-test` with `{ issueId, mode: "auto" }` (retesting with a different scenario per §6), linking to Screen #9.
- **API:** `GET /api/projects/:id/issues`, `POST /api/issues/:id/remediation`, `POST /api/projects/:id/stress-test`.
- **States:** `reviewStatus = "pending"` indicator when AI review is retrying in background; `409 INVALID_STATE` handled cleanly if issue is already `resolved`; optimistic-free save (status updates only from backend response).

### 9.14 Screen #14 — Project Integrity Report (`/projects/:id/integrity-report`)

- **Goal (`cahier_charge.md` §8.1, §7.1 step 10, §7.2, §15.4):** Present the standalone assessment of the **project's structural integrity**, completely separate from owner defense readiness.
- **Components:**
  - Header with `generatedAt`, "Refresh Report" button (`GET /api/projects/:id/integrity-report?refresh=true` when map changed), and prominent **`wordingNote`** banner explaining the distinction between *file content*, *automated inferences*, and *user-added clarifications*.
  - **Summary & Counts:** `projectSummary`, `analyzedItemsCount`, `claims.supported` vs `claims.unsupportedByMaterials` (labeled *"Not supported in the submitted materials"*, never "false").
  - **Structured Report Sections:**
    - `importantAssumptions[]` (with `importance` & `SourceRef`s)
    - `risks[]` (with `severity`)
    - `confirmedContradictions[]` and `potentialContradictions[]` (with `SourceRef`s)
    - `unknowns[]`
    - `stressTestResults[]` (with `confidence` estimate & `missingInformation[]`)
    - `priorityGaps[]` & `recommendedActions[]`
    - `addressed[]` (with `basis`) vs `needsFurtherVerification[]` (with `reason`)
  - **Strict Separation Guarantee:** No `readinessScore` or owner performance evaluation appears anywhere on this screen.
- **API:** `GET /api/projects/:id/integrity-report`.
- **States:** Loading/generating spinner; empty prompt if map hasn't been built (`409 INVALID_STATE`); error/retry; print-friendly layout.

### 9.15 Screen #15 — Defense Readiness Report (`/sessions/:id/readiness-report`)

- **Goal (`cahier_charge.md` §8.2, §7.1 step 10, §7.2, §15.4):** Present the standalone assessment of the **project owner's defense performance** in a finished session, completely separate from project integrity.
- **Components:**
  - Header with `generatedAt`, session context/difficulty metadata, and **`dataNote`** banner ("Based on actual session data only; unverified items identified; no hypothetical data").
  - **`readinessScoreEstimate`** gauge/card explicitly labeled *"Estimated Readiness Score"* (not a guarantee of real panel outcome — §1.5, §5.4).
  - **6 Evaluation Dimensions Breakdown** (`dimensions`, displaying `delivery` as *"Not evaluated"* when `null`).
  - **Narrative & Diagnostic Sections:** `answerQuality`, `strengths[]`, `weaknesses[]`, `struggledQuestions[]` (with `questionText` and `reason`), `unknownsHandling` (ability to acknowledge unknowns and identify what needs verification), `progressAfterRetest[]` (`before` vs `after` per `issueId`), and `suggestedTrainingPlan[]` (`focus` + `action`).
  - **Strict Separation Guarantee:** No project-integrity score appears anywhere on this screen.
- **API:** `GET /api/sessions/:id/readiness-report` (canonical; `/report` alias not duplicated in UI).
- **States:** Empty-session notice if user finished with 0 answers (reports insufficient data rather than fabricated scores — `api-contract.md` §7.7); loading; error/retry.

### 9.16 Screen #16 — User Progress / Session History (`/progress`)

- **Goal (`cahier_charge.md` §2.1, §5.4, §8.2, §7.2):** Track the user's defense skill profile across sessions, retest improvements, and full session history.
- **Components:**
  - **Skill Profile Visualization:** 6 dimensions from `skillProfile.dimensions` (`accuracy`, `evidence_arguments`, `project_understanding`, `clarity`, `objection_handling`, `delivery`) + `updatedAt`.
  - **Session Counters:** `total`, `finished`, `inProgress`.
  - **Readiness Trend Chart:** Line/area chart plotting `trend[]` (`date`, `readinessScore` — strictly from actual finished sessions).
  - **Retest Progress Table:** `retestProgress[]` (`issueId`, `attempts`, `improved` indicator, `lastAt`).
  - **Recent Sessions Table (`recentSessions` — `SessionSummaryDTO[]`):** Links directly to Screen #11 (`/sessions/:id` if `in_progress`/`created`) or Screen #15 (`/sessions/:id/readiness-report` if `finished`).
- **API:** `GET /api/users/me/progress?limit=10`.
- **States:** Empty state for new users with 0 sessions; loading skeletons; error retry.

### 9.17 Screen #17 — Settings (`/settings`)

- **Goal (`cahier_charge.md` §7.3, §10.1, §13, §7.2):** Manage user-facing language/RTL and audio autoplay preferences, and view active server limits and voice availability.
- **Components & Forms:**
  - **Language Selector (`ar | fr | en`):** Immediately switches active i18n locale and `document.documentElement.dir` (`rtl` for `ar`, `ltr` for `fr`/`en`) and persists via `PUT /api/users/me/settings`.
  - **Audio Autoplay Toggle (`audioAutoplay`):** Disabled/explains read-only status when `audioEnabled === false` (voice provider not yet verified — `OQ-7`), and defaults to `false` (`cahier_charge.md` §13).
  - **System Limits & Capabilities Panel (read-only from `GET /api/config/limits`):** Displays `maxFileSizeMB`, `maxDocumentPages`, `maxQuestionsPerSession`, `allowedFileTypes`, and `voiceEnabled` status.
- **API:** `GET /api/users/me/settings`, `PUT /api/users/me/settings`, `GET /api/config/limits`.
- **States:** Loading, Save confirmation toast, optimistic-safe revert on `PUT` failure (`400 VALIDATION_ERROR` if client attempts to mutate `audioEnabled`).

---

## 10. State Management, Data Fetching, Polling, and Caching

### 10.1 State Architecture

Keep state cleanly separated into three layers (exact client library chosen at implementation without affecting contracts):

1. **Auth & Preferences State (React Context):** Holds Supabase Auth session, user identity, active `language` (`ar | fr | en`), `dir` (`rtl | ltr`), and `audioAutoplay` synced with `GET /api/users/me/settings`.
2. **Server State & Caching (typed query/cache hooks — e.g. TanStack Query or lightweight fetch-cache hook):**
   - Keys scoped by authenticated `userId` (cleared completely on sign-out so no user data leaks across sessions).
   - `config/limits` cached for the session (`staleTime` high).
   - Project detail, Integrity Map, Issues, Stress Tests, Reports, and Progress invalidated selectively after mutations (`PATCH /projects/:id`, `PATCH /integrity-map`, `POST /remediation`, `POST /finish`).
3. **Ephemeral UI & Recovery Draft State:** Filter selections, modal open/close, active audio recorder state, and **local draft recovery** (`sessionStorage` for unsent `extractedText` edits, `remediation` forms, and active `sessionId/questionId` answer text or `audioAnswerId` transcripts).

### 10.2 Async Operation Polling (`api-contract.md` §1.9)

For `POST /api/projects/:id/analyze`, `POST /api/projects/:id/integrity-map`, and `POST /api/projects/:id/stress-test`:

- On `202 Accepted`, the hook begins polling `GET /api/projects/:id` at a bounded interval (e.g., 2.5s) until `processingStatus` transitions out of the in-flight state (`extracting`, `map_building`, `testing`) into `analyzed`, `map_ready`, or `failed`.
- Polling stops immediately on unmount, sign-out, or terminal status (`failed` displays `processingError`), and resumes automatically if the user reloads the page while `processingStatus` is still in-flight.

---

## 11. Cross-Cutting UI States and Connection-Interruption Recovery

Required across **every screen** (`cahier_charge.md` §7.3, §10.1, §15.5):

| State | Required UI Behavior |
|---|---|
| **Loading** | Layout-matched skeletons or progress indicators; submit buttons disabled during requests to prevent duplicate calls (`409 OPERATION_IN_PROGRESS`). |
| **Empty** | Clear explanation + primary next-step CTA following the 10-step journey (no blank screens). |
| **Error** | User-friendly message mapped from `error.code`: e.g., `EXTRACTION_FAILED` explains unreadable file without guessing; `PROVIDER_UNAVAILABLE` / `PROVIDER_QUOTA_EXCEEDED` (`503`) shows clear degraded-service notice and retry option; `VOICE_NOT_ENABLED` (`409`) disables voice UI cleanly; `VALIDATION_ERROR` highlights exact `error.fields`. |
| **Save** | Explicit "Saved" / "Revision #N recorded" feedback on corrections, remediation submissions, and settings updates. |
| **Recovery after connection interruption** | 1. Detect `navigator.onLine` / network timeouts and show a non-destructive "Connection interrupted" banner.<br>2. Preserve unsent form inputs (`extractedTextCorrection`, `answerText`, `audioAnswerId` transcript, `userAction`) in `sessionStorage` keyed by user + resource ID, clearing only after `2xx` confirmation.<br>3. On reconnect/reload, re-fetch `GET /api/projects/:id` (to resume in-flight polling) or `GET /api/sessions/:id` (to restore `currentQuestion`, `progress`, `lastEvaluation`, and `history`). |

---

## 12. Validation, Authorization-Based UI, and Security

### 12.1 Client-Side Validation (Zod)

Mirror `api-contract.md` schemas in `frontend/src/schemas/` for immediate feedback (while treating backend Zod validation as authoritative):

- **Project creation:** `title` (2..200), `description` (≤2000), `projectText` (≥200 chars), pre-upload check of file extension/MIME + size ≤ `maxFileSizeMB`.
- **Map correction (`PATCH`):** require `note` when changing `epistemicStatus`; require non-empty `SourceRef` when setting `epistemicStatus = "documented"`; require both sides for `contradicted`.
- **Session config:** `questionCount ∈ {5, 10, 15}` (default `10`), `context` in registry, `difficulty`, `language`, `trainingMode`, `panelRoles` non-empty.
- **Answer:** `answerText` (1..8000 chars).
- **Remediation:** `userAction` (10..2000 chars), optional `note` (≤1000).

### 12.2 Authentication Flow

- Managed via Supabase Auth (`signUp`, `signInWithPassword`, `signOut`, `onAuthStateChange`).
- Every API request attaches the current `access_token`; on `401 TOKEN_EXPIRED`, `apiClient` refreshes the Supabase session and retries the request once before redirecting to `/auth` if refresh fails (`api-contract.md` §1.2).

### 12.3 Authorization-Based UI (`architecture.md` §5.2, A-1)

- **Single human role (`authenticated owner`):** No admin routes, no role-switcher UI, no cross-user sharing/ranking views (`cahier_charge.md` §1.5).
- **Route protection:** Public routes (`/`, `/auth`) vs Protected routes (Screens #3–#17).
- **No client-side `user_id` trust:** Never send `userId` in request payloads as an authority claim; the backend derives ownership from the bearer token.
- **No secrets in browser:** Bundle and network verification must confirm zero occurrences of `GROK_API_KEY` or `SUPABASE_SERVICE_ROLE_KEY` (`cahier_charge.md` §15.5).

---

## 13. i18n, RTL/LTR, Responsive Behavior, and Accessibility

### 13.1 Languages (`ar`, `fr`, `en`)

- All UI labels, status chips, error messages, and report headings are externalized in `i18n/ar.json`, `i18n/fr.json`, and `i18n/en.json`.
- **Actual project/AI language coverage** depends on verified provider behavior (`cahier_charge.md` §2.3, §18.1); UI indicates language selection cleanly without overpromising unsupported voice languages (`OQ-7`).
- In Arabic (`ar`), `unsupported` MUST translate accurately to *"غير مدعوم في الملف"* (equivalent to *"not supported in the file"* / *"non étayé dans le fichier"*), never *"خاطئ"* / *"false"*.

### 13.2 RTL Support (`cahier_charge.md` §7.3)

- `document.documentElement.dir` and `lang` update dynamically (`rtl` + `ar` vs `ltr` + `fr`/`en`).
- Use CSS logical properties (`ms-*`, `me-*`, `ps-*`, `pe-*`, `text-start`, `text-end` in Tailwind) so cards, drawers, tables, timelines, and map connectors mirror cleanly without layout breakage.

### 13.3 Responsive Behavior (Mobile & Desktop)

- **Mobile (`< 768px`):** Single-column stacked cards; Integrity Map defaults to grouped/filterable cards with expandable relation chips rather than cramped multi-column graphs; Panel Session keeps question card, answer box, and voice controls ergonomic with collapsible history drawer; tables convert to summary cards.
- **Desktop (`>= 1024px`):** App shell sidebar + spacious workspace; Integrity Map supports visual relationship graph alongside card list; Analysis Review supports split-pane (extracted text vs excerpts/corrections); Panel Session supports side-by-side active question + question history.

### 13.4 Accessibility

- Semantic HTML landmarks (`<header>`, `<nav>`, `<main>`, `<aside>`), single `<h1>` per page, proper `<label>` associations, and `aria-live="polite"` regions for async status updates, active panel questions, and form feedback.
- Full keyboard navigation (`Tab`, `Enter`, `Escape` on modals/drawers) with visible focus rings.
- Statuses, severity levels, and epistemic states always pair icons/text labels with styling — never color alone (`cahier_charge.md` §7.3 + WCAG).

---

## 14. Phase-by-Phase Frontend Execution (F1–F9)

Aligned with `cahier_charge.md` §16 and `new files/backend-plan.md` (`B1`–`B9`):

| Frontend Phase | `cahier_charge.md` §16 | Screens & Modules Delivered | Backend Dependency |
|---|---|---|---|
| **F1 — Foundation** | Phase 1 | PublicLayout, AppShell (RTL-aware), `apiClient` + mock swap layer, i18n (`ar`/`fr`/`en`), **#1 Landing**, **#2 Auth**, **#3 Dashboard**, **#4 New Project**, **#5 Document Upload** (with pre-upload limits), **#17 Settings** (initial limits + language) | `B1` (`GET/POST /projects`, `GET /config/limits`, `GET/PUT /users/me/settings`) |
| **F2 — Document Intelligence** | Phase 2 | **#6 Project Analysis / Document Review** (trigger/poll `analyze`, summary, excerpts + `SourceRef`, unreadable pages note, `extractedText` correction modal with `user_correction`) | `B2` (`POST /analyze`, `PATCH /projects/:id`, `GET /projects/:id` details) |
| **F3 — Project Integrity Map** | Phase 3 | **#7 Project Integrity Map** (visual cards + relationship links, filters, neutral `"not supported in the file"` wording, revision badge) & **#8 Claims & Evidence Details** (contradiction `bothSides`, `SourceRef`-enforced `PATCH`) | `B3` (`POST/GET/PATCH /integrity-map`) |
| **F4 — Stress-Test Engine** | Phase 4 | **#9 Stress Test Results** (`auto`/`specified` trigger + polling, `StressTestDTO` cards with `selectionRationale` & `missingInformation`, ranked `IssueDTO` list/filters) | `B4` (`POST /stress-test`, `GET /stress-tests`, `GET /issues`) |
| **F5 — Adaptive Defense Engine** | Phase 5 | **#10 Session Configuration** (extensible contexts, difficulty, language, 5/10/15 default 10, training mode, 3 panel roles) & **#11 Virtual Panel Session** shell (start, role badges, question always visible, history drawer, connection recovery) | `B5` (`POST /sessions`, `GET /sessions/:id`, `POST /start`) |
| **F6 — Answer Evaluation** | Phase 6 | Text answer submission in **#11** + **#12 Answer Feedback** (6 dimensions + weights, `skillOrEvidenceAssessed`, `strongAnswerIndicators`, `missingEvidence`, `potentialContradictions`, training vs continuous simulation gating, `/next` decisions, `/finish`) | `B6` (`POST /answer`, `POST /next`, `POST /finish`) |
| **F7 — Remediation** | Phase 7 | **#13 Remediation Center** (5-state issue view, record action + `submittedEvidenceRefs`, `remediations` history timeline, retest trigger) | `B7` (`POST /issues/:id/remediation`, `GET /issues?includeHistory=true`) |
| **F8 — Voice (conditional)** | Phase 8 | Async voice UI inside **#11** (gated by `voiceEnabled`): TTS play/pause/replay (no default autoplay), mic permission, recording timer, re-record, upload + transcript review/correction before `/answer`; **#17** `audioAutoplay` active | `B8` (`POST /audio-answer`, `voiceEnabled` flag — gated on `OQ-7`) |
| **F9 — Reports, Polish & Release** | Phase 9 | **#14 Project Integrity Report**, **#15 Defense Readiness Report** (strict score separation), **#16 User Progress / Session History**, full accessibility/RTL/responsive/recovery QA, bundle audit (zero secrets), production build | `B9` (`GET /integrity-report`, `GET /readiness-report`, `GET /users/me/progress`) |

---

## 15. Frontend Definition of Done

A frontend screen or phase is complete only when:

1. It uses documented `new files/api-contract.md` endpoints/DTOs only (or contract-faithful mocks clearly marked as illustrative).
2. All required states — **loading, empty, error, success, save, and connection-interruption recovery** — are implemented and tested.
3. All HIWAR integrity UI rules hold (`"not supported in the file"` instead of `"false"`, no categorical color judgments on the map, scores strictly separated between Integrity and Readiness, confidence marked as estimate, no pre-answer rationale leaks, no incomplete JSON shown).
4. RTL (`ar`) and LTR (`fr`, `en`) layouts and mobile/desktop breakpoints are verified.
5. Keyboard navigation, labels, focus management, and `aria-live` announcements pass accessibility checks.
6. Zero backend imports, zero direct Grok calls, and zero secret keys (`GROK_API_KEY`, `SUPABASE_SERVICE_ROLE_KEY`) appear in source or built bundles.
7. `lint`, `typecheck`, unit/component tests, and production build pass.

---

## 16. Phase 4 Decisions and Open Questions

| ID | Item | Status in Frontend Plan |
|---|---|---|
| **OQ-1** | `Ressources.md` (actual content source) is missing from workspace | **Blocking actual static copy/demo dataset freeze** — screens are fully specified around `cahier_charge.md` content structures and API DTOs; no content values invented. |
| **OQ-2** | "Seven screens" (`tasks.md`/`Agents.md`) vs 17 screens (`cahier_charge.md` §7.2) | **Resolved per hierarchy** — all 17 screens from `cahier_charge.md` §7.2 are planned in §9. |
| **OQ-7** | STT/TTS provider selection & ar/fr/en verification | **Gated in `F8`** — voice controls stay hidden/disabled while `voiceEnabled === false`. |
| **OQ-8** | PWA appropriateness, final domain/URLs, final numeric limits | **Deferred to Phase 5 (`infra-plan.md`)** — UI consumes `VITE_API_BASE_URL` and `/api/config/limits` dynamically. |
| **F-D1** *(choice)* | Client state/fetching kept layered (Auth/Prefs Context + typed query/polling hook + `sessionStorage` draft recovery); frontend testing covers unit, component, contract-mock, and accessibility suites; exact query/test library picks (e.g., TanStack Query / Vitest + Testing Library) are pinned at `F1` setup without changing any API contract. | Documented assumption (`architecture.md` §6: *"frontend state-management library and test tooling are decided in Phase 4"*). |

---

**End of Phase 4 deliverable.** All 17 screens from `cahier_charge.md` §7.2, the 10-step user journey, all 26 endpoints from `new files/api-contract.md`, RTL/i18n/accessibility/recovery requirements, and strict HIWAR integrity rules are covered with zero invented content (`OQ-1`) and zero leakage from the prior project.
