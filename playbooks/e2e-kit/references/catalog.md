# The kit catalog and the map

Read when: `build` writes the catalog or proposes map lines, or a run reads them at readiness.

Two files, each fact in one ([R-SSOT-01]):

| Fact | Canonical place | Who writes it |
|---|---|---|
| Identities: role, the env-var names of the login, what it reaches; environments: URL, health probe, what serves which commit, writes allowed | the project's `environment.md` (Test identities and roles, Environments) | the owner curates; `build` and runs propose lines |
| The identities as data the specs read | the kit's `identities.ts`, a mirror of the map's section | `build` and `harvest` |
| Areas: tag, routes, code paths, capabilities, identities, page objects, regression specs, recipes, product map | the kit's `areas/<tag>.md`, one file per area | `build`, `harvest`, a run that learns it (`npm run learn`) |
| Test data: what exists where, what is missing, the helper that makes it | the area's `areas/<tag>.md`, section Data (`areas/all.md` for every area) | `build`, `harvest`, a run that learns it |
| Locator traps: the widget, the locator that works, the source | the area's `areas/<tag>.md`, section Traps (`areas/all.md` for every area) | `build`, `harvest`, a run that learns it |
| The list of areas and what is shared by every area | the kit's `catalog.md`, generated from `areas/` by `npm run catalog`, never edited | `npm run catalog`, `npm run learn` |

The templates are `assets/kit-template/areas/sample.md` and `areas/all.md`; an existing kit with a single-table `catalog.md` is split by `npm run migrate-catalog` (`SKILL.md`, Harvest). Env-var names only, never a value: a login's value is read from the process environment at run time and written nowhere. Every fact ends with its proof line (`proved: <date> <run|harvest> by <spec or command>` or `observed: <date> <run>`), so a stale or unproven fact is visible, and `npm run brief -- <area>` prints it as a `lead`.

**At readiness** (`shared/ac-verify.md` §2): the criteria name the roles and data they need; the run reads the map's identities and the areas' Data sections (`npm run brief -- <area>`) for them before anything starts, and asks the owner once for what is missing, by name. A login found wrong at run time is a map correction proposed at the end, never a value guessed.
