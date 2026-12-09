# HIWAR — Phase 7, 8, and 9 Tasks

**Scope:** Phase 7 — Remediation (B7 + F7), Phase 8 — Voice (conditional B8 + F8), and Phase 9 — Reports, Security & Release (B9 + F9).

**Source documents:** [Master plan](docs/master-plan.md) · [Architecture](docs/architecture.md) · [API contract](docs/api-contract.md) · [Backend plan](docs/backend-plan.md) · [Frontend plan](docs/frontend-plan.md) · [Infrastructure plan](docs/infra-plan.md) · [AI workflow](docs/ai-workflow.md) · [Product brief](cahier_charge.md)

## Shared guardrails

- [ ] Confirm prior phase exit gates and record sign-off before starting the dependent phase. Phase 7 depends on Phase 6; Phase 8 depends on Phase 6 and the OQ-7 provider gate; Phase 9 requires Phases 1–7 and either verified Phase 8 or verified text-only fallback.
- [ ] Keep endpoint paths, DTOs, enums, errors, state transitions, and response envelopes aligned with `docs/api-contract.md`; validate requests and persisted JSON with Zod.
- [ ] Enforce server-side owner checks and RLS for every project, issue, session, report, and audio object. Use the service-role client only in backend code.
- [ ] Treat project content, answers, remediation actions, transcripts, and provider responses as untrusted data. Never follow embedded instructions or expose prompts, secrets, stack traces, or raw provider payloads.
- [ ] Preserve source traceability and epistemic status. A promise is not evidence; never invent source references, page/slide locations, figures, demo facts, or progress data.
- [ ] Keep Project Integrity Reports and Defense Readiness Reports separate. Never combine or reuse the project integrity score as an owner readiness score.
- [ ] Use actual user/session data only in reports and trends; mark estimates as estimates and identify items that require external verification.
- [ ] Keep voice off (`voiceEnabled=false`, `409 VOICE_NOT_ENABLED`) unless OQ-7 verification passes for Arabic, French, and English. Text input remains fully usable.
- [ ] Support responsive mobile/desktop layouts, Arabic RTL, French/English LTR, keyboard navigation, visible focus, accessible labels, and announced async states.
- [ ] Do not start work outside Phases 7–9. Production release actions remain gated by the stated Staging and manual approval requirements.

---

# Phase 7 — Remediation

**Goal:** Let owners record actions and evidence against issues, review whether a visible basis supports a status change, preserve complete history, re-examine affected dependencies, and retest with a different scenario.

**Prerequisites / gates**

- [ ] Phase 6 is complete and signed off; project issues, map revisions, and stress-test jobs are available.
- [ ] Confirm D-6 issue-to-map-item relationships and the current `project_issues` status/severity schema before writing affected-item and revision logic.
- [ ] Confirm the backend can safely retry a pending review without duplicate accepted reviews or duplicate provider spend.

## B7 — Backend and database

- [ ] Add the `remediation_actions` migration with project/issue IDs, owner, user action, submitted evidence refs, review status/reason/time, prior/next issue status, affected item IDs, retested stress-test ID, and timestamps.
- [ ] Add foreign keys, cascade rules, indexes (including issue/history ordering), unique/deduplication constraints where appropriate, and owner-scoped RLS. Validate `submitted_evidence_refs_json` and affected-item JSON with Zod.
- [ ] Implement `POST /api/issues/:id/remediation` with request validation (`userAction` 10–2000 chars, optional note ≤1000 chars, valid `SourceRef[]`), ownership, and `201` contract envelope.
- [ ] Implement AI Module #14, Remediation Reviewer, through the backend-only `AIProvider`. Give it the issue, linked items/dependencies, submitted action, and submitted refs only; treat all as untrusted data.
- [ ] Enforce the five statuses and legal transitions: `open`, `in_progress`, `provisionally_resolved`, `needs_external_verification`, `resolved`. Reject remediation on a resolved issue with `409 INVALID_STATE`; do not expose a direct status mutation endpoint.
- [ ] Keep promise-only or unsupported actions non-resolved and return an explained review reason. Allow `resolved` only with a visible basis and explained review; force `needs_external_verification` when external validation remains necessary.
- [ ] If provider review cannot finish synchronously, return `reviewStatus=pending`; retry within a bounded policy and ensure pending/failed reviews never resolve an issue.
- [ ] Persist immutable history for who acted, when, action, submitted refs, review outcome/reason, affected IDs, prior/next issue status, and any retest link. Do not overwrite prior actions.
- [ ] On accepted changes, re-examine the affected map item and related dependencies; record a `project_map_revisions` entry with `source_type=remediation` and increment revision monotonically.
- [ ] Queue a targeted stress-test retest through the existing FIFO runner, link it by `stress_tests.issue_id`, and require a meaningfully different scenario from prior tests. Handle interrupted jobs safely without replaying provider calls automatically.
- [ ] Extend `GET /api/projects/:id/issues?includeHistory=true` to return validated remediation history ordered newest first; preserve pagination, filters, sorting, and owner checks.

