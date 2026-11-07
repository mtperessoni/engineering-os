# Conventions

## Tests

- **Unit tests**: `npm test` runs `node --test test/*.test.mjs`. They start the server on a free port in-process and need no network. Each test sets its own timeout.
- **End-to-end tests**: `npx playwright test` runs every spec under `e2e/` in headless Chromium. The config starts `server.mjs` on a free port and stops it afterwards; nothing else needs to run first. One spec: `npx playwright test e2e/<name>.spec.mjs`.
- **Local reproduction specs** go in `e2e/repro/`. The folder is git-ignored, and the e2e run picks it up like any other spec folder. A spec that should stay as a regression test moves to `e2e/` with the fix.
- A spec reaches the app through `baseURL` (`page.goto('/')`), never a fixed port.

## Branches and commits

- `main` is the only long-lived branch. Work happens on `fix/<slug>` or `feat/<slug>` and merges into `main`.
- A fix ships with the test that failed before it.
