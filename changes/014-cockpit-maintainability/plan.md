# Plan 014: cockpit maintainability, a codebase an agent can change by pattern

Status: done on 2026-11-07 at `5d46545` (sessions engineering-os-89, later -9c); approved the same day after an audit the owner asked for ("auditoria no cockpit … facilitar uso/alteração da IA e facilitar reproduzir padrões"; "Implemente" on the decision sheet, so D1 to D4 took their recommendations). The owner closed it: "pode mover para done". Size L: more than one slice, and it restructures code that two other plans are changing (Coordination), so each slice stops for the owner (R-DEL-02). Restructuring only: no behaviour change, no new feature (R-DEL-03).

## Goal

An agent asked to change the cockpit opens one map, finds the one small file that owns the thing, copies the pattern next to it, and cannot forget to escape a value or to keep the server and the page in step. Measured by: no file over ~350 lines, no line over 160 characters, no business rule written twice, every page module importable by `node:test`, and a recipe in the map for each common change.

## Audit (2026-11-07, read-only over `tools/cockpit/` at `f3f44ce`; counts measured, labelled confirmed)

| # | Finding | Evidence | Cost for an agent |
|---|---|---|---|
| A1 | The page is one 992-line module, 101 KB: 52 functions and 44 helpers, eight views, charts, events, routing and boot in one file | `web/app.js`; 63 lines over 300 characters, the longest 1,024 | It must read ~25k tokens to change one card; three sessions edited it on 2026-11-07 and one broke load order (`table` used before its definition, plan 010 log) |
| A2 | HTML is built by string templates with 261 manual `esc()` calls | `web/app.js` | Escaping is opt-in: one missed call is an injection of store text (CKP-NFR-05); a reviewer must check every interpolation |
| A3 | Business rules live in the page, beside the model's own copy | `sessionState` (dormant) vs `alertsOf`; the closed set `['done','partial','abandoned']` written 6 times in the page and once as `CLOSED` in the model; `laneOfRow`, `rowSays`, `storyOf` exist only in the page | A rule changed in one place drifts in the other; none of the page rules is tested |
| A4 | Helpers and vocabularies are copied across files | `ms` and `dayOf` in 3 files, `pct` in 2, `spell`/`dur` and `k`/`tok` as two formatters each; the text-file pattern in `serve.mjs`, `model.mjs` and `app.js`; playbook names in a regex (`model.mjs` legacy runs), `PLAYBOOK` and `SKILL_VERB` (`app.js`) | A new playbook or file type needs three edits; miss one and the page links to a file the server refuses |
| A5 | The page has no test | `tools/cockpit/*.test.mjs` cover model, analytics, server; `app.js` runs DOM code at import (`$('#details').addEventListener`, `load()`), so `node:test` cannot import it | Render bugs reach the browser; only a manual check at 1440/390 px catches them |
| A6 | The snapshot contract is implicit | Its shape is known only by reading `sessionRecordBase`, `readRun`, `buildSnapshot` and `lite()` in `serve.mjs` | Adding a field means tracing four functions in two files to learn whether the page will receive it |
| A7 | Events and routes are hand-wired chains | One click handler with a 15-attribute selector and an if/else chain; routes as an if/else in `render()` | Adding a filter button means editing the selector, the chain and the state, three places that must agree |
| A8 | Lookups by linear scan inside loops | 17 `subjects/runs/sessions/projects.find` calls, several per tile or row | Fine at 380 sessions, quadratic as the Vault grows; each view re-invents the lookup |
| A9 | `model.mjs` mixes six concerns in 975 lines | YAML reader, playbook phases, transcripts, session records, runs, snapshot assembly and alerts; `buildSnapshot` is ~200 lines; a vestigial `sessionRecord → sessionRecordWithRan → sessionRecordBase` chain | Hard to find where a field is born; a change to alerts loads transcript parsing into context |
| A10 | CSS is layered by history, not by component | Sections "v2", "slice 5", "slice 6", "ticket redesign"; 62 inline `style="…"` in `app.js`; dead rules (`.run-card`, `.meter`, `.agents-mini`, `th.sortable`, `.tabs`, `details.more`, `.chart text.lane`, `.g-3`); `.g-kpi` and `.card-head .right` defined twice | An agent cannot tell which rule styles a component, so it adds another inline style |
| A11 | Comments narrate history | "slice 5", "v2", "redesign", "(replaced by the redesign …)" in code; a `test.skip` kept for a removed behaviour (`model.test.mjs:319`) | History belongs in the plan log; in code it reads as a constraint that no longer holds |