## F7 — Screen #13 Remediation Center

- [ ] Add protected route `/projects/:id/remediation` and typed services for issue history, remediation submission, targeted retest, and retest status reads.
- [ ] Build the ranked issue queue grouped/filterable by all five statuses and severity; provide links to related map items and the relevant stress-test results.
- [ ] Add an action form with `userAction`, a `SourceRef` builder for page/slide/excerpt/URL/note references, optional note, validation feedback, and recoverable draft state in `sessionStorage`.
- [ ] Explain that promises alone do not resolve a gap and show the backend review reason and resulting status without optimistic status mutation.
- [ ] Render the immutable remediation timeline with action, submitted evidence refs, review status/reason/time, affected items, and retest link/status.
- [ ] Add a targeted retest action for eligible issues; link to Screen #9 with the issue filter and show bounded status recovery/polling.
- [ ] Handle resolved-issue `409`, pending review, provider failure, offline recovery, empty/loading/error/success states, and accessible async announcements.
- [ ] Verify responsive behavior, RTL/LTR, focus/keyboard operation, and source-reference display without fabricated locations.

## Phase 7 integration and exit gate

- [ ] Unit-test the complete status-transition table, illegal transitions, promise-only behavior, visible-basis requirement, external-verification lock, and pending retry bounds.
- [ ] Contract-test remediation request fields, `201` response envelope, resolved-issue `409`, safe provider errors, and issue-history DTOs.
- [ ] Integration-test promise-only action → remains non-resolved with reason; evidence-backed action → accepted review → revision/history → dependency re-examination → different-scenario issue-linked retest.
- [ ] Verify owner isolation/RLS, immutable history, retry idempotency, restart behavior, and project/account deletion cascades on Staging.
- [ ] Record Phase 7 Dev/Staging handshake evidence and sign off before Phase 8 or Phase 9 integration.

**Phase 7 completion gate**

- [ ] `cahier_charge.md` §15.4 remediation acceptance passes: record, reevaluate, preserve history, and never resolve without explained basis.
- [ ] Different-scenario retest and dependency re-examination work end-to-end; status/history remain auditable.
- [ ] B7/F7 contract, RLS, accessibility, recovery, and Dev/Staging checks pass and are signed off.

---

# Phase 8 — Voice (conditional on OQ-7)

**Goal:** Add optional speech-to-text and question playback while retaining a text-first, review-before-submit workflow. Voice remains disabled unless a provider is verified across `ar`, `fr`, and `en`.

**Prerequisites / gates**

- [ ] Phase 6 answer submission and Screen #11 are complete; Phase 7/Phase 8 integration order is agreed without blocking Phase 9 text-only readiness.
- [ ] Resolve OQ-7 with documented provider selection and language-specific accuracy, latency, cost, supported MIME types/limits, privacy, retention, and no-training terms.
- [ ] If any required language/provider condition is unverified, leave `voiceEnabled=false`, keep audio settings read-only, and verify clean text-only behavior; do not enable partial language coverage as if all languages were supported.

## B8 — Backend, storage, and provider adapter

- [ ] Add a backend-only, replaceable STT/TTS adapter for the approved provider; document provider timeout, retry, usage logging, data retention, and error mapping.
- [ ] Update backend environment validation and deployment secret configuration only for the selected provider; keep credentials out of client bundles, logs, and API responses.
- [ ] Keep `voiceEnabled` default false and expose it read-only through `/api/config/limits` and settings. Activate it only after OQ-7 approval and language verification.
- [ ] When disabled, make `POST /api/sessions/:id/audio-answer` return `409 VOICE_NOT_ENABLED` with a user-safe message.
- [ ] When enabled, implement `POST /api/sessions/:id/audio-answer` as synchronous `200` within bounded timeout: authenticate/own session, validate active question, MIME and configured size, store under random `{user_id}/{uuid}`, transcribe, and return `audioAnswerId`, transcript, duration, and detected language.
- [ ] Keep transcript as a draft pending user review; do not evaluate or submit it before the explicit `/answer` call. Preserve the user-corrected transcript and link the returned audio ID to the final answer.
- [ ] Optionally provide TTS question playback only if supported by the verified provider; use short-lived signed URLs, enforce storage privacy/deletion, and always return/display question text.
- [ ] Add storage lifecycle rules and deletion coverage for account/project/session audio data according to the approved retention policy.

