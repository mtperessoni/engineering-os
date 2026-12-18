# Modes: build, harvest, doctor

Read when: the run starts, to pick the mode, and again when a mode's step needs its detail.

## 1. Request

| The request | Mode |
|---|---|
| A project with no kit, or "cria o kit e2e" | `build` |
| "harvest", "atualiza o kit com os specs novos", after a few runs | `harvest` |
| "o kit funciona?", "checa o kit", before a long test run | `doctor` |

Resolve the project with `node "$EOS_CORE/tools/which-lite.mjs"` and read its `project.yaml` bindings (`e2e`, `repro`, `e2e_kit`) and its `environment.md` sections Environments and Test identities and roles. A `build` on a project whose `e2e_kit` is bound becomes a `harvest`.

## 2. Build

- **Detect** where the kit lives and its shape per repository: a front end gets browser specs; a back end with no screens (for example a query-language API or a REST service) gets `@api` specs in the same kit, reusing the front end's saved logins, or an API-only kit when the project has no front end (`api-kit.md`). For a tracked suite only the scan, the sheet and the binding run.
- **Scan** past runs (`harvest.md` §1, §2); print the area list.
- **G-KIT sheet** (SKILL.md Stops): the owner's go-ahead on the kit's items; nothing is scaffolded, installed or written before the yes.
- **Scaffold**: copy the template folder to `projects/<id>/e2e-kit/`, replacing `{project}`; `areas/sample.md` is replaced by one `areas/<tag>.md` per area the fold finds (its routes and code paths, each fact with its proof line), then `npm run catalog` generates `catalog.md`. `git init` there with the session's work identity ([R-ACCT-01]).
- **Install** once, output to a file: `npm install` in the kit, then the browser: the build the runner already installed on this machine when its version matches, else `npx playwright install --only-shell chromium`; `E2E_CHROMIUM_PATH` names it when it is not the default.
- **Fold** the scan into the kit (`harvest.md` §3), **smoke** once against the target, **promote** (`harvest.md` §4): the JSON report of the run after the smoke (the promotion, or a second smoke when nothing is promoted) is the proof that logins are reused (every `login:<name>` annotation `reused`); a promotion makes the second smoke unnecessary.
- **Bind** `e2e_kit`, write the accepted map lines into `environment.md`, and commit the kit (a Vault kit). For a tracked suite this writes the catalog from `assets/kit-template/catalog.md`, so the binding's `catalog` exists.

## 3. Harvest

Build's scan, sheet, fold, smoke, promote and bind over the runs closed since the last line of `harvest-log.md` (a tracked suite as in Build's Detect); `node_modules` as SKILL.md Hard limits say. Its input is the helpers runs left in their ticket folders and the gaps and traps their reports named, read as data (no run is obliged to leave any):
- A repeated helper becomes an adapter section when it is what a capability does, else a component, a screen class or an API helper.
- A capability gap a run reported (`CAPABILITY_NOT_ADAPTED`, `AREA_NOT_MAPPED`, a missing record kind) is filled from that run's proven code.
- A generic trap is offered as a Core change to its capability doc's template; a project's own goes to its area file (`npm run learn`).
- Template files that changed since the kit's build, `capabilities/` and the capability docs included, are offered on the sheet and copied; `adapter/` is never overwritten. `areas/`, `catalog.md`, `stack.config.json` and `harvest-log.md` are never copied over an existing kit: they hold the project's own facts.
- A kit still holding a single-table `catalog.md` runs `npm run migrate-catalog` once in the same upgrade, after `scripts/` is copied and before `brief` is used (it splits the rows and trap lines into `areas/<tag>.md` unchanged, refuses when it cannot place a line, and regenerates `catalog.md`); the template's empty `areas/all.md` may be copied first, and the migration fills it. Then `npm run check`.

A doc or a line of kit code that misled a run changes only here, with that run's report as the evidence; a retro only adds. The checks follow SKILL.md Stops: a result already established at this state is not run again, and the base is compared only when a check fails.

## 4. Doctor

`npm run smoke` against each environment the map names, then each area's first regression spec against the target the catalog names for it, read-only: a spec that writes is skipped and named. A failure becomes an item for the next `harvest`. Results go to the invocation's output folder; output folders older than 7 days under `<tmp>/eos/e2e-kit/<project>/out/` are removed, never a younger one, which another session may be writing (prose only).

## 5. Hand-back

What was built or folded in, the area list with counts, what stayed in quarantine and why, the adapted capabilities, the map lines accepted, the smoke's result and the login reuse read from the promotion run's report, and the processes started and stopped.

[R-ACCT-01]: ../../../rules/core.md