Unrelated issues seen and left alone (R-SCOPE-03): a duplicated JSDoc line above `sessionAsks`; `spark` assumes exactly 12 buckets.

## Design

Constraints kept: CKP-PRIN-05 (no dependency, no build step: native ES modules served as files), CKP-PRIN-01/03 (read-only, local), the owner's preference for lean tooling (no framework, no generator, no new hook or skill).

```
tools/cockpit/
  README.md            map of the files and recipes (add a view, a card, a status, an alert, a store field)
  contract.mjs         JSDoc @typedef of the snapshot, session, run, subject, alert; the one place to learn the shape
  serve.mjs            serves web/** and shared/** from a whitelist of extensions, real path checked
  model.mjs            buildSnapshot only: assembles what the modules below return
  sources/             vault.mjs (subjects, digests, registry, projects, plans), transcripts.mjs (usageOf, askOf, live
                       digest), runs.mjs (readRun, sheets, phases, phaseSpans), flow-yaml.mjs
  records.mjs          session record, ranOf, relationOf, openLinks, the coercers
  alerts.mjs           alertsOf and LIMITS
  analytics.mjs        unchanged in place
  shared/              isomorphic, imported by the server and the page:
    time.mjs           ms, dayOf, minutesBetween, lastDays
    format.mjs         tok, dur, plural, pct, cut
    vocab.mjs          status sets (closed, waiting), labels and icons, kinds, playbook names, tool phrases, text files
  web/
    index.html  css/tokens.css  css/components.css  css/views.css
    js/main.js         boot: load, live connection, render loop
    js/html.js         html`…` tagged template: every value escaped unless it is itself html`` or raw()
    js/state.js        UI state, per-browser store, ACTIONS (data-action="name" data-arg="…")
    js/routes.js       ROUTES: [pattern, view] in one table
    js/derive.js       pure page rules: sessionState, laneOfRow, rowSays, storyOf, sessionAsks, index maps
    js/ui/*.js         card, kpi, pill, pager, reveal, chips, open button, status card
    js/charts/*.js     ring, spark, stacked bars, hbars, stepper, stage gantt, token split, heat
    js/views/*.js      now, work, alerts, project, ticket, session, tokens, analytics
```

Rules the map states, so a new piece follows them:

1. A view is a pure function `(snap, ui) → html`; it touches no `document`. Only `main.js` and `state.js` touch the DOM.
2. A view imports `ui/`, `charts/`, `derive.js`, `shared/`; never another view. `ui/` and `charts/` import only `html.js` and `shared/`.
3. A rule that decides something (closed, dormant, which lane) lives once: in `shared/vocab.mjs` or the model; the page renders it. Sentences for the owner stay in `derive.js`.
4. A new click: one entry in `ACTIONS`, one `data-action` in the markup.
5. A component's CSS class has the component's name; no inline style except a computed width or colour.
6. Comments say what and why; history goes to the plan log.

Plan 013's `progress.mjs` (pure, tested, one concern) already has the shape this plan asks for; its task state is where `laneOfRow` should end up (D9 of plan 013: one outcome, computed once).

## Slices

Each slice moves code by script (R-EDIT-01), keeps the behaviour, runs the cockpit tests plus a browser check at 1440 and 390 px, light and dark, and stops for the owner.

| # | Content | Files | Estimate |
|---|---|---|---|
| 1 | Foundation, no edit to `app.js` or `model.mjs`: `shared/` (time, format, vocab) and `web/js/html.js` with tests first (escaping by default, nested html, arrays); `serve.mjs` serves `web/**` and `shared/**` (whitelisted extensions, real path inside the root; tests first); `contract.mjs`; README with the map | ~10 | 90 min |
| 2 | Split `app.js` into `main`, `state`, `routes`, `derive`, `ui/`, `charts/`, `views/` by script; use `shared/`; ROUTES and ACTIONS tables; a render test: every route over a fixture snapshot renders without throwing, and a fixture title `<img src=x onerror=…>` arrives escaped | ~25 | 120 min |
| 3 | Views to `html```, view by view, deleting the manual `esc()`; inline styles to classes; CSS split into tokens, components, views by component; dead rules removed | ~15 | 120 min |
| 4 | Split `model.mjs` into `sources/`, `records.mjs`, `alerts.mjs`; the vestigial record chain and the history comments removed; the skipped test deleted; the model and analytics use `shared/`; a contract test that `lite(buildSnapshot(fixture))` matches `contract.mjs` | ~10 | 90 min |
| 5 | README recipes checked by doing one: a fresh subagent adds a small throwaway card from the README alone, then it is discarded; final review over the plan's diff (R-REV-01) | ~2 | 45 min |

