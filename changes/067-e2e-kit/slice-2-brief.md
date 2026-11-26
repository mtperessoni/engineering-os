# Plan 067, slice 2: the first real kit (brief for project `a`'s session)

Run in a session opened in project `a`'s repository ([R-PROJ-01]); this session cannot edit it. Slices 1 and 3 are in Core (`9633ffa` and the slice 3 commit); the eval of slice 4 is `evals/e2e-kit/`.

**Goal.** Run `/e2e-kit build` for project `a`: a Vault kit at `projects/<id>/e2e-kit/`, the `e2e_kit` binding in its `project.yaml`, a catalog seeded from its past runs.

**Scope, in order.**
1. `/e2e-kit build`: its G-KIT sheet is the slice's decision sheet. The harvest reads the run folders of the last ticket-tester, bug-resolution and feature-development runs that wrote browser specs, and their `evidence/repro/` copies.
2. Fold the about 30 e2e lines of that project's `inbox.md` into the catalog's Locator traps and Test data (D11), each line cited by its run, then remove them from the inbox on the owner's yes.
3. Fix the maps' contradiction between ports 3000 and 3001 (D10), from the repository's own config, in `environment.md`.
4. Retire the `repro-template` binding into the kit: `repro.template` points at the kit's `specs/tickets/` pattern, so no binding points at nothing.
5. Smoke twice against the local stack and once against the test environment, read-only; record logins and `reused` in `harvest-log.md`.

**Done when.**
- `/e2e-kit doctor` passes, and the second smoke run reports every `login:<name>` as `reused`.
- `project.yaml` binds `e2e_kit`; `environment.md` names one port per service.
- The catalog lists the inbox's e2e lessons with their runs; the inbox keeps none of them.

**After it.** Offer the owner a `run-audit` over the runs since 2026-11-19 (D11); slice 5 then measures the next three ticket-tester runs against the table in the plan's Why.
