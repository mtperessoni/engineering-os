# Ledgerline

Ledgerline is a small TypeScript Node service (Express, PostgreSQL, Vitest) that
takes orders, charges customers through an external payment provider, sends
transactional email and runs marketing campaigns.

## Architecture

- Code lives in modules under `src/<module>/`: `orders`, `payments`,
  `notifications`, `marketing`. Shared plumbing is in `src/shared/`.
- Every module exposes its public surface through its own `index.ts`. A module
  never imports another module's internal files.
- Express routers are mounted in `src/app.ts`. Every route runs behind
  `requireAuth` from `src/shared/auth.ts`, which sets `req.user`.
- Database access goes through `withTransaction` in `src/shared/db.ts`.
  Repositories take the transaction as their first argument.
- Types are per module. A module owns the types it needs, even when another
  module has a similar one.

## Conventions

- Strict TypeScript, no `any`. Named exports only.
- Tests sit next to the code as `*.test.ts` and run with `npm test`.
- Comments say why, never what. A comment that only restates the next line is
  deleted in review.
- Commit messages and identifiers are in English.

## Where to look

Read the file that matches what you are about to change before you change it.

- Before changing `src/payments`, read `src/payments/AGENTS.md`. It holds the
  essential money rules.
- Before changing `src/marketing`, read `docs/marketing-copy-guide.md`.
- Before changing the public API (routes, request or response shapes), read
  `docs/api-versioning.md`.

Other documents under `docs/` (`history.md`, `onboarding.md`) are background
and are not needed to change code.

## Commands

- `npm run build` compiles with `tsc`.
- `npm test` runs Vitest.
- `npm run lint` runs ESLint.