About 8 hours over five slices.

## Coordination

- Plan 013 (session engineering-os-59) slice 3 rewires `model.mjs` and the ticket page; plan 010 (session engineering-os-6f) slices 7 and 8 add cards to the ticket page. Slices 2 to 4 here rewrite the same files.
- Slice 1 touches only new files and `serve.mjs`, so it can run at any time.
- Slices 2 to 4 need both sessions committed and holding `web/` and `model.mjs` for their length (about 5 hours); each is told before and after, as plan 013 already does with plan 010.

## Owner decisions

| # | Decision | Recommendation |
|---|---|---|
| D1 | Approve the plan and its five slices | yes |
| D2 | When slices 2 to 4 run | before plan 013 slice 3 and plan 010 slices 7 and 8, so they write into the new structure; the alternative (after them) costs more because `app.js` keeps growing |
| D3 | Editor type checks: `// @ts-check` with the JSDoc types of `contract.mjs` in the page and the model (VS Code checks them; nothing installed, nothing in CI) | yes |
| D4 | Where `parseFlowYaml` lives: beside its writer `toYaml` in `tools/run-log/` (one owner of the format) or in `tools/cockpit/sources/` | `tools/run-log/`, a one-file move with its tests |

## Out of scope

Any change visible on the page; new features; a framework, bundler, linter or TypeScript build; the other tools under `tools/`.

## Log

