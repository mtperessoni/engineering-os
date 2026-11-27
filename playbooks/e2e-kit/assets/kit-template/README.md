# e2e kit: {project}

A Playwright kit built by `/e2e-kit` and reused by every run of this project. It gives:
- one install;
- one saved login per identity;
- ready capabilities: sign in, tenant, navigate, records, lookup, API;
- page and component objects;
- a regression library by area.

It imports no application code, so it runs against any target: a local stack from any worktree, or a deployed environment.

## Start here

1. `catalog.md`: the areas (routes, page objects, regression specs), how to make test data, and this project's own Locator traps. Read the rows of the area the ticket touches before writing anything.
2. The guide for the task at hand, and only that one:

| Read when | Guide |
|---|---|
| writing a spec for a ticket | [docs/writing-a-spec.md](docs/writing-a-spec.md) |
| a spec needs a user action the kit already knows (sign in, a tenant, an area, a record, a lookup, an API call), or a capability throws | [docs/capabilities/README.md](docs/capabilities/README.md), then only the capabilities the spec uses |
| a login fails, a spec needs a second role, an identity is added | [docs/login-and-identities.md](docs/login-and-identities.md) |
| a spec needs a record, or leaves one behind | [docs/test-data.md](docs/test-data.md) |
| a spec repeats a locator or a widget, a selector broke | [docs/page-objects.md](docs/page-objects.md) |
| a red that is not obviously the assertion | [docs/red-triage.md](docs/red-triage.md) |

## Run

```powershell
$env:E2E_BASE_URL = '<url from the map>'                  # a local stack or a deployed environment
npx playwright test --grep @smoke                         # the kit's health check: every identity signed in
npx playwright test --grep @<area>                        # the regression specs of one area
npx playwright test specs/tickets/<KEY> --repeat-each 3   # a run's new spec, proved N of N in one invocation
npm run check                                             # typecheck, the adapter's state, and the catalog names only what exists
```

Login state (per site and identity), records a run made and each invocation's results and traces go to `E2E_STATE_DIR` (default `<tmp>/eos/e2e-kit/{project}/`), never into this folder. Login values come from the process environment only; this folder holds no `.env`.

## Rules

- While it proves, a run writes only `specs/tickets/<KEY>/`. At its Finish, its Kit retro adds what it lacked, additions only. Any other change to the adapter, support, page objects, API helpers and the regression shelf goes through `/e2e-kit build` or `harvest`. Each change is a commit of this folder's own git (no remote) with its `harvest-log.md` line, after `npm run check`. `capabilities/` is never edited here: a harvest copies it from the template (`build --upgrade`, planned).
- Headless always; no retries (stability is `--repeat-each`); no `waitForTimeout`; no index locators.
- A trap a run meets goes in its report, one line, with the fix that worked; the run's Kit retro adds it to the catalog.

## Layout

| Path | What it holds |
|---|---|
| `catalog.md` | areas, test-data recipes, locator traps (identities and environments are in the project's `environment.md`) |
| `identities.ts` | the map's identities as data, env-var names only, with any header the back end needs per identity |
| `harvest-log.md` | each `build` and `harvest`: what passed on which target, the processes started and stopped |
| `docs/` | the guides above, and one doc per capability under [docs/capabilities](docs/capabilities/README.md) |
| `capabilities/` | the generic capabilities, Core-owned, never edited here |
| `adapter/index.ts` | what each capability needs to know about this app |
| `support/` | env, the saved-login reuse, the context preparation (overlays, flags, sessionStorage) |
| `setup/` | the login setup project and the cleanup sweep |
| `fixtures/index.ts` | the one import of every spec: `user`, `app`, `api`, `asIdentity`, `data` |
| `pages/` | `components.ts` (tabs, confirm, toast, pager, select, table, virtualized list) and one class per area |
| `api/` | the API per identity and server, `gql()`, the calls the adapter's records and lookups make |
| `scripts/check-kit.mjs` | prints which capabilities are adapted; fails when the catalog names a spec, helper or page object the kit does not have |
| `specs/regression/<area>/` | kept specs, tagged `@<area>` |
| `specs/tickets/<KEY>/` | a run's own specs, until its Kit retro or a harvest promotes them |
| `specs/quarantine/` | harvested specs that did not pass on the target, each with its failure; never run with the others |
