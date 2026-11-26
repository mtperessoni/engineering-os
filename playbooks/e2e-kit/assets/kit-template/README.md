# e2e kit: {project}

A Playwright kit built by `/e2e-kit` and reused by every run of this project: one install, one saved login per identity, page objects and API helpers, and a regression library by area. It imports no application code, so it runs against any target.

## Run

```powershell
$env:E2E_BASE_URL = '<url from catalog.md>'   # a local stack or a deployed environment
npx playwright test --grep @smoke             # the kit's health check
npx playwright test --grep @<area>            # the regression specs of one area
npx playwright test specs/tickets/<KEY> --repeat-each 3   # a new spec, proved stable
```

Login state (per site and identity) and each invocation's results and traces go to `E2E_STATE_DIR` (default `<tmp>/eos/e2e-kit/{project}/`), never into this folder. Login values come from the process environment only; this folder holds no `.env`.

This folder is its own local git repository with no remote: a run adds only `specs/tickets/<KEY>/`, and support changes only through `/e2e-kit build` or `harvest`, each as a commit.

## Layout

| Path | What it holds |
|---|---|
| `catalog.md` | areas, test-data recipes, locator traps (identities and environments are in the project's `environment.md`) |
| `identities.ts` | the map's identities as data, env-var names only |
| `harvest-log.md` | each `build` and `harvest`: what passed on which target, the processes started and stopped |
| `support/` | env, login, the saved-login reuse |
| `setup/` | the login setup project and the cleanup sweep |
| `fixtures/index.ts` | the one import of every spec: `app`, `api`, `asIdentity`, `data` |
| `pages/` | page and component objects, one place per selector |
| `api/` | data setup and cleanup through the API |
| `specs/regression/<area>/` | kept specs, tagged `@<area>` |
| `specs/tickets/<KEY>/` | a run's own specs, until a harvest promotes them |
| `specs/quarantine/` | harvested specs that did not pass on the target, each with its failure; never run |

## Writing a spec

Import `test` and `expect` from `fixtures`; locate by role, label or text; make data through `api` with `data.name()` and `data.track()`; assert with web-first assertions. The kit's standard is the skill's `references/architecture.md`.