- 2026-11-07: audit and plan written (session engineering-os-89), read-only; nothing else changed.
- 2026-11-07, owner: "Implemente" (D1 to D4 as recommended). Coordination: engineering-os-6f holds `web/` and `model.mjs` and will write plan 010 slices 7 and 8 into the new layout; engineering-os-59's owner chose plan 013 slice 3 **before** this plan's split (against D2), so slices 2 to 4 wait for its commit sha.
- 2026-11-07, slice 1 done, tests first: `shared/time.mjs`, `format.mjs`, `vocab.mjs` (extracted by script from `app.js` and `model.mjs`; the old copies stay until slices 2 and 4), `web/js/html.js` (escaping by default), `serve.mjs` serves `/web/**` and `/shared/**` (`pageFile`: page types only, no tests, no `..`, real path inside the root; the run-file reader now uses `shared/vocab.mjs` `TEXT_FILE`), `contract.mjs`, `README.md`. Tests: cockpit 83, 81 green, 2 skipped (as before). Smoke against the live Vault in-process: every page path 200, `/model.mjs` and a test file 404, 381 sessions, 0 skipped. The page itself is unchanged, so no browser check this slice. Next: slice 2 after plan 013 slice 3 lands.
- 2026-11-07, owner: "implemente todas e me retorne pronta", then "siga em frente" (all slices, one report at the end). The sessions restarted mid-run (this one is now engineering-os-9c); plan 013 slices 3-4 landed in `f4278a8`; engineering-os-b2 (plan 010), -2a (plan 013), -34 (plan 015) and -3e (plan 016) hold `web/` and `model.mjs` until this plan says they are free. Method: every slice is a script, rehearsed on a scratch copy of the commit it applies to, then run on the tree; the scripts and the comparison tools stay in the session scratchpad (they are one-off moves, not tools of the repo).
- 2026-11-07, slice 2 done: `web/app.js` split into `web/js/` by a declared map of every top-level name (an unknown name stops the script): `main.js` (the only DOM shell), `state.js`, `routes.js` (ROUTES table), `derive.js`, `clock.js`, `api.js`, `ui/{parts,session,task,work}.js`, `charts/{bars,run}.js`, `views/*.js` (pure, no DOM); clicks as an ACTIONS table keyed by data-* name; the page's copies of helpers and words replaced by `shared/`; the model tests' fixture moved to `test/fixture.mjs`; `web/js/render.test.mjs` renders every route over it in calm and detailed mode, with store texts carrying markup, and fails on markup escaped twice or a store text that became markup (each failure mode checked by breaking the code on purpose). Checked in a browser over the frozen fixture against `c3546a4`: every route's visible text, card count and height identical at 1440 and 390 px, Details on and off; grouping, Details, reveal and paging work. One difference found and not mine: the ticket page scrolls sideways at 390 px in the original too (plan 013's timeline, `.tl-item`); reported to its session. Tests: cockpit 129, 127 green, 2 skipped.
- 2026-11-07, slice 3 done, by script: every markup template and markup string constant is `html```, the 261 `esc()` calls are gone (html`` escapes), `.join('')` and `+=` accumulators of markup became lists; 62 static inline styles became classes (computed widths, positions and colours stay inline); `app.css` split into `web/css/tokens.css`, `base.css`, `components.css` in the same rule order, 22 dead rules removed, two duplicated rules merged, sections named by component; lines over 160 characters broken at code positions only (261 breaks; 42 lines of long markup text stay over 160). The render test caught what the script missed (a tooltip attribute and an `aria-current` fragment escaped, a tag given a second `class`), each fixed in the script and added to the test. Checked over the frozen fixture against `c3546a4`: text, cards and heights identical on every route, and screenshots pixel-identical in light and dark at 1440 and 390 px. Tests: cockpit 129, 127 green, 2 skipped.
- 2026-11-07, slice 4 done, by script: `model.mjs` (1,026 lines) keeps `buildSnapshot` (277) and re-exports its public API; `sources/{read,core,transcripts,vault,registry,runs}.mjs`, `records.mjs`, `alerts.mjs`, `limits.mjs`; `parseFlowYaml` moved beside its writer as `tools/run-log/flow-yaml.mjs` (D4); the model uses `shared/` (`spell` was `dur`); the three-step session record chain is one `sessionRecord`; history comments and the skipped test removed; `contract.test.mjs` fails when a built field is not in `contract.mjs` (checked by deleting one). The snapshot JSON and the analytics are byte-identical to `c3546a4`'s over the fixture, and over the real Vault (382 sessions, 2 MB) with the same `now`. D3 measured with the TypeScript VS Code ships: every server module fails `checkJs` on `node:` imports (Node's types would be a dependency) and most page modules show 1 to 10 errors (mostly the legacy run's union type); `// @ts-check` is on the five clean modules of this plan, and the README asks it of every new pure module. README rewritten for the new layout. Tests: cockpit and run-log 170, 168 green, 1 skipped, 1 failing in engineering-os-b2's uncommitted addition to `render.test.mjs` (not in this commit). Left: slice 5 (the README recipe tried by a fresh agent, the final review), paused for the owner's question on React.
- 2026-11-07, owner asked whether to move to React or a design-system library; answer: not now (CKP-PRIN-05 forbids dependencies and a build, the pains this plan targets are solved without one, four plans had just adopted the layout; views as pure functions keep a later move mechanical). Owner: "Mantenha do jeito que achar melhor, considere finalizar a sessão": no React. Slice 5: the recipe trial by a fresh agent was replaced by real use, since engineering-os-b2 added `ui/usage.js`, three cards and a route from the README map alone (`fcfa95e`). Final review (fresh reader over the plan's commits; review: 1/5): Critical 0, High 0; Medium 1 confirmed, fixed: store text was escaped twice where text pieces tagged `html`` ` were joined with a separator (gate labels in the stepper and timeline, a session's edited files and tool errors, a project's repositories, the run a session works on); the pieces are plain text again, `html.js` gained `join(list, sep)` for markup, and `web/js/escape-once.test.mjs` covers each place (checked failing before the fix). Low 1 fixed: `pageFile` served a test file through a trailing slash or a Windows short name; the type and test checks now run on the real path too (test first). Low 1 left: `contract.test.mjs` does not check Outcome, Milestone, Note, Ask, Agent, Mark, TokensDay, TokenSplit and Check, or the lite records beyond two keys. Tests: cockpit and run-log 188, 187 green, 1 skipped (other sessions' uncommitted work included). Plan done.