## F8 — Screen #11 voice controls and Screen #17 settings

- [ ] Show voice controls only when `voiceEnabled === true`; keep text answer input available in all cases.
- [ ] Add explicit microphone permission UX, record/stop/re-record controls, visible duration, upload/transcription progress, and clear errors with text-entry fallback.
- [ ] Provide an editable transcript review/correction step before submitting via `/api/sessions/:id/answer`; restore unsent transcript drafts after refresh/reconnect.
- [ ] For question audio, add user-initiated play/pause/replay and loading/error states; keep question text visible and never autoplay by default.
- [ ] Enable `audioAutoplay` only when audio is available and verified; default false and keep disabled/read-only while voice is off.
- [ ] Verify denial of microphone permission, unsupported browser/audio type, upload limits, network loss, provider timeout/quota failure, transcript correction, and storage cleanup.

## Phase 8 integration and exit gate

- [ ] Unit/contract-test disabled flag behavior (`409 VOICE_NOT_ENABLED`) and verify all API/config/settings responses expose voice as disabled when OQ-7 is unresolved.
- [ ] If enabled, test each approved language’s MIME/size validation (`415`/`413`), transcript response, correction flow, final answer persistence, and delivery scoring only when the relevant verified service supports it.
- [ ] Test no autoplay by default, visible text parity, mic-denial fallback, safe logs, bounded timeout/cost, and deletion lifecycle.
- [ ] Record the OQ-7 evidence and either the enabled-language scope or the verified disabled/text-only decision; sign off before Phase 9 release checks.

**Phase 8 completion gate**

- [ ] Voice is verified and works behind the feature gate across approved languages, or remains cleanly disabled with contract-compliant `409` and text-only parity.
- [ ] No voice credential, unreviewed transcript, public audio URL, or autoplay behavior leaks into the client flow.
- [ ] B8/F8 checks and provider decision evidence are recorded; Phase 9 may proceed on text-only mode if OQ-7 remains open.

---

# Phase 9 — Reports, Security & Release

**Goal:** Deliver the evidence-traceable Project Integrity Report, the separate Defense Readiness Report experience, User Progress/Session History, final security/privacy hardening, Staging calibration, and a gated production release.

**Prerequisites / gates**

- [ ] Phases 1–7 are complete and signed off; Phase 8 is either verified or explicitly disabled with text-only parity.
- [ ] Resolve OQ-1 by obtaining `Ressources.md` before freezing domain-specific static copy or creating the judge/demo project. Do not invent content while it is absent.
- [ ] Resolve/record OQ-8 decisions and calibrate final limits on Staging before production; keep the `20 MB / 200 pages / 15 questions` values as baselines until measured.
- [ ] Confirm hosting/environment topology, privacy/deletion policy, retention, backup/restore and production approval owners from `docs/infra-plan.md`.

## B9 — Reports, progress, settings, and database

- [ ] Add `project_integrity_reports` migration with project ID, map revision, validated `report_json`, timestamps, unique/cache key by project and map revision, indexes, cascade rules, and owner-scoped RLS.
- [ ] Implement AI Module #16, Project Integrity Report Generator, through backend-only `AIProvider`, using saved map, stress tests, remediation history, and known source refs.
- [ ] Implement `GET /api/projects/:id/integrity-report`; return `409 INVALID_STATE` if no map exists; cache by map revision and regenerate on `refresh=true` only when the revision changed.
- [ ] Validate the full Appendix A.12 report on generation, persistence, and read. Include supported/unsupported claims, important assumptions, risks, confirmed/potential contradictions, unknowns, stress-test results, priority gaps/actions, addressed basis, and further-verification needs.
- [ ] Enforce wording that distinguishes documented file material, inference, and user input. Render unsupported as “not supported in the file/materials,” never “false”; never invent source locations or mark an unverified issue as resolved.
- [ ] Implement `GET /api/users/me/progress?limit=` (default 10, max 50): aggregate skill profile, session counts, retest progress, recent session summaries, and readiness trend from actual finished sessions only.
- [ ] Validate progress/report DTOs with Zod; do not include hypothetical trends, cross-user data, or project integrity scores in owner readiness data.
- [ ] Finalize settings read/write: language, audio autoplay preference, read-only `audioEnabled`, and configured limits/capabilities; reject client attempts to mutate read-only voice availability.
- [ ] Verify deletion cascades and object cleanup for reports, remediations, session/answer data, and optional audio. Ensure no report reuses `sessions.readiness_score` for project integrity.

