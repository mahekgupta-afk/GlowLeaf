# Glowleaf Creator Outreach

Upload a roster `.xlsx`; the app emails creators, negotiates within each creator's approved maximum, escalates
out-of-brief requests, and sends the manager one summary. Stack: Next.js on Vercel, Supabase, Gmail OAuth, Gemini.
Full design: `PROJECT_BUILD_PLAN.md`.

## Status

| Phase | State |
|-------|-------|
| 0 Scaffold, `/api/health` | done locally; not yet deployed |
| 1 Schema (`supabase/migrations/0001_init.sql`) | written, not yet applied to a project |
| 2 Excel parse and validation | done, unit-tested; sheet/column names are provisional until the owner's template arrives |
| 5 Fee policy, reply policy, timers (pure) | done, unit-tested |
| 3 Gmail OAuth, encrypted token, test send | done, verified against real Gmail |
| 4 Thread-aware send, read replies, quote stripping | done, verified with a real reply (our send plus creator reply on one thread, only the new text extracted). Replying *into* an existing thread from our side is unit-tested but not yet exercised live |
| 6 Gemini classification, safety nets, fee grounding | done. Live eval `pnpm eval`: 48/48 on `gemini-3.1-flash-lite` (one run). A model appearing in `pnpm models` is not necessarily callable: `gemini-2.5-*` is listed but returns 404 for new keys, and the larger flash models returned 503 under load. Probe with `scripts/probe-models.mjs` |
| 7-11 Engine, cron, UI, hardening | not started |

## Develop

    pnpm install
    pnpm test
    pnpm typecheck
    pnpm dev

Copy `.env.example` to `.env.local`. Never commit secrets.

## Money rules (enforced in code, not by the LLM)
`src/lib/domain/replyPolicy.ts` decides every outcome; `assertFeeWithinCap` and a DB check constraint guard `agreed_fee <= max_fee`.

## Deliverability note
A first email from a new sender can land in the recipient's Spam folder (seen in testing). Keep mail plain text,
with a clear `[INV-xxx]` subject and no links. A tester may need to press "Not spam" once.

## Deployment
- Hosting: Vercel, Git-integrated (`main` deploys to production). Database: Supabase. Mail: Gmail OAuth. Replies: Gemini.
- Production env vars are set in the Vercel project (see `.env.example` for names). Production timers are 15 min (reminder) and 20 min (no response).
- Google OAuth client must list the production callback `https://<host>/api/oauth/google/callback`; Supabase Auth must list `https://<host>/admin` as a redirect URL.
- Public pages: `/`, `/runs/<id>`, `/api/health`. Admin-only: `/admin`, Gmail connect, test routes. `POST /api/tick` needs `Authorization: Bearer $CRON_SECRET` or an admin session.
