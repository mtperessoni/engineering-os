# e2e kit: {project}

A Playwright kit built by `/e2e-kit` and reused by every run of this project. It gives:
- one install;
- one saved login per identity;
- ready capabilities: sign in, tenant, navigate, records, lookup, API;
- page and component objects;
- a regression library by area.

It imports no application code, so it runs against any target: a local stack from any worktree, or a deployed environment.

## Start here

This is the index: open only the guide the step in front of you needs, when it needs it. `npm run brief -- <area>` is a shortcut that prints one area's routes, identities, recipes, product map, test data and traps in at most 3k characters. A recipe for the action saves exploring; the area's product map in the project's `knowledge/areas/` says what the screen should do; the app's source answers what none of these does.

| Read when | Guide |
|---|---|
| exploring in the browser tool needs a record, one in a given state, or an area's route | [docs/capabilities/README.md](docs/capabilities/README.md), Outside a spec |
| writing a spec for a ticket | [docs/writing-a-spec.md](docs/writing-a-spec.md) |
| a spec needs a product action of several steps (make, assign, move through states, change a setting and restore it) | [docs/recipes/README.md](docs/recipes/README.md), then the area's recipe |
| a spec needs a user action the kit already knows (sign in, a tenant, an area, a record, a lookup, an API call), or a capability throws | [docs/capabilities/README.md](docs/capabilities/README.md), then only the capabilities the spec uses |
| a login fails, a spec needs a second role, an identity is added | [docs/login-and-identities.md](docs/login-and-identities.md) |
| a spec needs a record, or leaves one behind | [docs/test-data.md](docs/test-data.md) |
| a spec repeats a locator or a widget, a selector broke | [docs/page-objects.md](docs/page-objects.md) |
| a red that is not obviously the assertion | [docs/red-triage.md](docs/red-triage.md) |

## Run

```powershell
$env:E2E_BASE_URL = '<url from the map>'           # omitted: DEFAULT_TARGET in support/env.ts, the map's default target
npm run brief -- <area>                            # a shortcut: one area in at most 3k characters
npm run brief -- --from-diff <base> --repo <app>   # the briefs of the areas a change touches, and its unmapped paths
npm run stack -- up                                # the project's stack from stack.config.json (down, status)
npm run learn -- --area <tag> --kind trap --fact "<text>" --proof "proved: <date> run by <spec>"   # a fact learned, written at once
npm run session -- <identity>                      # a saved login for the browser tool: prints the code that loads it by path
npm run smoke                                      # the kit's health check: every identity signed in, in its home tenant
npm run area -- @<area>                            # the regression specs of one area
npm run run -- specs/tickets/<KEY>/<spec file> --repeat-each 3 # only for a spec intermittent at the base: N of N in one invocation, by file; a deterministic one runs once
npm run check                                      # typecheck, the adapter's state, the catalog names only what exists, the spec rules
```

Every run command goes through `scripts/run.mjs`: Playwright runs hidden, its console log is written as UTF-8 beside the results, and no typed password stays in the output (the trace of a test that signed in is removed, `support/scrub.mjs`).

Login state (per site and identity), records a run made and each invocation's results and traces go to `E2E_STATE_DIR` (default `<tmp>/eos/e2e-kit/{project}/`), never into this folder. Login values come from the process environment only; this folder holds no `.env`.

## Rules

- While it proves, a run writes only `specs/tickets/<KEY>/`. At its Finish, its Kit retro adds what it lacked, additions only. Any other change to the adapter, support, page objects, API helpers and the regression shelf goes through `/e2e-kit build` or `harvest`. Each change is a commit of this folder's own git (no remote) with its `harvest-log.md` line, after `npm run check`. `capabilities/` is never edited here: a harvest copies it from the template (`build --upgrade`, planned).
- Headless always; no retries (stability is `--repeat-each`); no `waitForTimeout`, `networkidle` or snapshot ref; no index locators.
- A screen no recipe covers is explored live in the browser tool, then its spec is written once from the code the tool printed; a later check reruns the spec (Core's `playbooks/_shared/browser-testing.md`). Each run's failures are in `evidence.json` beside its results.
- A fact a run learns (a trap, a route, a data recipe, how to reach something) is written the first time with `npm run learn`, in the run's kit worktree, and the run's Kit retro merges it; a trap still goes in the report in one line, with the fix that worked. A fact is the way to reach a thing, never its current value (no record id, no count).

## Layout

| Path | What it holds |
|---|---|
| `areas/<tag>.md` | one file per area (`areas/all.md` holds what is true for every area): its routes, code paths (one glob per line), capabilities, identities, page objects, regression specs (one path per line), recipes, product map, test data and traps. A fact is one line, and the line below it is its proof: `proved: <date> <run\|harvest> by <spec or command>` or `observed: <date> <run>`. `npm run learn` appends one; nothing rewrites a line; a wrong one moves under `## Retired`. `areas/sample.md` shows the shape |
| `catalog.md` | generated from `areas/` by `npm run catalog`, never edited: one line per area and what is shared by every area; `npm run check` fails when it is stale (identities and environments are in the project's `environment.md`) |
| `stack.config.json`, `scripts/stack.mjs` | the stack contract: `npm run stack -- up\|down\|status` (hidden, readiness by URL, PIDs kept, stop by PID) |
| `scripts/learn.mjs`, `scripts/catalog.mjs`, `scripts/migrate-catalog.mjs`, `scripts/areas-lib.mjs` | `npm run learn`; the catalog generator; the split of an old single-table `catalog.md` into area files (`npm run migrate-catalog`); the shared reader of area files |
| `identities.ts` | the map's identities as data, env-var names only, with any header the back end needs per identity |
| `harvest-log.md` | each `build` and `harvest`: what passed on which target, the processes started and stopped |
| `docs/` | the guides above, one doc per capability under [docs/capabilities](docs/capabilities/README.md), and one recipe per product action under [docs/recipes](docs/recipes/README.md) |
| `scripts/brief.mjs`, `scripts/run.mjs` | the per-area brief; the one way to run Playwright (hidden, UTF-8 log, scrubbed) |
| `capabilities/` | the generic capabilities, Core-owned, never edited here |
| `adapter/index.ts` | what each capability needs to know about this app |
| `support/` | env (with `DEFAULT_TARGET`), the saved-login reuse, the context preparation (overlays, flags, sessionStorage), the password scrub and its reporter |
| `setup/` | the login setup project and the cleanup sweep |
| `fixtures/index.ts` | the one import of every spec: `user`, `app`, `api`, `asIdentity`, `data` |
| `pages/` | `components.ts` (tabs, confirm, toast, pager, select, table, virtualized list) and one class per area |
| `api/` | the API per identity and server, `gql()`, the calls the adapter's records and lookups make |
| `scripts/check-kit.mjs` | prints which capabilities are adapted; fails when the catalog names a spec, helper, recipe or page object the kit does not have, when a spec uses an index locator or an identity `identities.ts` lacks, and when a template placeholder is left in a doc |
| `specs/regression/<area>/` | kept specs, tagged `@<area>` |
| `specs/tickets/<KEY>/` | a run's own specs, until its Kit retro or a harvest promotes them |
| `specs/quarantine/` | harvested specs that did not pass on the target, each with its failure; never run with the others |