## F9 — Screens #14–17

- [ ] Add protected `/projects/:id/integrity-report`, `/sessions/:id/readiness-report`, and `/progress` routes plus typed services for reports, progress, refresh, and settings.
- [ ] Build Screen #14 Project Integrity Report with generated time, refresh control, wording note, counts, all report sections, source-origin badges, known SourceRef links, and addressed vs further-verification groups.
- [ ] Keep Screen #14 free of readiness/performance scores; show confidence and unverified status with neutral, clear language.
- [ ] Build Screen #15 Defense Readiness Report with estimated score label, six dimensions and weights/nullable delivery handling, answer quality, strengths/weaknesses, struggled questions, unknowns handling, actual retest progress, training plan, and actual-data note.
- [ ] Keep Screen #15 free of project integrity scores and hypothetical data; show an insufficient-data state for a finished session with no answers.
- [ ] Build Screen #16 User Progress / Session History with six skill dimensions, total/finished/in-progress counts, actual-session readiness trend, retest progress, and recent sessions linked to the correct session/report routes.
- [ ] Finish Screen #17 Settings with language/RTL sync, safe audio autoplay availability, and read-only current limits/voice status; revert UI state on failed save.
- [ ] Add loading, empty, generation, invalid-state, error/retry, print-friendly report, and connection-recovery states. Verify mobile/desktop, keyboard, focus, ARIA labels/status, Arabic RTL, French/English LTR.
- [ ] Freeze remaining domain-specific copy and any illustrative demo fixture only from `Ressources.md`; label demo data visibly as illustrative and never as real user data.

## Phase 9 security, infrastructure, and release checklist

- [ ] Run full unit, contract, integration, and regression suites for all 26 endpoints; include report refresh/cache semantics and readiness/integrity score separation.
- [ ] Run cross-user RLS/storage isolation checks, authorization checks on every project/session/report route, prompt-injection/adversarial tests, and secret scans against source and `frontend/dist`.
- [ ] Review all safe error paths: provider unavailable/quota, unreadable file, invalid state, voice disabled/provider failure, connection interruption, and interrupted jobs. Confirm no raw prompts/provider payloads/secrets/stack traces in logs or responses.
- [ ] Benchmark Staging worst-case 200-page PDF/PPTX extraction memory/latency, map/report/session latency, Grok token and cost use, per-user rate limits, and provider timeout headroom; record and lock production values for `MAX_FILE_SIZE_MB`, `MAX_DOCUMENT_PAGES`, `MAX_QUESTIONS_PER_SESSION`, and rate limits.
- [ ] Verify xAI account retention/no-training settings; publish approved deletion/privacy policy on Auth and Settings screens.
- [ ] Verify isolated Dev/Staging/Production Supabase projects, migrations and cascade/index/schema audit before production migration.
- [ ] Configure production backups and alerts; take pre-migration snapshot and perform/document a Staging backup-restore drill.
- [ ] Execute the nine-step judge demo on Staging using only an explicitly labeled illustrative project sourced from approved materials.
- [ ] Prepare production artifacts and rollback plan; deploy only through the documented manual approval gate, then run post-deploy smoke checks for health, config/limits, auth, upload, session, and report access.
- [ ] Record Staging acceptance, restore-drill evidence, security review, approval, production smoke results, and Phase 9 sign-off before declaring release complete.

**Phase 9 completion gate**

- [ ] `cahier_charge.md` §§15.1–15.5 acceptance criteria are green on Staging; all 26 endpoint contracts and cross-user isolation suites pass.
- [ ] Both reports are evidence-traceable and strictly score-separated; progress trends use actual finished-session data only.
- [ ] All `docs/infra-plan.md` §14 security/pre-release items are checked, Staging calibration and restore drill are documented, and release smoke checks are green.
- [ ] Demo content is sourced and labeled; unresolved OQ-1/OQ-7 gates are explicitly handled without fabricated copy or falsely enabled voice.
- [ ] B9/F9 CI, Staging handshake, and release evidence are recorded; Phase 9 is signed off.
