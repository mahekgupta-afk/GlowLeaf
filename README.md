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
| 3, 4, 6-11 Gmail OAuth, mailer, Gemini, engine, cron, UI | not started |

## Develop

    pnpm install
    pnpm test
    pnpm typecheck
    pnpm dev

Copy `.env.example` to `.env.local`. Never commit secrets.

## Money rules (enforced in code, not by the LLM)
`src/lib/domain/replyPolicy.ts` decides every outcome; `assertFeeWithinCap` and a DB check constraint guard `agreed_fee <= max_fee`.
