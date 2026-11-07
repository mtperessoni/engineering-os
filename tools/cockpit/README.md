# Cockpit: map for changing the code

Load this when you change anything under `tools/cockpit/`. What the cockpit must do is in the PRD, [changes/010-orchestrator-cockpit/prd.md](../../changes/010-orchestrator-cockpit/prd.md) (requirement IDs `CKP-…`); this file says where the code for it lives and which pattern to copy. The restructuring in progress is [plan 014](../../changes/014-cockpit-maintainability/plan.md): where this map says "until plan 014 slice N", the old place still holds the code.

## Files

| File | Owns | Touches |
|---|---|---|
| `contract.mjs` | the shape of the snapshot, sessions, runs, subjects, alerts (JSDoc types only) | nothing |
| `model.mjs` | the read model: stores → one snapshot, with alerts (`alertsOf`, `LIMITS`) | files, read-only |
| `analytics.mjs` | cost, efficiency and reasons over a snapshot (`ANALYTICS` thresholds) | nothing |
| `progress.mjs` | a task's state, milestones and story (plan 013) | nothing |
| `serve.mjs` | `127.0.0.1` server: the API, the events stream, the page's files (`pageFile`) | files, read-only |
| `shared/time.mjs`, `format.mjs`, `vocab.mjs` | helpers and words used by both the server and the page | nothing |
| `shared/orchestrate.mjs` | open sessions by topic: each one's light (question, decision, report, busy, seen, dormant, ended), the order, the counts (plan 016) | nothing |
| `web/index.html`, `app.css`, `app.js` | the page (until plan 014 slices 2 and 3 split them into `web/js/` and `web/css/`) | the DOM |
| `web/js/html.js` | `html```: markup that escapes every value by default | nothing |

The URL space mirrors this folder: `/web/<path>` and `/shared/<path>` serve page files (`.html`, `.css`, `.js`, `.mjs`, never a test), so a page module imports `../../shared/format.mjs` and the same import works in `node:test`. `/` and `/app.css`, `/app.js` stay until `index.html` moves to the new paths.

## Rules

1. Read-only and local (CKP-PRIN-01, 03); no dependency and no build step (CKP-PRIN-05): Node's standard library, plain ES modules, inline SVG.
2. One home per rule. A word or a state rule (closed, waiting, a status label, a playbook name, a text file type) lives in `shared/vocab.mjs`; a number or a time format in `shared/format.mjs` and `shared/time.mjs`. Until plan 014 slice 2, `web/app.js` still has its own copies: change both.
3. Markup is built with `html``…``: a value is escaped unless it is markup itself; attributes are always double-quoted; `raw()` only for a constant of the page, never for a store value. Until plan 014 slice 3, `app.js` escapes by hand with `esc()`: every interpolated store value must go through it.
4. A decision about the data (a state, a lane, an outcome) is computed in the model or a pure module with a test; the page turns it into words and markup.
5. Pure modules take what they need as arguments (`now` included) and are tested offline with `node:test`, tests first, a per-test timeout (R-TEST-01).
6. Comments say what and why. History (which slice, which review) goes to the plan's log, not into the code.

## Recipes

**Add a field from a store to the page.** Read it in `model.mjs` where its record is built (`sessionRecordBase` for a session, `readRun` for a run, `subjectOfKey` and the loops after it for a subject), coerced to its type (`num`, `str`, `arr`, `isoOf`). Add it to `contract.mjs`. If it is heavy or private, keep it out of `lite()` in `serve.mjs` and read it from `/api/session` or `/api/run`. Test it in `model.test.mjs` against the fixture Vault.

**Add a word**: a status, kind, playbook, tool phrase or text file type. Add one entry to `shared/vocab.mjs` (and, until plan 014 slice 2, to the same table in `web/app.js`).

**Add an alert.** A threshold in `LIMITS` and a rule in `alertsOf` (`model.mjs`) that yields `{id: 'ALR-…', severity, title, project, subject, run|session, since}` with a sentence for the owner; add the id to `Alert` in `contract.mjs`; test in `model.test.mjs`.

**Add an analytics reason.** A threshold in `ANALYTICS` and a rule in `sessionDrivers` or, for a task, in the task rows of `analyticsOf` (`analytics.mjs`), always with the number behind it as `evidence`; its explanation in `ANA_DRIVERS` (`web/app.js`); test in `analytics.test.mjs`.

**Add a view or a card** (until plan 014 slice 2, in `web/app.js`): a function that returns markup from `S.snap`, using `card()`, `kpi()`, `pill()`, `pageOf()` for paging and `reveal()` for detail on request (CKP-PRIN-06); a route in `render()` and, for a view, a link in `rail()`.

## Check a change

```
node --test "tools/cockpit/**/*.test.mjs"
node tools/cockpit/serve.mjs --port 4317     # an agent runs it hidden (R-OPS-03) and stops it by PID (R-OPS-01)
```

Then look at the changed screen at 1440 px and 390 px, light and dark: no horizontal scroll, no console error.
