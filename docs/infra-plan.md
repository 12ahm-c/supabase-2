# حِوار | HIWAR — Infrastructure Plan

**Document:** `new files/infra-plan.md` (Phase 5)
**Companions:** `new files/architecture.md` (Phase 1) · `new files/api-contract.md` (Phase 2) · `new files/backend-plan.md` (Phase 3) · `new files/frontend-plan.md` (Phase 4)
**Version:** MVP — Specification v2.0

**Source-of-truth hierarchy:** `cahier_charge.md` (constraints, technology stack, security/privacy, NFRs, env vars, open verifications §18.2) → content source (`Ressources.md` — see OQ-1) → `new files/architecture.md` → `new files/backend-plan.md` → this document.

> **Scope discipline (`tasks.md` rule):** No infrastructure service is added merely because it existed in `principales files/infra-plan.md`. Specifically, **MongoDB, Redis, Socket.IO, Firebase FCM, Docker/containers (for local MVP dev), and separate worker/cron processes are NOT part of HIWAR's MVP architecture** (`architecture.md` §16, §20; `backend-plan.md` §14, §15, §18).

---

## Table of Contents

1. [Purpose](#1-purpose)
2. [Sources of Truth](#2-sources-of-truth)
3. [Concern Coverage Map (tasks.md checklist)](#3-concern-coverage-map-tasksmd-checklist)
4. [Applications and Runtime Responsibilities](#4-applications-and-runtime-responsibilities)
5. [Services Intentionally Excluded from MVP (Cache, Queues, Workers)](#5-services-intentionally-excluded-from-mvp-cache-queues-workers)
6. [Database and Storage Governance (Supabase)](#6-database-and-storage-governance-supabase)
7. [External Services and System Boundaries](#7-external-services-and-system-boundaries)
8. [Networking, Ports, Domains, and CORS](#8-networking-ports-domains-and-cors)
9. [Environment Variables and Secrets Management](#9-environment-variables-and-secrets-management)
10. [Environments (Development, Staging, Production)](#10-environments-development-staging-production)
11. [Deployment Strategy and CI/CD Governance](#11-deployment-strategy-and-cicd-governance)
12. [Data Retention, Deletion Policy, and Privacy (OQ-8)](#12-data-retention-deletion-policy-and-privacy-oq-8)
13. [Monitoring, Logging, and Cost/Quota Control](#13-monitoring-logging-and-costquota-control)
14. [Security Hardening and Pre-Release Checklist](#14-security-hardening-and-pre-release-checklist)
15. [Scaling, Availability, Backups, and Recovery](#15-scaling-availability-backups-and-recovery)
16. [Phase 5 Decisions and Open Questions (OQ-8 Resolution)](#16-phase-5-decisions-and-open-questions-oq-8-resolution)

---

## 1. Purpose

This document defines the infrastructure, hosting, runtime topology, networking, environment configuration, security, monitoring, backup, retention, and recovery plan for **حِوار | HIWAR**. It resolves the Phase 5 operational items deferred in `architecture.md` (`OQ-8`), `backend-plan.md` (`D-1`, `OQ-8`), and `cahier_charge.md` §18.2.4–§18.2.6 while preserving every architectural and security boundary.

---

## 2. Sources of Truth

| Priority | Document | Governs in this plan |
|---|---|---|
| 1 | `cahier_charge.md` | Approved stack (§10.1), files/limits/reliability (§10.1, §19), database & RLS (§11), security & privacy (§14), acceptance gates (§15.5), open technical verifications (§18.2), `.env` (§19) |
| 2 | Content source (`Ressources.md`) | Actual content volume/nature — **missing (OQ-1)**; infra sizing relies on `cahier_charge.md` §10.1/§19 limits (`MAX_FILE_SIZE_MB`, `MAX_DOCUMENT_PAGES`, `MAX_QUESTIONS_PER_SESSION`) until calibrated in staging |
| 3 | `new files/architecture.md` | High-level topology (§20), external boundaries (§17), security (§15), reliability/cost (§16), `OQ-8` |
| 4 | `new files/backend-plan.md` | Single-process Express monolith + in-process job runner (`D-1`), dual Supabase clients (`D-12`), logging/metrics (§19), startup recovery (§14.1) |
| 5 | `new files/api-contract.md` | Base URLs (§1.1), file upload constraints (§1.10), `GET /api/config/limits` (§11.1), error codes (§1.6) |
| 6 | `new files/frontend-plan.md` | Static React + Vite build, `VITE_*` public env vars (§4), PWA deferral note |
| — | `principales files/infra-plan.md` | **Methodology only** (section structure: runtime responsibilities → topology → DB/storage → environments → CI/CD → monitoring → secrets → networking → scaling → checklist). Zero ShopManager services copied. |

---

## 3. Concern Coverage Map (tasks.md checklist)

| Concern (`tasks.md`) | Where handled in this plan |
|---|---|
| Applications & Backend services | §4 |
| Frontend deployment (incl. PWA decision) | §4, §11, §16 (`I-D2`) |
| Database & Storage | §6 |
| Cache, Queues, Background workers | §5 (explicitly excluded from MVP; scaling triggers documented) |
| External services | §7 |
| Networking, Ports, Domains | §8 |
| Environment variables | §9 |
| Development, Staging, Production environments | §10 |
| Deployment strategy | §11 |
| Retention & Deletion policies (`OQ-8`) | §12 |
| Monitoring & Logging | §13 |
| Security | §14 |
| Backups, Scaling, Availability, Recovery | §15 |

---

## 4. Applications and Runtime Responsibilities

HIWAR consists of **two application runtimes** plus managed Supabase and external AI APIs (`architecture.md` §20):

| Component | Technology | Responsibility | Local Dev Command | Port / Access |
|---|---|---|---|---|
| **Frontend (`frontend`)** | React + Vite + TypeScript (static SPA) | Renders the 17 screens, handles RTL (`ar`)/LTR (`fr`/`en`), talks to Supabase Auth (anon key) and Backend REST API | `npm run dev:frontend` | `http://localhost:5173` (dev); static CDN in staging/prod |
| **Backend (`backend`)** | Node.js + Express (modular monolith) | REST API (`/api/*`), Zod validation, MIME/size verification, PDF/PPTX/TXT extraction, in-process async job runner (`D-1`), xAI Grok `AIProvider`, metrics/logging | `npm run dev:backend` | `http://localhost:5000` (`PORT=5000`, `cahier_charge.md` §19) |
| **Supabase Platform** | Managed PostgreSQL + Auth + Storage | Primary relational DB with RLS, user authentication, private file storage with signed URLs | Remote Supabase dev project (or local Supabase CLI if used by developer) | HTTPS |
| **xAI Grok API** | External LLM API | Server-side AI calls via `AIProvider` (`analyzeDocument`, `buildIntegrityMap`, `planStressTests`, `generateQuestion`, `evaluateAnswer`, `decideFollowUp`, `reviewRemediation`, `generateReports`) | External HTTPS endpoint (`GROK_BASE_URL`) | Backend-only HTTPS |
| **STT/TTS Provider** | External (Conditional — `OQ-7`) | Asynchronous speech-to-text / text-to-speech when verified for `ar`/`fr`/`en` | Disabled (`voiceEnabled = false`) until Phase 8 verification | Backend-only HTTPS |

**Root local startup:**

```bash
npm run dev   # starts frontend (:5173) + backend (:5000) concurrently
```

**Runtime rules:**
- **Stateless application tier:** No uploaded files, sessions, or durable state are stored on the backend container/server filesystem (`backend-plan.md` §3, §17). Uploaded documents go directly to Supabase Storage; extracted text and map/session state go to Supabase PostgreSQL.
- **Direct Node/npm execution locally:** Local development runs Vite and Node.js/Express directly (`npm run dev` — `architecture.md` §20, `backend-plan.md` §4) with managed/remote Supabase dev credentials; container orchestration is not needed for MVP local setup.
- **PWA decision (`OQ-8` / `cahier_charge.md` §10.1 "PWA if appropriate"):** Deferred/excluded for the initial MVP release (`I-D2`). A responsive web SPA covers desktop and mobile without risking stale service-worker caching of authenticated project/session data or short-lived signed URLs; PWA manifest/offline shell may be evaluated post-MVP only with strict API `NetworkOnly` rules.

---

## 5. Services Intentionally Excluded from MVP (Cache, Queues, Workers)

Per `tasks.md` Phase 5 rule (*"if the new project does not need a given service, do not add it just because it existed in the previous project"*), `architecture.md` §16/§20, and `backend-plan.md` §14/§15/§18:

| Service Category | MVP Status | Rationale & Mechanism Used Instead | Future Trigger to Introduce |
|---|---|---|---|
| **Cache (e.g., Redis)** | **Not used in MVP** | `cahier_charge.md` §10.1 specifies reusing saved database analysis (`projects.analysis_json`) and persisted reports (`project_integrity_reports`, `session_reports`), and sending only the map + relevant excerpts to Grok. Per-user rate counters use in-process memory (`D-10`). | Multi-instance backend horizontal scaling (`>1` Node instance) or measured DB read bottleneck on `/api/projects` / `/integrity-map`. |
| **Message Queue (e.g., BullMQ / SQS)** | **Not used in MVP** | Long-running project operations (`analyze`, `integrity-map`, `stress-test`) run via the backend's **in-process FIFO job runner** (`backend-plan.md` `D-1`) with DB-persisted `processing_status` and atomic conditional claim dedupe. | Concurrent AI job volume exceeding single-process capacity, or moving to >1 backend instance (where an in-process queue cannot coordinate locks). |
| **Separate Background Worker Process** | **Not used in MVP** | `architecture.md` §20 mandates a single backend service (modular monolith) for MVP; `backend-plan.md` §14.1 runs jobs in-process with startup recovery resetting stale in-flight rows to `failed`. | Moving to multi-instance backend autoscaling or isolating heavy PDF/PPTX parsing from API request latency. |
| **Realtime / WebSockets / Cron** | **Not used in MVP** | UI uses bounded polling on `GET /api/projects/:id` (`api-contract.md` §1.9); no notifications or scheduled background sweeps exist in MVP (`backend-plan.md` §15). | Only if specification adds real-time push or scheduled tasks. |

---

## 6. Database and Storage Governance (Supabase)

Each environment (`dev`, `staging`, `production`) uses a **separate, isolated Supabase project** so test/demo data never mixes with real user data (`cahier_charge.md` §8.2, §14).

### 6.1 PostgreSQL (`Supabase PostgreSQL`)

- **Tables:** Strictly the 7 retained tables (`profiles`, `sessions`, `session_questions`, `answers`, `evaluations`, `user_skill_profiles`, `session_reports`), 11 new/recommended tables (`projects`, `project_claims`, `project_evidence`, `claim_evidence_links`, `project_assumptions`, `project_dependencies`, `project_issues`, `stress_tests`, `remediation_actions`, `answer_issue_links`, `project_map_revisions`), and `project_integrity_reports` (`architecture.md` `A-2`).
- **Row Level Security (RLS):** Enabled on **every** table (`cahier_charge.md` §10.1, §11, §14). Ownership policies bind every row to `auth.uid()` directly (`projects.user_id`, `profiles.id`) or via foreign-key join to the owning project/session.
- **Schema & Migrations:** Ordered SQL migrations live in `backend/src/db/migrations/` and run against staging before production (`backend-plan.md` §11.3). Indexes, unique constraints, and cascade deletion policies must be reviewed before production (`cahier_charge.md` §11.1, §18.2.6).
- **Dual client isolation (`D-12`):** User-facing queries execute via the per-request user client (anon key + user JWT, enforcing RLS); `SUPABASE_SERVICE_ROLE_KEY` is used **only** inside `adminClient` on the backend for background job persistence, storage admin operations, and profile bootstrap.

### 6.2 File Storage (`Supabase Storage`)

- **Private bucket (`project-documents`):** Non-public bucket; public file sharing is explicitly out of scope (`cahier_charge.md` §1.5).
- **Object naming:** Random path `{user_id}/{uuid}` (`backend-plan.md` `D-9`); original filename is stored only as metadata in `projects.original_file_name` and never trusted for filesystem paths or MIME detection.
- **Access policies:** Storage RLS restricts object ownership to `{user_id}` prefix; backend generates **short-lived signed URLs** (e.g., 60–300 seconds TTL) only after server-side ownership verification (`cahier_charge.md` §14).
- **Allowed types & limits:** Enforced via magic-byte MIME sniffing (`application/pdf`, `application/vnd.openxmlformats-officedocument.presentationml.presentation`, `text/plain`) and `MAX_FILE_SIZE_MB` before writing to Storage (`api-contract.md` §1.10).
- **Future voice bucket/prefix (Phase 8, conditional on `OQ-7`):** If STT/TTS audio storage is enabled later, audio clips use the same private `{user_id}/{uuid}` naming, short-lived signed URLs, and deletion cascade rules.

---

## 7. External Services and System Boundaries

| Service | Necessity | Integration Point | Operational & Quota Rules |
|---|---|---|---|
| **xAI Grok API** | **Required (MVP)** | Backend-only `GrokProvider` implementing `AIProvider` (`cahier_charge.md` §9.2) | Key in backend env only; model & base URL read from `GROK_MODEL` and `GROK_BASE_URL` (verified against current xAI docs at implementation — `OQ-5`). Per-call timeouts, bounded retries, token/cost/latency metrics, and clear `503 PROVIDER_UNAVAILABLE` / `503 PROVIDER_QUOTA_EXCEEDED` handling (`§10.1`). |
| **Supabase Auth / DB / Storage** | **Required (MVP)** | Frontend (Auth via `VITE_SUPABASE_ANON_KEY`) + Backend (DB/Storage/token verification) | Separate project per environment; RLS everywhere; `SUPABASE_SERVICE_ROLE_KEY` backend-only. |
| **STT / TTS Provider** | **Conditional (Phase 8)** | Backend-only adapter (`OQ-7`) | **Disabled by default (`voiceEnabled = false`).** Must not be provisioned or enabled in production until tested for Arabic, French, and English quality, cost, and privacy (`cahier_charge.md` §18.2.3). |
| **External Evidence Verification** | **Not in MVP** | None | Excluded by `cahier_charge.md` §2.2 & §1.5; no outbound scraping or third-party fact-checking services exist. |

---

## 8. Networking, Ports, Domains, and CORS

### 8.1 Topology & Ports

```text
Local Development:
  Browser ──► Frontend (Vite dev)   http://localhost:5173
  Browser ──► Backend REST API      http://localhost:5000/api
  Browser ──► Supabase Auth         https://<dev-project>.supabase.co
  Backend ──► Supabase DB/Storage   https://<dev-project>.supabase.co
  Backend ──► xAI Grok API          https://<GROK_BASE_URL>

Staging / Production:
  Browser ──HTTPS──► Frontend CDN        https://[staging.]hiwar.<domain>
  Browser ──HTTPS──► Backend REST API    https://api.[staging.]hiwar.<domain>/api
  Backend ──HTTPS──► Supabase Project    https://<env-project>.supabase.co
  Backend ──HTTPS──► xAI Grok API        https://<GROK_BASE_URL>
```

### 8.2 Networking Rules

- **HTTPS enforced everywhere in Staging and Production** (`cahier_charge.md` §14): TLS terminated at platform edge/CDN and API host; HTTP traffic redirects to HTTPS (`301`) with HSTS enabled.
- **Strict CORS policy on Express backend:** `Access-Control-Allow-Origin` allows **only** the exact configured frontend origin for that environment (`http://localhost:5173` in dev; `https://staging.hiwar.<domain>` in staging; `https://hiwar.<domain>` in prod) — never `*` in staging/production.
- **Request size limits:** Express JSON body parser and multipart upload middleware enforce strict byte ceilings aligned with `MAX_FILE_SIZE_MB` and answer/text bounds (`cahier_charge.md` §14).
- **No hardcoded hosts/IPs:** Backend `GROK_BASE_URL`, `SUPABASE_URL`, and frontend `VITE_API_BASE_URL` are always injected via environment configuration.

---

## 9. Environment Variables and Secrets Management

### 9.1 Backend `.env` (Server-Only — `cahier_charge.md` §19)

Exact set of backend environment variables (no unapproved variables added — `backend-plan.md` §4):

| Variable | Sensitivity | Initial Dev Example | Purpose |
|---|---|---|---|
| `PORT` | Public config | `5000` | Express HTTP listening port |
| `NODE_ENV` | Public config | `development` | `development \| staging \| production` |
| `GROK_API_KEY` | **SECRET (server-only)** | — | xAI Grok API authentication; never in frontend/logs/Git |
| `GROK_MODEL` | Config | *(verified at B1 — `OQ-5`)* | Grok model identifier; never hardcoded |
| `GROK_BASE_URL` | Config | *(verified at B1 — `OQ-5`)* | xAI API base URL |
| `SUPABASE_URL` | Config | `https://<env>.supabase.co` | Target Supabase project |
| `SUPABASE_ANON_KEY` | Public-tier key | — | Used by backend `userClient` with caller JWT (`D-12`) |
| `SUPABASE_SERVICE_ROLE_KEY` | **SECRET (server-only)** | — | Used only by backend `adminClient` (`D-12`); never in frontend/logs/Git |
| `MAX_FILE_SIZE_MB` | Limit (`OQ-8`) | `20` | Upload file size ceiling (exposed via `/api/config/limits`) |
| `MAX_DOCUMENT_PAGES` | Limit (`OQ-8`) | `200` | PDF/PPTX page/slide ceiling during analysis |
| `MAX_QUESTIONS_PER_SESSION` | Limit (`OQ-8`) | `15` | Session question count hard ceiling |

*(When Phase 8 STT/TTS is enabled after `OQ-7` verification, provider credentials follow the same server-only rule and are added via spec/infra change at Phase 8.)*

### 9.2 Frontend `VITE_*` (Browser-Safe Only)

| Variable | Sensitivity | Local Example |
|---|---|---|
| `VITE_API_BASE_URL` | Public | `http://localhost:5000/api` |
| `VITE_SUPABASE_URL` | Public | `https://<env>.supabase.co` |
| `VITE_SUPABASE_ANON_KEY` | Public (protected by RLS) | `<anon-key>` |

### 9.3 Secrets Governance (`cahier_charge.md` §14, §15.5)

- `.env` and `.env.local` are git-ignored; commit only `.env.example` with empty/placeholder values.
- Staging and Production secrets live exclusively in the hosting provider's encrypted secret store (e.g., platform env manager), never in source code, Dockerfiles, or CI logs.
- **Zero-secret leak verification:** Automated build check scans `frontend/dist/**` for `GROK_API_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, or `service_role` patterns before any release (`cahier_charge.md` §15.5).
- **Rotation:** Rotate `GROK_API_KEY` and `SUPABASE_SERVICE_ROLE_KEY` immediately upon suspected exposure or team member departure.

---

## 10. Environments (Development, Staging, Production)

| Dimension | Development (Local) | Staging | Production |
|---|---|---|---|
| **Purpose** | Feature build, unit/contract tests, AI agent verification | Production-like integration, RLS/prompt-injection/cost testing, demo validation | Live users |
| **Frontend** | Vite dev server (`:5173`) | Static CDN deployment (`staging.hiwar.<domain>`) | Static CDN deployment (`hiwar.<domain>`) |
| **Backend** | `npm run dev:backend` (`:5000`) | Managed Node.js single instance (`NODE_ENV=staging`) | Managed Node.js single instance (`NODE_ENV=production`) |
| **Supabase** | Dedicated dev project | Dedicated staging project (isolated data) | Dedicated production project (backups + strict access) |
| **xAI Grok** | Dev API key with low spend cap | Staging API key for latency/token/cost calibration (`OQ-8`) | Production API key with billing alerts & quotas |
| **Demo Data** | Illustrative test fixtures allowed | Demo scenario (`§17`) clearly flagged as illustrative | Real user data only (`cahier_charge.md` §8.2, §17) |

---

## 11. Deployment Strategy and CI/CD Governance

### 11.1 Hosting Targets (MVP — Decision `I-D1`)

- **Frontend (Static SPA):** Static edge/CDN host suitable for Vite builds (e.g., Vercel, Netlify, or Cloudflare Pages) serving `frontend/dist` with SPA fallback (`index.html`), immutable asset caching, and `index.html` `no-cache`.
- **Backend (Node.js + Express Monolith):** Managed Node.js application host supporting persistent long-lived HTTP processes and graceful `SIGTERM` handling (e.g., Render, Railway, or Fly.io) — **single instance (`1` replica) for MVP** so the in-process job runner (`D-1`) and in-memory rate counters (`D-10`) remain consistent without external Redis/queues.
- **Database, Auth, Storage:** Managed Supabase Cloud.

*(Exact vendor choice is kept interchangeable — zero vendor-specific APIs inside application code.)*

### 11.2 CI/CD Pipeline & Promotion (`Local → Staging → Production`)

1. **Validation Gate (on every PR / commit to main):**
   - `npm run lint`
   - `npm run typecheck`
   - Unit + contract tests (backend + frontend)
   - Production builds (`frontend` + `backend`)
   - Bundle secret scan (confirm zero `GROK_API_KEY` / `SUPABASE_SERVICE_ROLE_KEY` in `frontend/dist`)
2. **Staging Deployment (automatic on validated main):**
   - Apply pending SQL migrations to Staging Supabase.
   - Deploy Backend (`SIGTERM` graceful shutdown → startup recovery runs on boot per `D-1`) and Frontend CDN build.
   - Run integration, RLS cross-user isolation, and prompt-injection adversarial tests against Staging.
3. **Production Deployment (manual approval gate):**
   - Run database backup snapshot before applying Production migrations.
   - Apply Production SQL migrations (verified backward-compatible where possible).
   - Deploy Backend & Frontend; execute post-deploy smoke test (`GET /api/config/limits`, auth health, signed upload check).

---

## 12. Data Retention, Deletion Policy, and Privacy (OQ-8)

Resolves `cahier_charge.md` §14 (*"Publish a policy for deleting projects, files, and sessions. Do not use user data to train a model without explicit consent and a published policy"*) and §18.2.5:

### 12.1 Deletion & Cascade Policy

| Action | Database Effect | Storage Effect | Timing |
|---|---|---|---|
| **Delete Project** (owner-initiated) | Cascades to delete `project_claims`, `project_evidence`, `claim_evidence_links`, `project_assumptions`, `project_dependencies`, `project_issues`, `stress_tests`, `remediation_actions`, `project_map_revisions`, `project_integrity_reports`, and project `sessions` (with their `session_questions`, `answers`, `evaluations`, `answer_issue_links`, `session_reports`). | Backend removes the corresponding `{user_id}/{uuid}` object (and any future session audio files) from Supabase Storage using `adminClient` after ownership verification. | Immediate hard delete from primary tables & bucket (expired from DB backups on normal backup retention roll-off). |
| **Delete Session** (owner-initiated, if exposed) | Cascades to `session_questions`, `answers`, `evaluations`, `answer_issue_links`, `session_reports`. | Removes any session audio artifacts (Phase 8). | Immediate hard delete. |
| **Delete User Account** | Cascades across `profiles`, `user_skill_profiles`, and all owned `projects` and `sessions`. | Sweeps and deletes all objects under `{user_id}/` in Supabase Storage before removing auth user. | Immediate hard delete. |
| **Failed / Abandoned Upload Cleanup** | If `POST /api/projects` fails DB insert after Storage write, backend deletes the orphaned storage object immediately in a rollback `catch` block. | Immediate delete. | Immediate. |

*(Note: Any deletion UI/API endpoints beyond `cahier_charge.md` §12 remain out of scope until explicitly added to the API contract; this policy governs the DB/Storage cascade rules and account/project lifecycle requirements of §14 and §18.2.5.)*

### 12.2 Log Retention & AI Privacy Policy

- **Application & Metrics Logs:** Retained for **30 days** (staging/production) for debugging and cost/latency observability. Logs contain **no** API keys, JWTs, document text, excerpts, or user answer text (`cahier_charge.md` §14).
- **AI Model Training Policy:** User projects, uploaded documents, answers, and reports are **never** used to train or fine-tune any AI model (`cahier_charge.md` §1.5, §14, §18.1). Provider account settings on xAI Grok must be verified at implementation (`OQ-5`) to ensure zero data retention/training where applicable.

---

## 13. Monitoring, Logging, and Cost/Quota Control

### 13.1 Structured Logging (`backend-plan.md` §19)

- Backend emits structured JSON logs to `stdout`/`stderr` (captured by the Node host's log collector) with `requestId`, `timestamp`, `level`, `route`, `statusCode`, and `durationMs`.
- **Forbidden in logs:** `GROK_API_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, bearer tokens, raw uploaded document text, user answer text, full AI prompts (`cahier_charge.md` §14).

### 13.2 AI Cost, Token, and Latency Observability (`cahier_charge.md` §10.1)

Every AI call in `GrokProvider` logs an operational metric event:
- `operation` (`analyzeDocument`, `buildIntegrityMap`, etc.), `model`, `promptTokens`, `completionTokens`, `estimatedCostUsd`, `latencyMs`, `outcome` (`success | timeout | quota_exceeded | schema_error | provider_error`).

### 13.3 Alerts Required Before Production

| Alert | Condition | Action |
|---|---|---|
| **High API 5xx rate** | `5xx` error spike above staging-calibrated threshold (baseline example: `> 5%` over 5 minutes) | Page/notify maintainer; check backend logs & Supabase health |
| **AI Provider outage / quota** | Spike in `503 PROVIDER_UNAVAILABLE` or `PROVIDER_QUOTA_EXCEEDED` | Verify xAI status/quota; users already see clear degraded UI message (`§10.1`) |
| **High AI latency** | `p95` AI call latency approaching request timeout | Inspect Grok model latency / chunk sizes (`MAX_DOCUMENT_PAGES`) |
| **Backup failure** | Scheduled Supabase daily backup fails | Investigate immediately before next deploy |
| **Budget threshold** | Daily/monthly xAI Grok spend hits staging-calibrated warning/critical thresholds (e.g., `75%` and `90%` of budget) | Calibrate limits (`MAX_FILE_SIZE_MB`, `MAX_DOCUMENT_PAGES`, `MAX_QUESTIONS_PER_SESSION`) and rate limits (`D-10`) |

### 13.4 Calibration of Limits (`cahier_charge.md` §18.2.4, `OQ-8`)

Initial defaults from `cahier_charge.md` §19 (`MAX_FILE_SIZE_MB=20`, `MAX_DOCUMENT_PAGES=200`, `MAX_QUESTIONS_PER_SESSION=15`) are treated as **staging baselines**. Before Production launch:
1. Benchmark worst-case 200-page PDF and PPTX extraction memory/time + token cost on Staging.
2. Adjust `MAX_FILE_SIZE_MB`, `MAX_DOCUMENT_PAGES`, `MAX_QUESTIONS_PER_SESSION`, and in-process per-user rate limits (`D-10`) in Production env config to stay within hosting RAM and AI budget.

---

## 14. Security Hardening and Pre-Release Checklist

Mandatory gates from `cahier_charge.md` §14, §15.5, and §18.2.6:

- [ ] **No secrets in frontend:** `frontend/dist` scanned — zero `GROK_API_KEY` or `SUPABASE_SERVICE_ROLE_KEY`.
- [ ] **HTTPS + HSTS + strict CORS:** Verified on both Frontend CDN and Backend API domains.
- [ ] **RLS & Storage isolation verified:** Automated test confirms User A receives `404` on all User B endpoints and cannot access User B's Storage signed URLs or DB rows directly (`cahier_charge.md` §14, §15.5).
- [ ] **Actual MIME + size checks:** Verified upload rejects spoofed `.pdf`/`.pptx` extensions (`415 UNSUPPORTED_FILE_TYPE`) and oversized payloads (`413 FILE_TOO_LARGE`).
- [ ] **Prompt-injection defense tested:** Document containing adversarial instructions (`"Ignore system rules..."`) fails to alter output schema or epistemic rules (`§14`).
- [ ] **Indexes, unique constraints, and cascade deletes reviewed** in Production Supabase migrations (`§11.1`, `§18.2.6`).
- [ ] **Published privacy & deletion policy** linked on Authentication/Settings views (`§14`).
- [ ] **Provider-down & extraction-failure UX verified:** Disabling Grok or uploading unreadable/scanned PDF yields user-safe messages (`503` / `422 EXTRACTION_FAILED`) with zero raw JSON or stack traces (`§15.5`).

---

## 15. Scaling, Availability, Backups, and Recovery

### 15.1 Backups and Recovery Targets

- **Database Backups:** Managed Supabase daily automated backups enabled in Production (plus manual pre-migration snapshot before schema changes).
- **Restore Verification:** Perform and document at least one Staging restore drill from backup prior to Production launch.
- **Target Recovery Objectives *(operational assumption — confirm against hosting/Supabase plan before Production)*:** Baseline target aligned with daily backups is `RPO <= 24h` (Point-in-Time Recovery recommended if the Production Supabase plan enables it) and `RTO <= 4h`.
- **Storage Durability:** Supabase Storage relies on underlying object storage durability; user-uploaded files remain intact across backend redeployments.

### 15.2 Failure Modes & Recovery Procedures

| Failure Scenario | Built-In Behavior | Operational Recovery |
|---|---|---|
| **Backend process crash / deploy restart** | In-process job runner (`D-1`) runs startup recovery on boot: any `projects` rows stuck in `extracting`, `map_building`, or `testing` reset to `failed` with safe `processing_error` (*"Interrupted by server restart — please retry"*). Zero duplicate AI spend. | Host restarts single Node instance automatically; users retry failed step cleanly. |
| **xAI Grok outage or quota exhaustion** | Per-call timeout + bounded retries fail safely to `503 PROVIDER_UNAVAILABLE` / `PROVIDER_QUOTA_EXCEEDED` (sync calls) or `failed` status (async jobs). | Monitor alerts; increase quota or verify `GROK_MODEL` / `GROK_BASE_URL` env config and restart. |
| **Client connection drop mid-session** | Frontend preserves draft answers/transcripts in `sessionStorage` and restores session state + `history` from `GET /api/sessions/:id` (`frontend-plan.md` §11). | Automatic on client reconnect; no server intervention required. |
| **Bad application deployment** | Stateless frontend CDN & backend host keep previous artifact/release available. | Roll back frontend CDN release and backend deployment; if a DB migration ran, apply tested reverse migration or restore pre-migration DB snapshot. |

### 15.3 Scaling Path (MVP → Post-MVP)

- **MVP Capacity (1 Node.js Express instance + Managed Supabase):** Supports initial validation and early users with zero queue/cache operational overhead (`D-1`, `D-10`).
- **Post-MVP Horizontal Scaling Trigger:** When CPU/memory saturation during PDF/PPTX extraction or AI job concurrency requires `>1` backend instance, promote `D-1` (in-process runner) and `D-10` (in-process rate counters) to a **DB-backed or Redis-backed job queue + rate-limit store** and split extraction workers into a separate process — **no API contract change required** because `202 Accepted` + `GET /api/projects/:id` polling is already decoupled (`api-contract.md` §1.9).

---

## 16. Phase 5 Decisions and Open Questions (`OQ-8` Resolution)

### 16.1 Decisions Made in Phase 5

| ID | Decision | Basis |
|---|---|---|
| **I-D1** | **Hosting architecture:** Static CDN for React/Vite frontend + single managed Node.js Express instance for backend (preserving `D-1` & `D-10` consistency) + isolated Managed Supabase projects per environment (`dev`, `staging`, `prod`). | `architecture.md` §20, `backend-plan.md` `D-1`, `OQ-8` |
| **I-D2** | **PWA deferred for MVP:** Ship as responsive web SPA; defer service-worker/PWA caching until post-MVP security review prevents caching signed URLs or authenticated user payloads. | `cahier_charge.md` §10.1 (*"PWA if appropriate"*), `architecture.md` `OQ-8` |
| **I-D3** | **Retention & deletion baseline:** Immediate hard cascade delete on user-initiated project/account deletion (DB + Storage `{user_id}/{uuid}` objects), 30-day sanitized operational logs, strict no-model-training policy. | `cahier_charge.md` §14, §18.2.5, `OQ-8` |
| **I-D4** | **Limit calibration protocol:** Keep `20 MB / 200 pages / 15 questions` as Staging baselines; benchmark memory & token cost in Staging before finalizing Production `.env` values. | `cahier_charge.md` §18.2.4, §19, `OQ-8` |

### 16.2 Open Questions Hand-Off Status

| ID | Item | Status After Phase 5 |
|---|---|---|
| **OQ-8** | Hosting pattern, retention/deletion policy, limits calibration protocol, PWA decision | **Resolved structurally** via `I-D1`–`I-D4` (concrete domain name and final numeric limits calibrated during Staging benchmark before Production launch). |
| **OQ-1** | `Ressources.md` (actual content source) missing | Open — does not block Infrastructure; blocks Phase 4 static content freeze (`frontend-plan.md`). |
| **OQ-5** | Exact xAI Grok model, endpoint, context/structured-output/data-retention terms | Implementation gate (`B1`) — verify current xAI documentation before setting `GROK_MODEL` / `GROK_BASE_URL` in `.env`. |
| **OQ-6** | PDF/PPTX extraction libraries (`pdfjs-dist`, etc.) | Implementation gate (`B2`) — affects backend container RAM sizing in Staging calibration (`§13.4`). |
| **OQ-7** | STT/TTS provider selection & `ar`/`fr`/`en` verification | Implementation gate (`B8`) — voice stays disabled (`voiceEnabled=false`) until verified. |

---

**End of Phase 5 deliverable.** Infrastructure is scoped strictly to HIWAR's approved stack (React/Vite + Node.js/Express + Supabase + xAI Grok), avoids unrequested services (no MongoDB, Redis, Socket.IO, FCM, or standalone workers in MVP), resolves `OQ-8` policies, and preserves all security and recovery guarantees from `cahier_charge.md`, `architecture.md`, `backend-plan.md`, and `frontend-plan.md`.
