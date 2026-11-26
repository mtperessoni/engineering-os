# The kit catalog and the map

Read when: `build` writes the catalog or proposes map lines, or a run reads them at readiness.

Two files, each fact in one ([R-SSOT-01]):

| Fact | Canonical place | Who writes it |
|---|---|---|
| Identities: role, the env-var names of the login, what it reaches; environments: URL, health probe, what serves which commit, writes allowed | the project's `environment.md` (Test identities and roles, Environments) | the owner curates; `build` and runs propose lines |
| The identities as data the specs read | the kit's `identities.ts`, a mirror of the map's section | `build` and `harvest` |
| Areas: tag, screens and routes, regression specs, page objects | the kit's `catalog.md` | `build`, `harvest` |
| Test data: what exists where, what is missing, the helper that makes it | the kit's `catalog.md` | `build`, `harvest`, a run that learns it |
| Locator traps: the widget, the locator that works, the source | the kit's `catalog.md` | `build`, `harvest`, a run that learns it |

The template is `assets/kit-template/catalog.md`. Env-var names only, never a value: a login's value is read from the process environment at run time and written nowhere. Every line ends with the date and the run or harvest that proved it, so a stale fact is visible.

**At readiness** (a playbook's environment step, slice 3 of plan 067): the criteria name the roles and data they need; the run reads the map's identities and the catalog's test data for them before anything starts, and asks the owner once for what is missing, by name. A login found wrong at run time is a map correction proposed at the end, never a value guessed.
