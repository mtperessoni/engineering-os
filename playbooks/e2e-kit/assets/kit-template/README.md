# e2e kit: {project}

A Playwright kit built by `/e2e-kit` and reused by every run of this project: one install, one saved login per identity, page and component objects, API helpers, and a regression library by area. It imports no application code, so it runs against any target: a local stack from any worktree, or a deployed environment.

## Start here

1. `catalog.md`: the areas (routes, page objects, regression specs), how to make test data, and the Locator traps past runs paid for. Read the rows of the area the ticket touches before writing anything.
2. The guide for the task at hand, and only that one:

| Read when | Guide |
|---|---|
| writing a spec for a ticket | [docs/writing-a-spec.md](docs/writing-a-spec.md) |
| a login fails, a spec needs a second role, an identity is added | [docs/login-and-identities.md](docs/login-and-identities.md) |
| a spec needs a record, or leaves one behind | [docs/test-data.md](docs/test-data.md) |
| a spec repeats a locator or a widget, a selector broke | [docs/page-objects.md](docs/page-objects.md) |
| data through the API, or a back-end ticket with no browser (`@api`) | [docs/api-and-graphql.md](docs/api-and-graphql.md) |
| a red that is not obviously the assertion | [docs/red-triage.md](docs/red-triage.md) |

## Run

```powershell
$env:E2E_BASE_URL = '<url from the map>'                  # a local stack or a deployed environment
npx playwright test --grep @smoke                         # the kit's health check: every identity signed in
npx playwright test --grep @<area>                        # the regression specs of one area
npx playwright test specs/tickets/<KEY> --repeat-each 3   # a run's new spec, proved N of N in one invocation
npm run check                                             # typecheck, and the catalog names only what exists
```

Login state (per site and identity), records a run made and each invocation's results and traces go to `E2E_STATE_DIR` (default `<tmp>/eos/e2e-kit/{project}/`), never into this folder. Login values come from the process environment only; this folder holds no `.env`.

## Rules

- A run writes only `specs/tickets/<KEY>/`. Support, page objects, API helpers and the regression shelf change only through `/e2e-kit build` or `harvest`, each as a commit of this folder's own git (no remote) with its `harvest-log.md` line, after `npm run check`.
- Headless always; no retries (stability is `--repeat-each`); no `waitForTimeout`; no index locators.
- A trap a run meets goes in its report, one line, for the next harvest.

## Layout

| Path | What it holds |
|---|---|
| `catalog.md` | areas, test-data recipes, locator traps (identities and environments are in the project's `environment.md`) |
| `identities.ts` | the map's identities as data, env-var names only, with any header the back end needs per identity |
| `harvest-log.md` | each `build` and `harvest`: what passed on which target, the processes started and stopped |
| `docs/` | the guides above |
| `support/` | env, login, the saved-login reuse, the context preparation (overlays, flags, sessionStorage) |
| `setup/` | the login setup project and the cleanup sweep |
| `fixtures/index.ts` | the one import of every spec: `app`, `api`, `asIdentity`, `data` |
| `pages/` | `components.ts` (tabs, confirm, toast, pager, select, table, virtualized list) and one class per area |
| `api/` | the API per identity, `gql()`, data helpers, the sweep |
| `scripts/check-catalog.mjs` | fails when the catalog names a spec, helper or page object the kit does not have |
| `specs/regression/<area>/` | kept specs, tagged `@<area>` |
| `specs/tickets/<KEY>/` | a run's own specs, until a harvest promotes them |
| `specs/quarantine/` | harvested specs that did not pass on the target, each with its failure; never run with the others |
