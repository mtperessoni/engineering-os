# Architecture of an e2e kit

Read when: a run detects where the kit lives or writes in it (that section alone), `build` scaffolds a kit, `harvest` turns run specs into kit code, or a run writes a spec in a bound kit and needs the kit's conventions. These are the runner's conventions (the kit is its Playwright adapter, `SKILL.md`); the research behind them: the runner's docs and practitioner sources, 2026-11-26 (plan 067).

Contents: Where the kit lives · 1 Principles · 2 Layout · 3 Logins · 4 Fixtures and page objects · 5 Locators and waits · 6 Data · 7 Speed · 8 Stability · 9 Anti-patterns

## Where the kit lives

A repository that tracks a browser suite (an `e2e` binding, or a tracked runner config) keeps it: that suite is the kit, and this skill writes only its catalog, at `projects/<id>/e2e-kit/catalog.md`. Otherwise the kit is `projects/<id>/e2e-kit/` in the Vault, local-only, its own git repository with no remote. Machine-local state (the saved login per site and identity, each invocation's output) lives under `<tmp>/eos/e2e-kit/<project>/`.

**What makes it reusable.** Generic capabilities under `capabilities/` over one project file, `adapter/index.ts`; the kit's `README.md` (`assets/kit-template/README.md`) routes to one guide per task, the [capability docs](../assets/kit-template/docs/capabilities/README.md) give each capability's fields and traps, and `areas/<tag>.md`, one file per area, holds this project's routes, code paths, data recipes and traps, each with its proof line (`catalog.md` is generated from them). While a run proves, it writes its ticket specs in `specs/tickets/<KEY>/` and, through `npm run learn`, the facts it learns into its own kit worktree, and its Kit retro merges those and adds what it lacked; every other kit change happens in this skill, as a kit commit with its `harvest-log.md` line.

## 1. Principles

- **One kit, every target.** Specs drive the app through the browser and its public API and import no application code, so one installed kit runs against a local stack started from any tree or against a deployed environment, chosen by `E2E_BASE_URL`. A run never builds a harness, copies a config or links a `node_modules`; the one exception is the run's kit worktree (`references/retro.md` §4), which links the kit's `node_modules` and unlinks that link before it is removed.
- **Learned once, reused.** A login, a selector, a data recipe or a trap found by one run goes into the kit, so the next run starts from it ([R-SSOT-01]).
- **Fast by construction.** Saved logins, data through the API, tags to pick a slice; never more browser work than the assertion needs.

## 2. Layout

The template is the folder of `assets/kit-template/README.md`; each file says what it holds.

| Path | Holds |
|---|---|
| `assets/kit-template/playwright.config.ts` | one config for every target: setup and teardown projects, the `specs` project depending on `setup` with quarantine ignored, a `quarantine` project only under `E2E_QUARANTINE=1`, headless, no retries, a JSON reporter, output per invocation |
| `assets/kit-template/identities.ts` | the map's identities as data, env-var names only |
| `assets/kit-template/harvest-log.md`, `assets/kit-template/.gitignore` | one line per build, harvest or Kit retro; the kit's git keeps no install, `.env` or test output |
| `assets/kit-template/support/env.ts` | every environment value, the state folder per site, the run id and run tag |
| `assets/kit-template/capabilities/adapt.ts`, `assets/kit-template/capabilities/types.ts`, `assets/kit-template/capabilities/presets.ts` | `notAdapted` (an unproved section throws the field it lacks), the `ProjectAdapter` type, ready sections (`formSignIn`, `singleTenant`) |
| `assets/kit-template/capabilities/sign-in.ts`, `assets/kit-template/capabilities/tenant.ts`, `assets/kit-template/capabilities/navigate.ts`, `assets/kit-template/capabilities/records.ts`, `assets/kit-template/capabilities/lookup.ts`, `assets/kit-template/capabilities/api.ts`, `assets/kit-template/capabilities/index.ts`, `assets/kit-template/capabilities/sweep.ts`, `assets/kit-template/capabilities/headers.ts` | the generic capabilities and the `user` that binds them to a spec's page, API and data; the generic sweep; the tenant headers. Core-owned, never edited in a kit |
| `assets/kit-template/support/closers.ts` | teardown steps run newest first, each added right after what it closes; one that throws never skips the others |
| `assets/kit-template/adapter/index.ts` | the project's adapter: one section per capability, filled by `build` and `harvest` |
| `assets/kit-template/support/session.ts` | the saved-login reuse: trust a fresh state that passes the probe, else sign in once |
| `assets/kit-template/support/page-prep.ts` | every context before the app loads: dev-server overlays hidden, the app's flags preset, the sessionStorage a saved state cannot keep |
| `assets/kit-template/setup/auth.setup.ts` | the setup project: the default identity's saved login, annotated `reused` or `signed in` |
| `assets/kit-template/setup/cleanup.teardown.ts` | the teardown project: sweeps, with the saved login and through `adapter.records`, records carrying this run's tag and the ids `data.record` wrote |
| `assets/kit-template/fixtures/index.ts` | the one import of every spec: `user`, `app`, `api`, `asIdentity`, `data` |
| `assets/kit-template/pages/app.ts` | `App`: the common components and one screen class per area |
| `assets/kit-template/pages/components.ts` | the widgets apps repeat: tabs, confirm, toast, pager, virtualized list, select, table |
| `assets/kit-template/api/client.ts` | API context per identity and server, the token from the saved login, an API call that fails loudly |
| `assets/kit-template/specs/smoke.spec.ts` | the kit's health check, `@smoke`: every identity signed in |
| `assets/kit-template/scripts/check-kit.mjs` | `npm run check`'s second half: which capabilities are adapted; every spec, helper, recipe and page object the catalog names exists; no spec uses an index locator or an identity `identities.ts` lacks; no template placeholder is left in a doc |
| `assets/kit-template/scripts/brief.mjs` | `npm run brief -- <area>`: the area's routes, identities, page objects, regression specs with their test titles, capabilities (the stack included), recipes, product map, data and traps, each fact with its age and marked `lead` when only observed, older than the freshness window (90 days) or citing a missing spec; at most 3k characters, whole lines only. `--from-diff <base>` prints the briefs of the areas a change touches and lists the unmapped paths; `all` reports size, leads and dangling traps per area |
| `assets/kit-template/scripts/run.mjs` | the one way to run the specs (`npm run smoke`, `area`, `run`): hidden, the console log as UTF-8 beside the results, scrubbed, only failures and the summary printed |
| `assets/kit-template/scripts/stack.mjs`, `assets/kit-template/stack.config.json` | `npm run stack -- up\|down\|status`: the contract the project fills (commands, ports, readiness URLs, env files): processes start hidden, readiness is polled by URL within a bound, PIDs are kept in `E2E_STATE_DIR`, and teardown is by PID, never by image name |
| `assets/kit-template/scripts/learn.mjs`, `assets/kit-template/scripts/areas-lib.mjs`, `assets/kit-template/.gitattributes` | `npm run learn`: appends one fact with its proof line to `areas/<tag>.md` of the run's kit worktree and commits it (it refuses a fact with no proof line and never rewrites a line); the library holds the area file's sections and proof line; the attribute merges area files by union, so concurrent runs keep each other's facts |
| `assets/kit-template/support/scrub.mjs`, `assets/kit-template/support/scrub-reporter.mjs` | no typed password survives: text output redacted, the trace of a test that signed in removed; the setup records no trace |
| `assets/kit-template/support/evidence-reporter.mjs` | `evidence.json` beside each invocation's results: one row per test run (AC ids, status, duration, first error line, artifact paths), which the runner prints and a run cites instead of parsing the log (plan 071) |
| `assets/kit-template/scripts/session.mjs`, `assets/kit-template/setup/session.setup.ts` | `npm run session -- <identity>`: a saved login and an init script (page prep, session keys) the browser tool loads by path, and the code that loads them; no value printed (plan 071, `shared/browser-testing.md` §2) |
| `assets/kit-template/docs/recipes/README.md` | the shape of a recipe: one product action, its helper calls, its sync point, its cleanup, its traps |
| `assets/kit-template/areas/sample.md`, `assets/kit-template/areas/all.md` | one file per area (routes, code paths, capabilities, identities, page objects, regression specs, recipes, product map, data, traps; each fact with its proof line), and the facts true for every area |
| `assets/kit-template/catalog.md`, `assets/kit-template/scripts/catalog.mjs` | the catalog, generated from `areas/` (one line per area and the shared facts); `npm run check` fails when it is stale |
| `assets/kit-template/scripts/migrate-catalog.mjs` | splits an old single-table `catalog.md` into area files, each row and trap line unchanged, with `observed:` proof lines, and verifies every line landed in exactly one file; a trap tagged with two areas goes to the first and is referenced from the other |
| `assets/kit-template/README.md` | the index: the guide per step, loaded as needed, how to run, the layout |
| `assets/kit-template/docs/writing-a-spec.md`, `assets/kit-template/docs/login-and-identities.md`, `assets/kit-template/docs/test-data.md`, `assets/kit-template/docs/page-objects.md`, `assets/kit-template/docs/red-triage.md` | the guides, each read only when its task comes up |
| `assets/kit-template/docs/capabilities/README.md`, `assets/kit-template/docs/capabilities/sign-in.md`, `assets/kit-template/docs/capabilities/tenant.md`, `assets/kit-template/docs/capabilities/navigate.md`, `assets/kit-template/docs/capabilities/records.md`, `assets/kit-template/docs/capabilities/lookup.md`, `assets/kit-template/docs/capabilities/api.md` | the capability index and one doc per capability: Read when, a pointer to its interface, its adapter fields, its traps |
| `assets/kit-template/package.json`, `assets/kit-template/tsconfig.json` | the runner and TypeScript, pinned; `npm run check` |

Specs live on three shelves: `specs/regression/<area>/` (kept, tagged `@<area>`), `specs/tickets/<KEY>/` (a run's own, until its Kit retro or a harvest promotes it), `specs/quarantine/` (harvested, not green on the target; never run). Group by feature area, not by ticket, once a spec is kept ([organizing tests](https://dev.to/playwright/organizing-playwright-tests-effectively-2hi0)).

## 3. Logins

- Sign in once per identity in a setup project, save its `storageState`, and make the test project depend on it; dependencies, not `globalSetup`, so the setup gets traces, fixtures and the report ([auth](https://playwright.dev/docs/auth), [global setup](https://playwright.dev/docs/test-global-setup-teardown)).
- Reuse the saved state across runs, not only across specs: a UI login costs 5 to 15 s and, through an identity provider, more. Trust it while it is fresh and a cheap session probe passes; sign in again only then ([auth guide](https://currents.dev/posts/testing-authentication-with-playwright-the-complete-guide)).
- Keep a state per site and identity: a saved login is valid only on the origin it was saved on. It lives outside the kit and the Vault (`SKILL.md`, Hard limits) ([auth](https://playwright.dev/docs/auth)).
- Several identities in one spec: the `asIdentity` fixture opens a context per identity from its saved state ([auth, multiple roles](https://playwright.dev/docs/auth)). Specs that change per-user server state in parallel need one account per worker.
- A token kept in sessionStorage is not in `storageState`; save and restore it with `addInitScript` ([auth](https://playwright.dev/docs/auth)).

## 4. Fixtures and page objects

Use both: thin page and component objects, handed to specs as fixtures through `test.extend`, fixture files joined with `mergeTests`. Fixtures keep setup and teardown beside each other around `use()`, run only when a spec asks for them and can depend on each other; page objects keep each selector in one place ([fixtures](https://playwright.dev/docs/test-fixtures), [POM and fixtures](https://checklyhq.com/blog/page-object-models-and-fixtures-with-playwright)). Name methods after what the user does, never after the DOM; keep assertions in specs. Wrap every widget the app repeats (select, table, modal, date picker, pager) once as a component object: that is where runs rediscover selectors.

Above them, a **capability layer** (the "app actions" pattern; plan 068's research). The basics every app repeats are generic functions over a per-project adapter, reached through one `user` fixture: sign in, tenant, navigate, records, lookup and API. Past runs re-implemented each of these in 22 to 39 tickets (plan 068's scan).
- The capability code is the same in every kit. The adapter holds only the mechanism: a locator, a route, an API call.
- A section not adapted fails at first use, naming its field, so a gap shows at the harness and never as a selector timeout.
- A capability enters the template only when a real kit hit the gap, so the layer grows from use.

## 5. Locators and waits

- Prefer `getByRole`, then label or text, then `getByTestId`; CSS or XPath only as a last resort; a framework's generated class names change with each build, so a locator does not use them ([locators](https://playwright.dev/docs/locators)).
- Scope by chaining and `filter({ has, hasText })`, for example a row by the spec's own tagged record; avoid `nth()` and `first()` ([locators](https://playwright.dev/docs/locators)).
- Web-first assertions (`await expect(locator).toBeVisible()`), because they retry until the state holds; a manual `isVisible()` check reads once and races the page. `npm run check` (`scripts/check-kit.mjs`) refuses fixed-time waits (`waitForTimeout`), `networkidle` waits and index locators; the wait traps a run meets are in `references/ui-traps.md` §4 ([best practices](https://playwright.dev/docs/best-practices)).
- `test.step` in page objects (with `box: true`) so a failure reads as a business step ([test.step](https://playwright.dev/docs/api/class-test#test-step)).

## 6. Data

- Make and remove the data a spec needs through the API (`request`, an API context per identity); the UI only for what the spec is about ([API testing](https://playwright.dev/docs/api-testing)).
- Each spec makes its own uniquely named records (`data.name()`), so specs run in any order and in parallel ([best practices](https://playwright.dev/docs/best-practices)); each record carries the run tag and its cleanup (`data.track()`), and the teardown project sweeps by tag what a dead spec left ([teardown](https://playwright.dev/docs/test-global-setup-teardown)). On a shared environment this is what keeps other sessions' data clean.
- Mock only what the project does not own, or a state hard to reach: `page.route`, `route.fetch` then `fulfill` to patch a real response, `clock.setFixedTime` for dates ([mock](https://playwright.dev/docs/mock), [clock](https://playwright.dev/docs/clock)). An integration proved through a mock stays `probable`.

## 7. Speed, by gain

1. Saved logins across runs (§3).
2. Data through the API instead of the UI (§6).
3. A narrow slice: `specs/regression --grep @<area>` (`npm run area`; the path keeps committed ticket specs of unmerged changes out), or a failure by `file:line`, each in a new invocation with its own output folder: the runner empties the output folder at start, so pointing `E2E_OUT` at a failed invocation for `--last-failed` deletes the trace the run cites ([CLI](https://playwright.dev/docs/test-cli)).
4. Parallel workers (`E2E_WORKERS`) once data is isolated, while the machine has room ([parallelism](https://playwright.dev/docs/test-parallel)).
5. Stability in one invocation, when a result was intermittent at the base: `--repeat-each 3` proves N of N with one login and one browser start, never three separate commands; a deterministic result needs one run (`working-defaults.md` §8, T-B2) ([CLI](https://playwright.dev/docs/test-cli)).
6. `-x` / `--max-failures` to stop at once on a broken environment ([CLI](https://playwright.dev/docs/test-cli)).

## 8. Stability

- No retries in the kit: a pass on retry is flaky, not green ([retries](https://playwright.dev/docs/test-retries)).
- `trace: 'retain-on-failure'`; read the failure from the trace and the JSON report, which show the locator and the network calls a video does not ([trace viewer](https://playwright.dev/docs/trace-viewer)).
- A machine-readable reporter, so a run reads a summary instead of the output ([reporters](https://playwright.dev/docs/test-reporters)).
- `forbidOnly`, and `tsc --noEmit` before a harvest's commit ([best practices](https://playwright.dev/docs/best-practices)).
- A flaky spec goes to `specs/quarantine/` with its failure, because retrying it without limit hides the failure ([anti-patterns](https://currents.dev/posts/playwright-anti-patterns)).

## 9. Anti-patterns

- One shared login for specs that change data; tokens in globals ([auth guide](https://currents.dev/posts/testing-authentication-with-playwright-the-complete-guide)).
- Specs that depend on order, `describe.serial` chains, parallelism turned off to hide shared state ([anti-patterns](https://currents.dev/posts/playwright-anti-patterns)).
- Broad text matches and generated class names (§5 holds the locator rules) ([locators](https://playwright.dev/docs/locators)).
- Large `beforeEach` hooks, a fixture that does everything, page objects that mirror the DOM ([anti-patterns](https://currents.dev/posts/playwright-anti-patterns)).
- Setup through the UI; mocking the back end so far that its contract is never exercised.
