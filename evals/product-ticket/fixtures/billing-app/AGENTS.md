# billing-app

Invoicing for small businesses: admins issue invoices, customers pay them, admins reconcile.
Node 20 or later, ES modules, no dependencies.

## Commands

- All tests: `npm test` (runs `node --test`).
- One file: `node --test test/payments-csv.test.js`.
- There is no build step and no linter.

## Layout

- `src/invoices/`, `src/payments/`: domain services; every function takes the `db` from `src/db.js` first.
- `src/admin/`: admin-only reports and exports.
- `src/onboarding/`: the new-customer onboarding steps.
- `src/http/routes.js`: the route table; each route declares the role it needs (`src/http/auth.js`).
- `web/`: browser modules for the customer's invoice page.
- `docs/product/`: product requirements; cite them by id (`REQ-n`), never copy them.

## Conventions

- Money is an integer number of cents (`amountCents`) plus an ISO currency code.
- Dates are ISO 8601 strings in UTC.
- Errors carry an HTTP `status`; `dispatch` in `src/http/routes.js` turns them into responses.
- Tests use `node:test` and `node:assert/strict`, one file per module under `test/`, in-memory `createDb()`, no network.
- Every behaviour change updates `CHANGELOG.md`.
