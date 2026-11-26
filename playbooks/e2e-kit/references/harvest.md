# Harvest: seed a kit from the tests past runs wrote

Read when: `build` reaches its harvest step, or the owner asks for `harvest`. A first build reads every source; a later harvest reads only the runs closed since the last line of the kit's `harvest-log.md`.

## 1. Sources

Read-only, in the active project's scope only ([R-PROJ-01]):
- the project's run folders in the Vault: `projects/<id>/tickets/*/runs/*/` (`evidence/`, `work/specs/`, `evidence/repro/`), and `projects/<id>/archive/e2e/`;
- the git-ignored e2e folders of the project's checkouts and worktrees (the `repro` binding's `dir`), never their `node_modules`;
- the repository's tracked suite, when there is one (then the kit is that suite: the harvest only fills the catalog and the map proposals).

## 2. The scan, in one subagent

The harvest is heavy reading, so it runs in one subagent ([R-AGT-01]) of a read-only type (`eos-investigator`'s tools, no edit to any source), from a brief with: the sources above, the kit folder, and the return contract (at most 15 lines; its findings in `<tmp>/eos/e2e-kit/<project>/harvest/`). It writes nothing into the kit itself. It returns:
1. **Support candidates**: each helper that recurs in two or more runs (the login and property or tenant picker, navigation, widget wrappers, API calls that create or cancel data, waits for a known trap), one file per candidate with the best version, its source paths and how many runs used it.
2. **Spec candidates**: each spec that proved a criterion or a reproduction (its run's matrix or evidence says so), with its area (the screen or route it drives), its source path and the commit it ran at.
3. **Map facts**: which login (by env-var name) reached which tenant, property or role, and which failed, each with its run; never a value.
4. **Catalog facts**: test data that existed or was missing where, with the helper or call that made it; locator traps with the locator that worked.
5. **The area list**: the areas found, each with its spec count. The main thread prints it before any promotion, and it is the list the smoke and the promotion use.

## 3. Folding into the kit

The main thread writes, from the subagent's files:
- support candidates into `support/`, `pages/` and `api/`, rewritten to the kit's conventions (`references/architecture.md`), each file's header naming its source paths;
- spec candidates into `specs/quarantine/<area>/`, rewritten to import from `fixtures` and to make their data through `api` with the run tag;
- map facts as a proposal to the owner for `environment.md` (the map is owner-curated); the accepted ones mirrored in `identities.ts`;
- catalog facts into `catalog.md`, each with its source.

## 4. Promotion

A spec candidate moves from `specs/quarantine/` to `specs/regression/<area>/` only after it passes once against the target the map names for it, headless, with the kit's saved logins: `E2E_QUARANTINE=1 npx playwright test --project=quarantine <area>/` (the quarantine project exists only with that variable, so it never runs with the specs). A spec that fails stays in `specs/quarantine/` with its failure in one line (selector, data, environment, or a real defect to report, never to fix here, [R-SCOPE-03]). A spec whose run wrote on a shared environment is promoted only when its writes are tagged and cleaned. Every pass and fail, the target and the processes started and stopped, go to `harvest-log.md` ([R-EVID-01], [R-OPS-01]); the kit's git commits the result.
