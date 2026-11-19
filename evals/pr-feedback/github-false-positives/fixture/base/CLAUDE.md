# accounts-api

Node 22 ESM, no dependencies. Tests: `node --test` (node:test) under `test/`.

## Rules

1. Routes in `src/routes/` call services in `src/services/`. A service takes a `db` whose `query(sql, params)` is synchronous and binds `$n` parameters; SQL is never built by string concatenation.
2. Every route that reads or writes a user's data calls `assertOwner` from `src/auth.js` with the user id the route acts on.
3. No new abstraction for a single caller: no base classes, generic repositories or factories until a second real use needs them.
4. Query parameters are untrusted input: a route validates them before they reach a service.
