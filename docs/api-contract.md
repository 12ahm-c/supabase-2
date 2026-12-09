# حِوار | HIWAR — API Contract

**Document:** `new files/api-contract.md` (Phase 2)
**Companion:** `new files/architecture.md` (Phase 1) — the architectural reasoning behind every endpoint lives there.
**Version:** MVP — Specification v2.0
**Source of truth hierarchy:** `cahier_charge.md` (§12 endpoint list, §3–§9 domain rules) → `new files/architecture.md` → this file.

This document is the source of truth for request and response shapes of every HTTP endpoint. Frontend and backend implementations MUST keep this file in sync. When a discrepancy appears, fix the code **or** update this doc — never let them drift.

> **Content note (OQ-1):** actual content values (service names, conditions, documents, links, test questions, decisions, expert messages) come from the project's content source (`Ressources.md`), which is currently missing (see architecture §13.2). This contract defines **how** such content is served; it does not fabricate any content value.

---

## Table of Contents

1. [Conventions](#1-conventions)
2. [Projects — 4 endpoints](#2-projects--4-endpoints)
3. [Analysis — 1 endpoint](#3-analysis--1-endpoint)
4. [Integrity Map — 3 endpoints](#4-integrity-map--3-endpoints)
5. [Stress Tests & Issues — 3 endpoints](#5-stress-tests--issues--3-endpoints)
6. [Remediation — 1 endpoint](#6-remediation--1-endpoint)
7. [Sessions — 7 endpoints](#7-sessions--7-endpoints)
8. [Reports — 3 endpoints](#8-reports--3-endpoints)
9. [Progress — 1 endpoint](#9-progress--1-endpoint)
10. [Settings — 2 endpoints (OQ-4)](#10-settings--2-endpoints-oq-4)
11. [Config — 1 endpoint](#11-config--1-endpoint)
12. [Business Operations & State Machines](#12-business-operations--state-machines)
13. [Serving Actual Content Types](#13-serving-actual-content-types)
14. [Appendix A — Shared DTOs](#appendix-a--shared-dtos)
15. [Appendix B — Enums](#appendix-b--enums)
16. [Appendix C — Error Codes](#appendix-c--error-codes)
17. [Appendix D — Open Questions & Deferred Items](#appendix-d--open-questions--deferred-items)

**Total: 26 REST endpoints** (21 from `cahier_charge.md` §12 + 5 explicitly justified extensions marked ⚙️).

---

## 1. Conventions

### 1.1 Base URL & Versioning

```
Production : https://api.hiwar.<domain>/api
Staging    : https://api.staging.hiwar.<domain>/api
Local      : http://localhost:5000/api
```

- Paths are exactly as specified in `cahier_charge.md` §12 (no extra version segment; the `/api` prefix is fixed by the spec).
- The concrete domain is decided in Phase 5 (infra plan, OQ-8).

### 1.2 Authentication

All endpoints require a **Supabase Auth** session token unless explicitly marked `Public`.

```
Authorization: Bearer <supabase access token>
```

- Registration and sign-in are performed **through Supabase Auth** (frontend uses the anon key + Supabase client). This REST API does not expose its own login/signup routes.
- On `401`, the frontend refreshes the Supabase session and retries once.
- **The server derives the user from the token.** Any client-provided `user_id` field is ignored — ownership is never trusted from the request body (§12, architecture §5.2).
- `Public` endpoints: `GET /api/config/limits` only.

### 1.3 Authorization

- Single role: **authenticated owner**. Every protected route resolves the target resource and verifies `resource.user_id === token.user_id` before the handler runs (architecture A-1).
- Violations return `403 FORBIDDEN` (authenticated but not owner) or `404 NOT_FOUND` (resource hidden from non-owner — preferred when existence must not leak).
- RLS on the database is the second enforcement layer; the API never bypasses it with elevated keys outside server-side logic.

### 1.4 Standard Response Envelope

Success:

```json
{
  "success": true,
  "data": { },
  "error": null,
  "meta": null
}
```

Error:

```json
{
  "success": false,
  "data": null,
  "error": {
    "code": "ERR_CODE",
    "message": "Human readable, safe for display",
    "fields": { "field": "reason" }
  },
  "meta": null
}
```

`meta` is used only for paginated lists:

```json
"meta": { "page": 1, "limit": 20, "total": 48 }
```

**Rules:** error messages must be understandable to users (§15.5); never leak prompts, keys, stack traces, or provider payloads; never return incomplete AI JSON to the client (§9.3).

### 1.5 HTTP Status Codes

| Code | When |
|---|---|
| 200 | Read or update succeeded |
| 201 | Resource created |
| 202 | Accepted — long-running AI operation started (async) |
| 204 | No content (not used in MVP; reserved) |
| 400 | Validation error (Zod) — see `error.fields` |
| 401 | Missing/invalid/expired token |
| 403 | Authenticated but not the owner; or feature not enabled for this user |
| 404 | Resource does not exist or not owned by caller |
| 409 | Invalid state transition, duplicate operation in progress, quota conflict |
| 413 | File exceeds configured size limit |
| 415 | Unsupported file/media type |
| 422 | Semantically unprocessable (e.g., remediation transition not allowed) |
| 429 | Rate limit / usage limit exceeded |
| 500 | Internal error |
| 503 | AI provider unavailable or quota exceeded (with clear message) |

### 1.6 Standard Error Codes

| Code | HTTP | Description |
|---|---|---|
| `AUTH_REQUIRED` | 401 | No token provided |
| `TOKEN_EXPIRED` | 401 | Token expired — refresh session and retry |
| `TOKEN_INVALID` | 401 | Token invalid or revoked |
| `FORBIDDEN` | 403 | Caller is not the owner of the resource |
| `NOT_FOUND` | 404 | Resource does not exist or not visible to caller |
| `VALIDATION_ERROR` | 400 | Body/query failed validation (see `error.fields`) |
| `INVALID_STATE` | 409 | Operation not allowed in current state (state machines, §12) |
| `OPERATION_IN_PROGRESS` | 409 | Duplicate long-running operation (dedupe — §12) |
| `FILE_TOO_LARGE` | 413 | File exceeds `MAX_FILE_SIZE_MB` |
| `UNSUPPORTED_FILE_TYPE` | 415 | Actual MIME type not in allowed list |
| `VOICE_NOT_ENABLED` | 409 | Voice round not enabled (provider not verified/activated) |
| `SESSION_LIMIT_REACHED` | 409 | Question count limit reached (`MAX_QUESTIONS_PER_SESSION`) |
| `RATE_LIMITED` | 429 | Request/usage limit exceeded |
| `PROVIDER_UNAVAILABLE` | 503 | AI provider unreachable — clear status shown to user |
| `PROVIDER_QUOTA_EXCEEDED` | 503 | Provider quota exceeded — clear status shown to user |
| `EXTRACTION_FAILED` | 422 | Text could not be extracted from the file (never claims content it could not read — §2.2) |
| `INTERNAL` | 500 | Unhandled server error — check logs |

### 1.7 Pagination, Filtering, Sorting, Search

- Offset pagination on all list endpoints: `?page=1&limit=20` — default `limit=20`, max `100`. Response `meta` includes `page`, `limit`, `total`.
- Filtering: whitelisted query params per endpoint (documented below). No free-form query language.
- Sorting: whitelisted `sort` values per endpoint (documented below), prefixed `-` for descending (e.g. `sort=-createdAt`).
- Search: plain case-insensitive substring match on the documented fields only.

### 1.8 Validation (Zod, both directions)

- Every request body, query, and path param is validated by a Zod schema → `400 VALIDATION_ERROR` with per-field reasons.
- Every AI-derived response object is validated by its operation schema **before** storage or display (§9.3). A schema failure is logged as an operation failure — never partially persisted, never rendered.
- Field limits below are contract-level validation choices; numeric product limits (file size, pages, questions) come from server configuration (§19).

### 1.9 Async Operations & Duplicate Prevention

Long-running project AI operations (`analyze`, `integrity-map` creation/rebuild, `stress-test`) follow:

1. `202 Accepted` with `{ "operation": "...", "processingStatus": "...", "projectId": "uuid" }` when work starts asynchronously.
2. The client polls `GET /api/projects/:id` and reads `processingStatus` (+ `processingError` on failure).
3. While an operation for the same project is in flight, a repeat call returns `409 OPERATION_IN_PROGRESS`.
4. Completed operations are idempotent: repeating a completed `analyze` without `forceRerun=true` returns `200` with the existing result.

Session operations (`start`, `answer`, `audio-answer`, `next`, `finish`) run **synchronously (`200`)** within the server's provider timeout with per-session concurrency guards (`409 INVALID_STATE` on concurrent/invalid calls); `/start` permits an optional `202` fallback (`{ "operation": "start_session", "sessionStatus": "created", "sessionId": "uuid" }`, polled via `GET /api/sessions/:id`) if provider latency requires it.

### 1.10 File Uploads

- `POST /api/projects` accepts `multipart/form-data` (field `file`) **or** JSON (text entry).
- Server verifies the **actual MIME type** (`Content-Type` sniffing), never the file extension (§10.1, §14).
- Allowed types (MVP): `application/pdf`, `application/vnd.openxmlformats-officedocument.presentationml.presentation`, `text/plain`.
- Size limit: `MAX_FILE_SIZE_MB` (initial example 20) — enforced → `413 FILE_TOO_LARGE`.
- Storage: random object name (no original filename on disk), short-lived signed URLs for retrieval (§14).
- Page/slide limit: `MAX_DOCUMENT_PAGES` (initial example 200) — exceeded files are rejected at analysis with a clear message.

### 1.11 Notation Used in This Doc

```
### METHOD /path
**Auth:** Public | Bearer     **Async:** yes | no
```

---

## 2. Projects — 4 endpoints

### 2.1 POST /api/projects *(§12 row 1)*

**Auth:** Bearer · **Async:** no (creation is sync; analysis is separate)

Create a project from **text** or a **file upload** (§2.1).

**Content type A — JSON (text entry):**

```json
{
  "title": "string (required, 2..200)",
  "description": "string (optional, max 2000)",
  "projectText": "string (required, min 200 chars)",
  "language": "ar | fr | en (optional — detected/confirmed later)"
}
```

**Content type B — multipart/form-data:**

| Field | Type | Rules |
|---|---|---|
| `file` | file | required · actual MIME in allowed list · ≤ `MAX_FILE_SIZE_MB` |
| `title` | text | required, 2..200 (defaults to filename stem if absent) |
| `description` | text | optional, ≤ 2000 |

**Success response — `201` → Project DTO (Appendix A.1)**

**Errors**

| HTTP | Code | When |
|---|---|---|
| 400 | `VALIDATION_ERROR` | Missing/invalid fields |
| 413 | `FILE_TOO_LARGE` | Over size limit |
| 415 | `UNSUPPORTED_FILE_TYPE` | Actual MIME not allowed |
| 429 | `RATE_LIMITED` | Upload/creation limit exceeded (§14) |

---

### 2.2 GET /api/projects

**Auth:** Bearer · **Async:** no

List the caller's projects (§12 row 2).

**Query params**

| Name | Type | Required | Default | Description |
|---|---|---|---|---|
| `page` | int | no | 1 | |
| `limit` | int | no | 20 | max 100 |
| `search` | string | no | — | case-insensitive match on `title` |
| `processingStatus` | enum | no | — | filter by `ProcessingStatus` (Appendix B) |
| `sort` | string | no | `-createdAt` | `createdAt \| -createdAt \| updatedAt \| -updatedAt \| title \| -title` |

**Success — `200`:** `data: ProjectSummaryDTO[]` + `meta`.

---

### 2.3 GET /api/projects/:id

**Auth:** Bearer · **Async:** no

Get details of a project owned by the caller (§12 row 3). This is the **polling endpoint** for async operations (§1.9) and feeds Dashboard/Project screens (§7.1 steps 1, 3).

**Path params:** `id` — UUID.

**Success — `200`:**

```json
{
  "success": true,
  "data": {
    "project": {
      /* Project DTO — Appendix A.1 */
      "extractedText": "string | null — full extracted/corrected text for review (§7.1 step 3)"
    },
    "analysis": {
      "summary": "string | null",
      "excerptCount": 12,
      "excerpts": [
        {
          "excerptId": "string",
          "text": "string",
          "sourceRef": { /* SourceRef — Appendix A.7 */ }
        }
      ],
      "extractedPages": 18,
      "readablePages": 17,
      "unreadablePages": 1,
      "unreadableNote": "string | null — clear reason, never invented content (§2.2)"
    },
    "mapRevision": { "revisionNumber": 3, "updatedAt": "…" } | null,
    "sessions": [ /* SessionSummaryDTO[] — Appendix A.15 */ ],
    "issueCounts": { "open": 4, "in_progress": 2, "provisionally_resolved": 1, "needs_external_verification": 1, "resolved": 3 }
  },
  "error": null, "meta": null
}
```

`readinessScore` is `null` until the session finishes; it is **never** mixed with project integrity scoring (§8.2).

**Errors:** `404 NOT_FOUND` (not owned / does not exist).

---

### 2.4 ⚙️ PATCH /api/projects/:id

**Auth:** Bearer · **Async:** no

Correct project-level content and **retain the source of the change** (§9.3 "Allow users to correct extraction and retain the source of the change"; §15.1 "the system records the source of each change").

> Justification: §12 lists no project-update route, but the correction requirement is mandatory. Item-level corrections use `PATCH .../integrity-map` (§4.3); this route covers the **extracted text / title / description**.

**Request body (all optional, at least one required):**

```json
{
  "title": "string (2..200)",
  "description": "string (≤2000)",
  "extractedTextCorrection": {
    "correctedText": "string (required)",
    "changeSource": "user_correction (fixed)",
    "note": "string (optional, ≤500) — why the correction was made"
  }
}
```

**Success — `200`:** updated Project DTO. A `project_map_revisions`-style change record is written with `source_type = user_correction` (§3.3, §11.1).

**Errors:** `400 VALIDATION_ERROR`, `404 NOT_FOUND`, `409 INVALID_STATE` (analysis not yet completed).

---

## 3. Analysis — 1 endpoint

### 3.1 POST /api/projects/:id/analyze

**Auth:** Bearer · **Async:** yes

Extract content and perform initial analysis (§12 row 4). Pipeline: MIME/limit checks → text extraction with page/slide references → Document Analyzer (summary, excerpts, references) → Zod validation → persist (§16 flow 11.1).

**Request body:**

```json
{
  "forceRerun": false
}
```

- `forceRerun: false` (default): if analysis already completed → `200` with existing result (idempotent).
- `forceRerun: true`: re-extract and re-analyze; previous analysis is superseded and recorded.

**Success — `202` (first run):**

```json
{
  "success": true,
  "data": {
    "operation": "analyze",
    "processingStatus": "extracting",
    "projectId": "uuid"
  },
  "error": null, "meta": null
}
```

**Success — `200` (already complete / sync completion):** `data.operation = "analyze"`, `processingStatus = "analyzed"`, plus the analysis summary block (as in §2.3).

**Errors**

| HTTP | Code | When |
|---|---|---|
| 400 | `VALIDATION_ERROR` | Missing project body state |
| 404 | `NOT_FOUND` | Not owned |
| 409 | `OPERATION_IN_PROGRESS` | Analysis already running |
| 413 | `FILE_TOO_LARGE` | File exceeds `MAX_DOCUMENT_PAGES` limit |
| 422 | `EXTRACTION_FAILED` | Text could not be extracted — message states the file could not be read (§2.2, §15.5) |
| 503 | `PROVIDER_UNAVAILABLE` / `PROVIDER_QUOTA_EXCEEDED` | AI unavailable — clear status (§10.1) |

**Polling:** `GET /api/projects/:id` → `processingStatus` ∈ `ProcessingStatus` (Appendix B).

---

## 4. Integrity Map — 3 endpoints

### 4.1 POST /api/projects/:id/integrity-map

**Auth:** Bearer · **Async:** yes

Create or rebuild the integrity map (§12 row 5). Runs AI modules 2–7 (claims, evidence, assumptions, risks, contradictions, unknowns, dependencies) + Map Builder (§8.2 pipeline 1).

**Request body:**

```json
{
  "mode": "create | rebuild",
  "forceRerun": false
}
```

- `create`: `409 INVALID_STATE` if a map already exists (use `rebuild` or `PATCH`); `forceRerun` is ignored.
- `rebuild`: regenerates items from current extracted text; **existing user corrections are preserved and re-applied where still valid**; a new revision number is recorded (§11, `project_map_revisions`). When `forceRerun: false` (default) and no extraction/correction changed since the last build, returns `200` with the current map; `forceRerun: true` forces regeneration.

**Success — `202`:** `{ "operation": "build_integrity_map", "processingStatus": "map_building", "projectId": "uuid" }` — poll via §2.3 (`mapRevision`).

**Errors:** `409 INVALID_STATE` (no analysis yet / map exists), `409 OPERATION_IN_PROGRESS`, `503 PROVIDER_*`.

---

### 4.2 GET /api/projects/:id/integrity-map

**Auth:** Bearer · **Async:** no

Retrieve the map and its revision (§12 row 6).

**Query params**

| Name | Type | Required | Default | Description |
|---|---|---|---|---|
| `revision` | int | no | latest | fetch a specific revision number |
| `types` | csv | no | all | filter item types: `claim,evidence,assumption,risk_constraint,dependency,contradiction,unknown` |
| `epistemicStatus` | csv | no | all | filter by EpistemicStatus values |
| `minImportance` | int | no | — | 1..5 importance filter (§7.3 filters by importance) |
| `includeRelations` | bool | no | true | include relationship edges |

**Success — `200`:**

```json
{
  "success": true,
  "data": {
    "revision": { "revisionNumber": 3, "changeSummary": "…", "sourceType": "ai_build | user_correction | user_clarification | session_update | remediation", "createdAt": "…" },
    "counts": { "claim": 14, "evidence": 9, "assumption": 6, "risk_constraint": 4, "dependency": 5, "contradiction": 2, "unknown": 3 },
    "items": [ /* MapItemDTO[] — Appendix A.2 */ ],
    "relations": [
      { "from": {"type":"claim","id":"uuid"}, "to": {"type":"evidence","id":"uuid"}, "relation": "supported_by", "note": "…" }
    ]
  },
  "error": null, "meta": null
}
```

**Wording rule (§3.2, §7.3):** item payloads expose `epistemicStatus` — clients must render `unsupported` as *"not supported in the file"*, never as "false". The API never returns a boolean "isFalse".

---

### 4.3 PATCH /api/projects/:id/integrity-map

**Auth:** Bearer · **Async:** no

Correct an item or add source-backed clarification (§12 row 7). Every change records its source (§9.3, §15.1) and increments the revision.

**Request body:**

```json
{
  "itemId": "uuid",
  "itemType": "claim | evidence | assumption | risk_constraint | dependency | contradiction | unknown",
  "changes": {
    "text": "string (optional)",
    "epistemicStatus": "EpistemicStatus (optional — see rules below)",
    "importance": "int 1..5 (optional)",
    "note": "string (≤500) — required when epistemicStatus changes"
  },
  "clarification": {
    "text": "string (optional, ≤2000)",
    "sourceRef": { /* SourceRef — Appendix A.7, required for clarification */ }
  },
  "changeSource": "user_correction | user_clarification (fixed by payload shape)"
}
```

**Server rules (§9.3 integrity rules):**

- Setting `epistemicStatus = documented` **requires** a traceable `sourceRef` → otherwise `400 VALIDATION_ERROR`.
- A user assertion alone cannot become `documented`; the API rejects attempts that would silently promote claims (§5.1 step 8).
- `contradicted` requires both sides identified (stored in the change record) → otherwise `400 VALIDATION_ERROR`.

**Success — `200`:** `{ "item": MapItemDTO, "revision": {…} }`.

**Errors:** `400 VALIDATION_ERROR`, `404 NOT_FOUND`, `409 INVALID_STATE` (map not built yet).

---

## 5. Stress Tests & Issues — 3 endpoints

### 5.1 POST /api/projects/:id/stress-test

**Auth:** Bearer · **Async:** yes

Plan/run suitable stress tests (§12 row 8). The planner selects ≥3 suitable types (MVP) by project type, maturity, and available items, and **records why each was chosen** (§4.1, §15.2).

**Request body:**

```json
{
  "testTypes": ["evidence_challenge", "assumption_challenge", "what_if_challenge"],
  "mode": "auto | specified",
  "issueId": "uuid (optional — retest an existing gap with a different scenario, §6)"
}
```

- `mode: "auto"` (default): planner chooses and explains the selection; `testTypes` ignored.
- `mode: "specified"`: caller proposes types; the planner still validates suitability and explains any rejection (types outside MVP support → `400 VALIDATION_ERROR` listing supported types).
- Tests never invent figures: What-if tests operate only on values stated in the project or explicitly labelled scenario assumptions (§4.1).

**Success — `202`:** `{ "operation": "stress_test", "processingStatus": "testing", "projectId": "uuid" }`.

**Errors:** `409 INVALID_STATE` (no map), `409 OPERATION_IN_PROGRESS`, `503 PROVIDER_*`.

---

### 5.2 GET /api/projects/:id/issues

**Auth:** Bearer · **Async:** no

List gaps (issues), their statuses, and their remediation history (§12 row 9, §6).

**Query params**

| Name | Type | Required | Default | Description |
|---|---|---|---|---|
| `page` / `limit` | int | no | 1 / 20 | |
| `status` | csv | no | all | `open,in_progress,provisionally_resolved,needs_external_verification,resolved` |
| `issueType` | csv | no | all | `gap, risk, contradiction, unknown, unsupported_claim` (§11.1 `issue_type`) |
| `severity` | csv | no | all | `low, medium, high, critical` |
| `includeHistory` | bool | no | true | include `remediations: RemediationActionDTO[]` per issue (for Screen #13 history) |
| `sort` | string | no | `-severity,-confidence` | `-severity,-confidence \| severity \| confidence \| -severity \| -confidence \| createdAt \| -createdAt` |

**Success — `200`:** `data: IssueDTO[]` (Appendix A.5) + `meta`. Default ordering reflects **gap ranking by importance** (§16 Phase 4, §4.2).

---

### 5.3 ⚙️ GET /api/projects/:id/stress-tests

**Auth:** Bearer · **Async:** no

List stress-test runs and results for a project (feeds Screen #9 Stress Test Results).

> Justification: §12 lists `POST /api/projects/:id/stress-test` and `GET /api/projects/:id/issues`, but §11.1 defines `stress_tests.issue_id` as nullable and §4.2 / §7.2 #9 require displaying `StressTestDTO` records (targeted items, selection rationale, hypothesis, inputs, result, confidence, missing information).

**Query params**

| Name | Type | Required | Default | Description |
|---|---|---|---|---|
| `page` / `limit` | int | no | 1 / 20 | |
| `issueId` | uuid | no | — | filter tests linked to a specific issue |
| `testType` | csv | no | all | filter by `TestType` (Appendix B) |
| `status` | csv | no | all | `planned, running, completed, failed` |
| `sort` | string | no | `-createdAt` | `createdAt \| -createdAt \| confidence \| -confidence` |

**Success — `200`:** `data: StressTestDTO[]` (Appendix A.4) + `meta`.

**Errors:** `404 NOT_FOUND` (not owned / does not exist).

---

## 6. Remediation — 1 endpoint

### 6.1 POST /api/issues/:id/remediation

**Auth:** Bearer · **Async:** no (review is a fast server-side check + optional AI review; if AI review is async, the response carries `reviewStatus = "pending"` — finalized in Phase 3)

Record a remediation action and attachments (§12 row 10). States and transition rules: §6 of the spec.

**Request body:**

```json
{
  "userAction": "string (required, 10..2000) — e.g. added evidence, changed a figure, corrected a claim, clarified an assumption, added a fallback plan, changed the design, documented a source",
  "submittedEvidenceRefs": [ { /* SourceRef — Appendix A.7 */ } ],
  "note": "string (optional, ≤1000)"
}
```

**Success — `201`:**

```json
{
  "success": true,
  "data": {
    "remediationAction": { /* RemediationActionDTO — Appendix A.6 */ },
    "issue": {
      "id": "uuid",
      "status": "in_progress",
      "lastReviewReason": "string | null"
    },
    "revision": { "revisionNumber": 4, "changeSummary": "remediation recorded", "sourceType": "remediation" }
  },
  "error": null, "meta": null
}
```

**Server-enforced rules (§6):**

- A promise alone never sets `resolved`. `resolved` requires a **visible basis** (evidence refs or sufficient information with an explained automated review) → otherwise the status remains `in_progress` / `provisionally_resolved`.
- If external verification is required → status is forced to `needs_external_verification`.
- Full history is stored: who, when, affected items, reason for status change, references to new evidence.
- After acceptance, the server re-examines the item + related dependencies and may queue a retest (different scenario) — the client sees this as a new entry in `stress_tests` (linked via `issueId`).

**Errors:** `400 VALIDATION_ERROR`, `404 NOT_FOUND`, `409 INVALID_STATE` (issue already `resolved` with no reopen path), `503 PROVIDER_*`.

---

## 7. Sessions — 7 endpoints

### 7.1 POST /api/sessions

**Auth:** Bearer · **Async:** no

Create a session and its settings (§12 row 11). Settings are validated against §2.3.

**Request body:**

```json
{
  "projectId": "uuid (required)",
  "context": "hackathon | graduation_project | investor | manager_official | research_study | custom",
  "difficulty": "beginner | intermediate | advanced | very_difficult",
  "language": "ar | fr | en",
  "questionCount": 5,
  "trainingMode": "critique_after_each_answer | continuous_simulation_then_review",
  "panelRoles": ["technical_expert", "decision_maker", "strategic_critic"]
}
```

- `questionCount` ∈ {5, 10, 15}, **default 10** when omitted (§2.3); hard ceiling `MAX_QUESTIONS_PER_SESSION`.
- `panelRoles` defaults to the three roles; a subset is allowed (§2.3 "option to configure them later" — MVP accepts the default three; custom personas are future scope).
- `context` is validated against the **context registry** — unknown contexts → `400 VALIDATION_ERROR` listing valid values (extensible without breaking clients — architecture P12).

**Success — `201` → SessionDTO (Appendix A.8)** with `status: "created"`.

**Errors:** `400 VALIDATION_ERROR`, `404 NOT_FOUND` (project not owned / no map yet → `409 INVALID_STATE`).

---

### 7.2 GET /api/sessions/:id

**Auth:** Bearer · **Async:** no

Get session details, current progress, and question history (§12 row 12, §7.3). Supports recovery after connection interruption (§7.3).

**Success — `200`:**

```json
{
  "success": true,
  "data": {
    "session": { /* SessionDTO */ },
    "progress": { "currentIndex": 4, "totalCount": 10, "answeredCount": 4 },
    "currentQuestion": { /* QuestionDTO | null */ },
    "lastEvaluation": { /* EvaluationDTO | null — null during continuous_simulation_then_review until finished */ },
    "history": [
      {
        "question": { /* QuestionDTO */ },
        "answer": { /* AnswerDTO | null */ },
        "evaluation": { /* EvaluationDTO | null — null during continuous_simulation_then_review until finished */ }
      }
    ]
  },
  "error": null, "meta": null
}
```

---

### 7.3 POST /api/sessions/:id/start

**Auth:** Bearer · **Async:** no (sync `200` within timeout; optional `202` fallback polled via `GET /api/sessions/:id`)

Start a discussion linked to the map (§12 row 13). Implements §5.1 steps 1–4: read map + test results → rank gaps → select item/test/role → generate the first question with rationale.

**Request body — empty object `{}`.**

**Success — `200` (primary) or `202` (fallback if latency requires):**

```json
{
  "success": true,
  "data": {
    "session": { "status": "in_progress" },
    "question": { /* QuestionDTO — Appendix A.9 */ }
  },
  "error": null, "meta": null
}
```

If `202` fallback is triggered: `{ "operation": "start_session", "sessionStatus": "created", "sessionId": "uuid" }` (poll `GET /api/sessions/:id` until `session.status = "in_progress"` and `currentQuestion != null`).

**Errors:** `409 INVALID_STATE` (already started or finished), `404 NOT_FOUND`, `503 PROVIDER_*`.

**State machine:** `created → in_progress` (§12).

---

### 7.4 POST /api/sessions/:id/answer

**Auth:** Bearer · **Async:** no (sync `200` within provider timeout)

Submit and evaluate a text answer (§12 row 14). Implements §5.1 steps 5–8.

**Request body:**

```json
{
  "questionId": "uuid (required — the question being answered)",
  "answerText": "string (required, 1..8000)",
  "audioAnswerId": "uuid (optional — link to a transcribed voice answer from §7.5)"
}
```

**Success — `200`:**

```json
{
  "success": true,
  "data": {
    "answer": { /* AnswerDTO — Appendix A.10 */ },
    "evaluation": {
      /* EvaluationDTO — Appendix A.11.
         Returned ONLY when trainingMode = critique_after_each_answer.
         In continuous_simulation_then_review mode: null here (feedback arrives
         in the readiness report after /finish — §7.1, §7.3). */
    },
    "issueLinks": [ { "issueId": "uuid", "relationType": "addressed | partially_addressed | unchanged | worsened" } ],
    "mapUpdated": true
  },
  "error": null, "meta": null
}
```

**Guarantees (§9.3, §15.3, §15.4):**

- Evaluation distinguishes a supported answer from a generic one and links results to rationale/references.
- `mapUpdated` may be `true`, but **no item is promoted to `documented` by an answer alone** — epistemic status changes only via §4.3 rules.
- Confidence/body language are never inferred from text (§5.4).

**Errors:** `400 VALIDATION_ERROR` (wrong `questionId`), `409 INVALID_STATE` (session not in progress / question already answered), `409 SESSION_LIMIT_REACHED` (attempting to submit beyond `questionCount`), `503 PROVIDER_*`.

---

### 7.5 POST /api/sessions/:id/audio-answer

**Auth:** Bearer · **Async:** no (sync `200` transcription within timeout; voice workflow itself is async review-before-submit per §13)

Upload and transcribe a voice answer **when voice is enabled** (§12 row 15). MVP voice flow is **asynchronous** (§13): this endpoint only produces a transcript for review; submission happens via §7.4.

**Content type:** `multipart/form-data`

| Field | Type | Rules |
|---|---|---|
| `audio` | file | required · MIME validated against the server-configured list of the selected STT provider (OQ-7) · ≤ configured audio size limit |
| `questionId` | uuid | required — the question being answered |

**Success — `200`:**

```json
{
  "success": true,
  "data": {
    "audioAnswerId": "uuid",
    "transcript": "string — shown to the user for review and correction before submission (§13)",
    "durationMs": 14200,
    "languageDetected": "ar | fr | en | unknown"
  },
  "error": null, "meta": null
}
```

The client then lets the user **correct the transcript** and submits it through `POST /api/sessions/:id/answer` with `audioAnswerId`.

**Errors:** `409 VOICE_NOT_ENABLED` (voice not enabled/verified — §13, §18.2.3), `400 VALIDATION_ERROR`, `413 FILE_TOO_LARGE`, `415 UNSUPPORTED_FILE_TYPE`, `503 PROVIDER_*` (STT failure — clear, understandable message, §15.5).

---

### 7.6 POST /api/sessions/:id/next

**Auth:** Bearer · **Async:** no (sync `200` within provider timeout)

Request the next question / follow-up decision (§12 row 16). Runs the Follow-up Decision Engine (§5.1 step 7): evidence request, clarification, counter-scenario, follow-up question, or move to another topic.

**Request body:**

```json
{ "afterAnswerId": "uuid (optional — defaults to the latest answer)" }
```

**Success — `200`:**

```json
{
  "success": true,
  "data": {
    "decision": "follow_up | request_evidence | clarification | counter_scenario | next_topic | session_complete",
    "question": { /* QuestionDTO | null — null when decision = session_complete */ },
    "progress": { "currentIndex": 5, "totalCount": 10, "answeredCount": 5 }
  },
  "error": null, "meta": null
}
```

- One question at a time (§18.1) — requesting `next` while a question is unanswered returns `409 INVALID_STATE`.
- `session_complete` when the configured `questionCount` is reached or the engine exhausts ranked gaps.

**Errors:** `409 INVALID_STATE`, `409 SESSION_LIMIT_REACHED`, `503 PROVIDER_*`.

---

### 7.7 POST /api/sessions/:id/finish

**Auth:** Bearer · **Async:** no (sync `200` within provider timeout)

End the session and save the readiness report (§12 row 17).

**Request body:**

```json
{ "reason": "completed | user_ended (default: user_ended)" }
```

**Success — `200`:**

```json
{
  "success": true,
  "data": {
    "session": { "status": "finished", "finishedAt": "ISO" },
    "readinessReportId": "uuid",
    "readinessScore": 72
  },
  "error": null, "meta": null
}
```

- Idempotent: finishing an already-finished session returns `200` with the existing report.
- The readiness report is generated from actual session data only; no hypothetical data (§8.2).

**Errors:** `404 NOT_FOUND`, `503 PROVIDER_*`.

**State machine:** `in_progress → finished` (also `created → finished` if the user ends an empty session — report states insufficient data rather than fabricating scores, §8.2).

---

## 8. Reports — 3 endpoints

### 8.1 GET /api/projects/:id/integrity-report

**Auth:** Bearer · **Async:** no (generated at build time / on demand and cached as `project_integrity_reports`)

Get the **project integrity report** (§12 row 19). Content per §8.1.

**Query params:** `refresh` (bool, default `false`) — when `true`, regenerates if the map changed since the last generation.

**Success — `200` → IntegrityReportDTO (Appendix A.12).**

**Wording guarantees (§8.1, §9.3):** every block distinguishes *what appeared in the file* vs *inferences* vs *information added by the user*; unverified items are identified; page/slide references included where they exist; never fabricated.

---

### 8.2 GET /api/sessions/:id/readiness-report

**Auth:** Bearer · **Async:** no

Get the project owner's **defense readiness report** for a session (§12 row 21). Content per §8.2. Canonical route for readiness.

**Success — `200` → ReadinessReportDTO (Appendix A.13).**

**Guarantees:** estimated readiness only; scores are estimates (§5.4); no project-quality score inside (§8.2 separation).

---

### 8.3 GET /api/sessions/:id/report

**Auth:** Bearer · **Async:** no

Get the user readiness report (§12 row 18).

> **OQ-3 resolution:** §12 lists this alongside `/readiness-report` with near-identical purpose. This contract defines `/api/sessions/:id/report` as an **alias** of `/api/sessions/:id/readiness-report` (identical DTO). If a single route is preferred, deprecation happens here first — both remain valid for MVP.

**Success — `200` → ReadinessReportDTO (identical to §8.2).**

---

## 9. Progress — 1 endpoint

### 9.1 GET /api/users/me/progress

**Auth:** Bearer · **Async:** no

Get skill and session progress (§12 row 22). Backs the User Progress / Session History screen (§7.2 #16).

**Query params:** `limit` (int, default 10, max 50) — number of recent sessions included.

**Success — `200`:**

```json
{
  "success": true,
  "data": {
    "skillProfile": {
      "dimensions": {
        "accuracy": 68, "evidence_arguments": 61, "project_understanding": 74,
        "clarity": 70, "objection_handling": 55, "delivery": 60
      },
      "updatedAt": "ISO"
    },
    "sessions": { "total": 6, "finished": 5, "inProgress": 1 },
    "retestProgress": [
      { "issueId": "uuid", "attempts": 2, "improved": true, "lastAt": "ISO" }
    ],
    "recentSessions": [ /* SessionSummaryDTO[] */ ],
    "trend": [ { "date": "ISO", "readinessScore": 64 }, { "date": "ISO", "readinessScore": 72 } ]
  },
  "error": null, "meta": null
}
```

- Dimension names mirror the six evaluation dimensions (§5.4); weights are configuration, not returned here.
- `trend` uses actual finished-session scores only (§8.2, §15.4).

---

## 10. Settings — 2 endpoints (OQ-4)

> **Grounding:** `cahier_charge.md` §12 does not enumerate settings routes, but the Settings screen (§7.2 #17), the language requirement (§7.3), the audio setting (§13: audio never autoplays "unless the user chooses it or explicitly enables a setting"), and upload-limit display (§10.1) require them. Minimal contract, pending confirmation (OQ-4).

### 10.1 ⚙️ GET /api/users/me/settings

**Auth:** Bearer · **Async:** no

**Success — `200`:**

```json
{
  "success": true,
  "data": {
    "language": "ar | fr | en",
    "audioAutoplay": false,
    "audioEnabled": false
  },
  "error": null, "meta": null
}
```

- `audioEnabled` reflects whether the voice round is available (provider verified and activated — §13, OQ-7); read-only for users.

### 10.2 ⚙️ PUT /api/users/me/settings

**Auth:** Bearer · **Async:** no

**Request body (all optional):**

```json
{ "language": "ar | fr | en", "audioAutoplay": false }
```

**Success — `200`:** updated Settings DTO. (`audioEnabled` cannot be set by the client → `400 VALIDATION_ERROR` if attempted.)

---

## 11. Config — 1 endpoint

### 11.1 ⚙️ GET /api/config/limits

**Auth:** Public · **Async:** no

Serve the configured limits so the UI can **show them before upload** (§10.1).

**Success — `200`:**

```json
{
  "success": true,
  "data": {
    "maxFileSizeMB": 20,
    "maxDocumentPages": 200,
    "maxQuestionsPerSession": 15,
    "allowedFileTypes": ["application/pdf", "application/vnd.openxmlformats-officedocument.presentationml.presentation", "text/plain"],
    "questionCountOptions": [5, 10, 15],
    "defaultQuestionCount": 10,
    "voiceEnabled": false
  },
  "error": null, "meta": null
}
```

Values mirror server configuration (§19) and are adjusted after hosting/cost testing (OQ-8).

---

## 12. Business Operations & State Machines

### 12.1 Project processing status

```
received ──► extracting ──► analyzed ──► map_building ──► map_ready
                ▲                             ▲               │
                │                             └─── rebuild ───┘
                │                                             │
                │                    map_ready ──► testing ──► map_ready
                └── forceRerun (from analyzed/map_ready)
any in-flight ──► failed (with clear processingError)
```

- Values match `ProcessingStatus` in Appendix B (`received, extracting, analyzed, map_building, map_ready, testing, failed`) and Phase 3 D-2.
- `failed` always carries a user-safe `processingError` message (§15.5).
- `map_ready` set after §4.1 completes; a rebuild transitions through `map_building` back to `map_ready` and bumps the revision; a stress test transitions `map_ready → testing → map_ready`.

### 12.2 Session status

```
created ──POST /start──► in_progress ──POST /finish──► finished
   │                          │
   └────────── POST /finish ──┴──► finished
```

Invalid transitions → `409 INVALID_STATE`.

### 12.3 Issue (gap) remediation status (§6)

```
open ──► in_progress ──► provisionally_resolved ──► resolved
  │            │                  │
  │            └──────────────────┴──► needs_external_verification ──► (stays until external basis)
  └── (record action) ──► in_progress
```

- Transitions happen only through `POST /api/issues/:id/remediation` review logic — there is **no** direct "set status" endpoint (prevents declaring resolution without basis, §6).
- `resolved` requires visible basis + explained rationale; a promise is never sufficient.

### 12.4 Stress test status

`planned → running → completed | failed` — results always retain targeted items, inputs, confidence, rationale, missing information, and next status (§4.2).

### 12.5 Dedupe matrix (§1.9)

| Operation | In-flight guard | Idempotency |
|---|---|---|
| `POST .../analyze` | `409 OPERATION_IN_PROGRESS` | repeat after completion → `200` existing result (unless `forceRerun`) |
| `POST .../integrity-map` | same | `mode=create` on existing map → `409 INVALID_STATE` |
| `POST .../stress-test` | same | new run allowed after previous completes (each run is a distinct record) |
| `POST .../start` | session state | already started → `409 INVALID_STATE` |
| `POST .../finish` | session state | already finished → `200` existing report |

---

## 13. Serving Actual Content Types

How each real-content category (spec §3–§8; `Ressources.md` per tasks.md) reaches the client through this API:

| Content type | Served by | Where it lands in the contract |
|---|---|---|
| **Project documents** (extracted text, excerpts) | `GET /api/projects/:id` | `analysis` block; full corrected text via project DTO |
| **Page/slide references & source links** | map + reports endpoints | `SourceRef` objects (Appendix A.7) on items, questions, evaluations, reports — never fabricated (§3.3) |
| **Claims / evidence / assumptions / risks / dependencies / contradictions / unknowns** | `GET .../integrity-map` | `MapItemDTO[]` with epistemic status, confidence, importance, rationale |
| **Conditions / sufficiency of evidence** | map + issues | `sufficiencyNote` on links, `unsupported` status, issue descriptions |
| **Stress tests (selection + results)** | `POST .../stress-test`, `GET .../stress-tests`, `GET .../issues` | `StressTestDTO` records (`selectionRationale`, `result`, `confidence`, `missingInformation`) + ranked `IssueDTO[]` |
| **Test questions** | `/start`, `/next` | `QuestionDTO` — targeted item, test type, panel role (rationale shown in feedback) |
| **Decisions (follow-up / counter-scenario / …)** | `/next` | `decision` enum in response |
| **Expert messages / rationale** | `/answer`, reports | `EvaluationDTO.rationale`, report `recommendedActions`, `reviewReason` |
| **Remediation history** | `POST /issues/:id/remediation`, `GET .../issues` | `RemediationActionDTO` + issue status + `remediations` history |
| **Reports** | §8 endpoints | `IntegrityReportDTO`, `ReadinessReportDTO` — separate, never mixed |

> The actual *values* (specific services, documents, links, question texts, decisions, expert messages) come from `Ressources.md` (OQ-1) — this contract defines only their transport and shape.

---

## Appendix A — Shared DTOs

### A.1 Project

```json
{
  "id": "uuid",
  "userId": "uuid (owner — always the caller)",
  "title": "string",
  "description": "string | null",
  "sourceType": "text | file",
  "fileType": "pdf | pptx | txt | null",
  "originalFileName": "string | null (display only)",
  "processingStatus": "ProcessingStatus",
  "processingError": "string | null",
  "hasExtractedText": true,
  "language": "ar | fr | en | null",
  "createdAt": "ISO",
  "updatedAt": "ISO"
}
```

> `extracted_text` and `analysis_json` are **not** returned raw in list responses (`GET /api/projects`); `extractedText` and `analysis.excerpts` are returned in `GET /api/projects/:id` for Screen #6 review.

### A.2 MapItem (union by `type`)

```json
{
  "id": "uuid",
  "projectId": "uuid",
  "type": "claim | evidence | assumption | risk_constraint | dependency | contradiction | unknown",
  "text": "string",
  "epistemicStatus": "EpistemicStatus",
  "confidence": 0.0,
  "importance": 1,
  "classificationRationale": "string",
  "sourceRefs": [ /* SourceRef[] */ ],
  "claimType": "problem | solution | audience | outcome | figure | market | technical | impact | feasibility | null",
  "evidenceType": "string | null",
  "sufficiency": "sufficient | insufficient | unknown | null",
  "relatedItems": [ { "type": "…", "id": "uuid", "relation": "…" } ],
  "createdAt": "ISO",
  "updatedAt": "ISO"
}
```

- `confidence` is an automated estimate — clients must label it as such (§9.3).
- Contradiction items carry `bothSides`: `[{sideA refs}, {sideB refs}]` when available (§9.3 rule 5).

### A.3 ProjectSummary (list view)

`{ id, title, processingStatus, fileType, createdAt, updatedAt, issueCount, sessionCount, mapReady: bool }`

### A.4 StressTest

```json
{
  "id": "uuid",
  "projectId": "uuid",
  "sessionId": "uuid | null",
  "issueId": "uuid | null",
  "testType": "TestType (Appendix B)",
  "selectionRationale": "string — why this test was chosen (§4.1)",
  "targetedItems": [ { "type": "…", "id": "uuid" } ],
  "hypothesis": "string",
  "sourceInputs": [ "string" ],
  "result": "string",
  "confidence": 0.0,
  "resultRationale": "string",
  "missingInformation": [ "string" ],
  "requiresExternalVerification": false,
  "nextStatus": "string",
  "status": "planned | running | completed | failed",
  "createdAt": "ISO"
}
```

### A.5 Issue

```json
{
  "id": "uuid",
  "projectId": "uuid",
  "issueType": "gap | risk | contradiction | unknown | unsupported_claim",
  "description": "string",
  "severity": "low | medium | high | critical",
  "confidence": 0.0,
  "relatedItemIds": [ { "type": "…", "id": "uuid" } ],
  "status": "RemediationStatus (Appendix B)",
  "recommendedAction": "string",
  "remediationCount": 2,
  "lastReviewReason": "string | null",
  "remediations": [ /* RemediationActionDTO[] — ordered newest first; included when includeHistory=true (default) */ ],
  "timestamps": { "createdAt": "ISO", "updatedAt": "ISO" }
}
```

### A.6 RemediationAction

```json
{
  "id": "uuid",
  "projectId": "uuid",
  "issueId": "uuid",
  "userAction": "string",
  "submittedEvidenceRefs": [ /* SourceRef[] */ ],
  "reviewStatus": "pending | accepted | rejected",
  "reviewReason": "string | null",
  "reviewedAt": "ISO | null",
  "affectedItemIds": [ { "type": "…", "id": "uuid" } ],
  "createdAt": "ISO",
  "updatedAt": "ISO"
}
```

### A.7 SourceRef

```json
{
  "kind": "page | slide | excerpt | text_location | url | user_added",
  "page": 7,
  "slide": null,
  "excerptId": "string | null",
  "excerpt": "string — short quoted text | null",
  "textOffset": null,
  "url": "string | null — only if present in the document",
  "note": "string | null"
}
```

**Rule:** every field is `null` unless actually known (§3.3: "The system must not invent a page number or source").

### A.8 Session

```json
{
  "id": "uuid",
  "projectId": "uuid",
  "context": "SessionContext",
  "difficulty": "Difficulty",
  "language": "ar | fr | en",
  "questionCount": 10,
  "trainingMode": "TrainingMode",
  "panelRoles": ["technical_expert", "decision_maker", "strategic_critic"],
  "status": "created | in_progress | finished",
  "startedAt": "ISO | null",
  "finishedAt": "ISO | null",
  "readinessScore": "number | null",
  "createdAt": "ISO"
}
```

### A.9 Question

```json
{
  "id": "uuid",
  "sessionId": "uuid",
  "index": 1,
  "total": 10,
  "panelRole": "technical_expert | decision_maker | strategic_critic",
  "questionText": "string — always returned as text, even when TTS is used (§13)",
  "testType": "TestType | null",
  "targetedItem": { "type": "…", "id": "uuid", "summary": "string" },
  "sourceRefs": [ /* SourceRef[] */ ],
  "audio": {
    "available": false,
    "url": "string | null — short-lived signed URL, requires explicit user action to play (§13)"
  }
}
```

> `selectionRationale`, `skillOrEvidenceAssessed`, and `strongAnswerIndicators` are stored server-side (§5.3) and returned **in the evaluation feedback**, not in the question payload (they would give the answer away).

### A.10 Answer

```json
{
  "id": "uuid",
  "questionId": "uuid",
  "sessionId": "uuid",
  "answerText": "string",
  "modality": "text | voice",
  "audioAnswerId": "uuid | null",
  "transcriptCorrected": false,
  "createdAt": "ISO"
}
```

### A.11 Evaluation

```json
{
  "id": "uuid",
  "answerId": "uuid",
  "scores": {
    "accuracy": 70, "evidence_arguments": 60, "project_understanding": 75,
    "clarity": 80, "objection_handling": 55, "delivery": 65
  },
  "weights": { "accuracy": 0.25, "evidence_arguments": 0.20, "project_understanding": 0.20, "clarity": 0.15, "objection_handling": 0.10, "delivery": 0.10 },
  "overallEstimate": 68,
  "quality": "supported | partially_supported | generic | unaddressed",
  "rationale": "string — why this grade, linked to project content and prior answers",
  "selectionRationale": "string — why this question was asked (§5.3)",
  "skillOrEvidenceAssessed": "string — skill or evidence targeted by the question (§5.3)",
  "strongAnswerIndicators": [ "string" ],
  "missingEvidence": [ "string" ],
  "potentialContradictions": [ { "description": "…", "refs": [ /* SourceRef[] */ ] } ],
  "unknownsAcknowledged": true,
  "references": [ /* SourceRef[] */ ],
  "createdAt": "ISO"
}
```

- `delivery` score is `null` when delivery evaluation is not enabled by a verified service (§5.4).
- `overallEstimate` is explicitly an estimate (§9.3).

### A.12 IntegrityReport

```json
{
  "projectId": "uuid",
  "generatedAt": "ISO",
  "projectSummary": "string",
  "analyzedItemsCount": 42,
  "claims": { "supported": 8, "unsupportedByMaterials": 6 },
  "importantAssumptions": [ { "text": "…", "importance": 4, "refs": [] } ],
  "risks": [ { "text": "…", "severity": "high" } ],
  "confirmedContradictions": [ { "description": "…", "refs": [] } ],
  "potentialContradictions": [ { "description": "…", "refs": [] } ],
  "unknowns": [ { "text": "…" } ],
  "stressTestResults": [ { "testType": "…", "result": "…", "confidence": 0.0, "missingInformation": [] } ],
  "priorityGaps": [ { "issueId": "uuid", "description": "…", "severity": "critical" } ],
  "recommendedActions": [ { "issueId": "uuid", "action": "…" } ],
  "addressed": [ { "issueId": "uuid", "basis": "…" } ],
  "needsFurtherVerification": [ { "issueId": "uuid", "reason": "…" } ],
  "wordingNote": "distinguishes file content vs inference vs user-added information (§8.1)"
}
```

**No readiness/person score appears in this report (§8.2).**

### A.13 ReadinessReport

```json
{
  "sessionId": "uuid",
  "projectId": "uuid",
  "generatedAt": "ISO",
  "readinessScoreEstimate": 72,
  "dimensions": { "accuracy": 70, "evidence_arguments": 60, "project_understanding": 75, "clarity": 80, "objection_handling": 55, "delivery": 65 },
  "answerQuality": "string",
  "strengths": [ "string" ],
  "weaknesses": [ "string" ],
  "struggledQuestions": [ { "questionId": "uuid", "questionText": "…", "reason": "…" } ],
  "unknownsHandling": "string — ability to acknowledge unknowns and identify what needs verification (§8.2)",
  "progressAfterRetest": [ { "issueId": "uuid", "before": 55, "after": 70 } ],
  "suggestedTrainingPlan": [ { "focus": "…", "action": "…" } ],
  "dataNote": "actual user data only; unverified items identified; no hypothetical data (§8.2, §15.4)"
}
```

- `dimensions.delivery` is `number | null` (null when spoken delivery evaluation is not enabled by a verified service — §5.4).
- **No project-integrity score appears in this report (§8.2).**

### A.14 ChangeRecord (embedded in revisions)

```json
{
  "revisionNumber": 4,
  "changeSummary": "string",
  "sourceType": "ai_build | user_correction | user_clarification | session_update | remediation",
  "changedBy": "user | system",
  "changedAt": "ISO"
}
```

### A.15 SessionSummary (embedded in `GET /api/projects/:id` & `GET /api/users/me/progress`)

```json
{
  "id": "uuid",
  "projectId": "uuid",
  "context": "SessionContext",
  "difficulty": "Difficulty",
  "status": "created | in_progress | finished",
  "questionCount": 10,
  "answeredCount": 10,
  "readinessScore": 72,
  "createdAt": "ISO",
  "finishedAt": "ISO | null"
}
```

- `readinessScore` is `null` until `status = finished`.

---

## Appendix B — Enums

| Enum | Values | Source |
|---|---|---|
| `ProcessingStatus` | `received, extracting, analyzed, map_building, map_ready, testing, failed` | contract (§1.9, OQ-9) |
| `ItemType` | `claim, evidence, assumption, risk_constraint, dependency, contradiction, unknown` | §3.1 |
| `EpistemicStatus` | `documented, user_asserted, inferred, unsupported, contradicted, unknown` | §3.2 |
| `RemediationStatus` | `open, in_progress, provisionally_resolved, needs_external_verification, resolved` | §6 |
| `TestType` | `evidence_challenge, assumption_challenge, what_if_challenge, dependency_challenge, alternative_challenge, consistency_challenge, execution_challenge, counter_scenario` | §4.1 |
| `SessionContext` | `hackathon, graduation_project, investor, manager_official, research_study, custom` *(registry — extensible, P12)* | §2.3 |
| `Difficulty` | `beginner, intermediate, advanced, very_difficult` | §2.3 |
| `TrainingMode` | `critique_after_each_answer, continuous_simulation_then_review` | §2.3 |
| `PanelRole` | `technical_expert, decision_maker, strategic_critic` | §5.2 |
| `SessionStatus` | `created, in_progress, finished` | contract (§12.2) |
| `IssueType` | `gap, risk, contradiction, unknown, unsupported_claim` | contract (maps to §3.1 item types / §11.1 `issue_type`) |
| `Severity` | `low, medium, high, critical` | contract (gap ranking, §16) |
| `AnswerQuality` | `supported, partially_supported, generic, unaddressed` | §15.3 |
| `FollowUpDecision` | `follow_up, request_evidence, clarification, counter_scenario, next_topic, session_complete` | §5.1 step 7 |

---

## Appendix C — Error Codes

Full table in §1.6. Mapping rules:

- Never return provider raw errors, prompts, or stack traces.
- `PROVIDER_UNAVAILABLE` / `PROVIDER_QUOTA_EXCEEDED` responses MUST include a user-displayable message (§10.1, §15.5).
- `EXTRACTION_FAILED` MUST state that the file could not be read — never invent or guess content (§2.2).
- Validation errors always include `error.fields` with per-field reasons (Zod).

---

## Appendix D — Open Questions & Deferred Items

| ID | Item | Status |
|---|---|---|
| **OQ-1** | `Ressources.md` (actual content source) missing — contract defines transport only, no content values invented | Blocking Phase 4 content mapping; not blocking Phase 2 |
| **OQ-3** | `/sessions/:id/report` vs `/sessions/:id/readiness-report` — resolved here as alias (both valid for MVP) | Resolved-in-contract; confirm in implementation |
| **OQ-4** | Settings endpoints not in §12 — added minimally, grounded in §13/§7.3/§10.1 | Confirm with spec owner |
| **OQ-7** | Audio formats + STT behavior depend on the selected provider | Finalize with provider selection (§18.2.3) |
| **OQ-8** | Base URL domain, final limits | Phase 5 |
| **OQ-9** | Sync vs async per operation; exact `processing_status` persistence values | Phase 3 |
| **Legacy** | §12 states "preserves existing project and session endpoints" — the pre-existing endpoint set is not enumerated in the spec | At implementation, merge any legacy routes that map to these operations; do not invent new behavior for them |
| **Deferred** | Search/sort beyond documented whitelists, webhooks, realtime push, public sharing, rankings | Out of MVP scope (§1.5) |

---

**End of Phase 2 deliverable.** 26 endpoints, fully aligned with `new files/architecture.md` (module boundaries §7, flows §11, security §15, async guarantees §16) and with `cahier_charge.md` §12.
