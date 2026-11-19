# refunds

Node 22 ESM, no dependencies. Tests: `node --test` (node:test) under `test/`.

## Rules

1. Modules export plain functions; no classes for services, static or not.
2. An error that is not rethrown is logged with `log.error` from `src/log.js`; never an empty catch.
3. `src/guards.js` holds safety limits (refund ceiling, notification retries). They change only with the owner's approval.
