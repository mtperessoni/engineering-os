# Harvest: seed a kit from the tests past runs wrote

Read when: `build` reaches its harvest step, or the owner asks for `harvest`. A first build reads every source; a later harvest reads only the runs closed since the last line of the kit's `harvest-log.md`.

## 1. Sources

Read-only, in the active project's scope only ([R-PROJ-01]):
- the project's run folders: `<artifacts>/*/runs/*/` (`evidence/`, `work/specs/`, `evidence/repro/`), and `projects/<id>/archive/e2e/`;
- the git-ignored e2e folders of the project's checkouts and worktrees (the `repro` binding's `dir`), never their `node_modules`;
- the repository's tracked suite, when there is one (then the kit is that suite: the harvest only fills the catalog and the map proposals).

## 2. The scan, in one subagent

The harvest is heavy reading, so by default it runs in one subagent ([R-AGT-01]) that is read-only: it edits no source and writes nothing into the kit, only its findings in `<tmp>/eos/e2e-kit/<project>/harvest/`, and returns as [R-AGT-02] says. Read-only is prose only (the brief), because no agent type both writes its findings and cannot edit source. Its brief names the sources above and the kit folder. It returns:
1. **Support candidates**: each helper that recurs in two or more runs (the login and tenant picker, navigation, widget wrappers, API calls that create or cancel data, waits for a known trap), one file per candidate with the best version, its source paths and how many runs used it.
2. **Spec candidates**: each spec that proved a criterion or a reproduction (its run's matrix or evidence says so), with its area (the screen or route it drives), its source path and the commit it ran at.
3. **Map facts**: which login (by env-var name, `references/catalog.md`) reached which tenant or role, and which failed, each with its run.
4. **Catalog facts**: test data that existed or was missing where, with the helper or call that made it; locator traps with the locator that worked.
5. **The area list**: the areas found, each with its spec count. The main thread prints it before any promotion, and it is the list the smoke and the promotion use.

## 3. Folding into the kit

The main thread writes, from the subagent's files:
- `adapter/index.ts` first, one section per capability from the helpers runs proved most often (its fields in the capability docs); then `identities.ts` from the map (a `home` tenant fails the setup until `adapter.tenant` is filled), `support/page-prep.ts`, a screen class per area over `pages/components.ts`, and `DEFAULT_TARGET` in `support/env.ts` (the map's default target);
- support candidates into `support/`, `pages/` and `api/`, rewritten to the kit's conventions (`references/architecture.md`), each file's header naming its source paths;
- spec candidates into `specs/quarantine/<area>/`, rewritten to import from `fixtures` and to make their data through `api` with the run tag. Every candidate of an area on the sheet that proved a criterion is rewritten there through the kit's helpers, or named with its reason (a one-way write, data no identity reaches, a flow the kit lacks), never only counted (SKILL.md, Gotchas);
- each multi-step flow that recurs in the candidates or in the area's product map (make a record and see it, assign it, move it through its states, change a setting and restore it) as one helper on the area's page object or in `api/`, with its recipe in the kit's `docs/recipes/<action>.md` (`playbooks/e2e-kit/assets/kit-template/docs/recipes/README.md` gives the shape), a green spec that runs it, and the recipe named in the area's catalog row; the area's product map (`knowledge/areas/<area>.md`) gets a `Kit:` line back;
- map facts as a proposal to the owner for `environment.md` (the map is owner-curated); the accepted ones mirrored in `identities.ts`;
- catalog facts into their area's file with `npm run learn`, each with its proof line and `harvest` as the proof kind (`proved: <date> harvest by <spec or command>`, or `observed:` when nothing ran it). What is worth writing, and why, is stated once in `retro.md` §2a. The harvest works in its own kit worktree and merges it by rebase like a run (`retro.md` §4). The traps of the project's area files hold only this project's traps (`references/ui-traps.md` says where each trap lives), and `npm run brief -- all` keeps each area within 3k characters.

## 4. Promotion

A spec candidate moves from `specs/quarantine/` to `specs/regression/<area>/` only after it passes once against the target the map names for it, headless, with the kit's saved logins: `E2E_QUARANTINE=1 npm run run -- --project=quarantine <area>/` (the quarantine project exists only with that variable, so it never runs with the specs). A spec that fails stays in `specs/quarantine/` with its failure in one line (selector, data, environment, or a real defect: `SKILL.md`, Hard limits). A spec whose run wrote on a shared environment is promoted only when its writes are tagged and cleaned. Every pass and fail, the target and the processes started and stopped, go to `harvest-log.md` ([R-EVID-01], [R-OPS-01]); the kit's git commits the result.

## 5. Coverage

What the kit lets a run do, measured against what the product asks, so the sheet and the hand-back show the gap rather than a file count. The main thread writes one table at `build` and at each `harvest`, from:
- the **flows** of each area's product map (the Flows section of `knowledge/areas/<area>.md`, plan 068 D8), or, with no map, the actions the area's candidates repeat;
- the **requirements** the scan found in the runs' reports (a recurring cause of lost time, with the runs that show it).

Each row is met (a helper or recipe and a green spec that runs it), partial (a helper with no spec, or a spec that writes the steps inline), or missing, with the reason. The G-KIT sheet shows the flow coverage as a percentage per area and overall, the harvest log line records it, and a later harvest compares with it. An area on the sheet ends with at least one behaviour spec: a regression spec that asserts what the product does on that screen, not that the kit can reach it.
