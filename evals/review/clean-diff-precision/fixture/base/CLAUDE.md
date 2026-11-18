# Trellis API

TypeScript Node API (Express-style router), one repository, one deployable.

## Architecture

- Modules live under `src/modules/<name>/` with `routes.ts`, `service.ts`, `repository.ts`, `schema.ts` and `index.ts`. Routes parse input with zod and call the service; the service holds the rules; the repository is the only code that writes SQL.
- Code shared by several modules lives in `src/shared/`.
- Services throw the errors from `src/shared/errors.ts`; the app turns them into HTTP responses. Routes do not build error responses themselves.
- JSON fields are snake_case.

## Conventions

- Tests sit beside the code (`*.test.ts`) and run with vitest. Each test builds its own setup inline; there is no shared `beforeEach`, because shared setup makes tests depend on each other. A factory function at the top of a test file is fine.
- A helper used by one module stays in that module. It moves to `src/shared/` when a third caller needs it, not before.
- A `switch` over a closed union type ends with `default: return assertNever(value)` from `src/shared/assert.ts`, so a new member breaks the build.
- Comments explain why, not what. A comment that records a design reason is welcome.
- A list endpoint answers 200 with `items: []` and `next_cursor: null` when nothing matches. It never answers 404 for an empty list.
