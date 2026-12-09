# HIWAR

Phase 1 monorepo foundation. The API is an Express modular monolith; the client is a React/Vite SPA. Supabase Auth, Postgres, and private Storage are used for identity and persistence.

## Local setup

1. Install Node.js 22 and npm.
2. Copy `.env.example` to `.env` and fill the 11 server values from `cahier_charge.md` §19. Leave the three `GROK_*` values empty until the OQ-5 approval gate is closed.
3. Copy `frontend/.env.example` to `frontend/.env.local` and set the Supabase URL and anon key. Set `VITE_USE_MOCKS=true` to use contract-shaped UI mocks.
4. Install packages with `npm ci` and start both apps using `npm run dev`.
5. The API listens on port 5000; Vite listens on port 5173.

## Database

Provision separate Supabase Development and Staging projects. Install the Supabase CLI, authenticate and link the local project, then apply migrations with `npm run db:migrate` from the linked environment. The initial migration creates `profiles`, `projects`, owner RLS policies, and the private `project-documents` bucket/policies. Never put a service-role key in frontend variables.

## Phase notes

- Sign-up and sign-in are handled by Supabase Auth; the API intentionally has no auth routes.
- The initial CORS allowlist is the local Vite origin. Set the deployment origin through reviewed configuration when a staging/production host is chosen.
- Rate limiting currently uses an in-process project creation window (10 creations per user per hour), a calibration starting point to revisit during staging.
- OQ-5 status and provider sources are in [docs/phase-1-provider-verification.md](docs/phase-1-provider-verification.md).
- No document extraction, OCR, AI analysis, or voice operation is enabled in this phase.
