# Plan 067: a reusable e2e kit per project

Status: drafted 2026-11-26, size L ([R-DEL-05]: it crosses the Core and Vault store boundary and takes more than one slice; design review below, then one slice per session). The owner asked for an audit of ticket-tester ("ele parece estar muito lento"), agreed with its finding that every run rebuilds its e2e harness, then asked for research on Playwright structure and architecture, for a skill that builds an e2e kit for each project that has no e2e suite, kept in the Vault or wherever fits, reused across runs, and seeded by scanning the tests past runs already wrote. The owner then said "crie o plano para executar isso e siga em frente", taken as yes to this plan with Q1 to Q3 as recommended (recorded as assumed) and to slice 1.

## Why

The audit (2026-11-26, read-only, over one client project's ticket-tester runs; its records are in that project's Vault, under each ticket's `runs/ticket-tester-r*`; the project is `a` below):

| Fact | Label |
|---|---|
| One run (2 criteria) took 126 min: 38 min of build, lint, typecheck and unit before the first useful e2e; about 27 min lost to a login that lacked the role the criteria needed (X-BLOCKED); 26 min for a second round because the test tenant lacked the data a criterion needed; 5 proof subagents after ceiling hand-overs | confirmed (ledger, `subagents/prove-progress.txt`) |
| Another (4 criteria): 67 of 72 min in step 17, specs written by trial and error against the test environment (a UI library's pager, a control hidden at 390 px) | confirmed (ledger) |
| A third: 44 min waiting at G-ASK on 5 questions, among them which login reaches the ticket's tenant | confirmed (ledger) |
| The client repository tracks no e2e suite (its `e2e/` is in `info/exclude`); each run built a Playwright harness from nothing, in its tree, some with a `node_modules` junction into another ticket's worktree | confirmed (5 `playwright.config.ts` in the main checkout's `e2e/`) |
| The project's Vault holds 249 specs and 24 `auth.setup.ts` from past runs; the same helpers were rewritten again and again (the tenant, state-file and URL constants about 20 times each; a cancel-record call, an API call and two navigation helpers 3 times each) | confirmed (grep of the project's Vault folder) |
| A generic harness template exists in the project's `extensions/` (bound as `repro.template`) but ticket-tester never reads it, and `_shared/ac-verify.md` §2 exempts ticket-tester from "one server, one login per run" | confirmed |
| A second client project tracks a structured suite in its repository (`e2e/pages`, `fixtures`, `setup`): there the kit is the repository's suite | confirmed |

EFF-26 already named the cost: "the time went to writing specs blind, hunting data, cold servers". This plan removes the per-run rebuild instead of tuning around it.

## Decisions

- **D1. Where a kit lives.** A repository with a tracked browser suite: the kit is that suite (`e2e` binding), and the skill writes only the catalog (D4) and binds it. A repository without one: the kit is a folder of the project's Vault, `projects/<id>/e2e-kit/` (a runtime, not a method delta, so not under `extensions/`), local-only by the Vault's default deny for client projects, and its own local git repository with no remote, so a change to its support has history, a diff and a revert, and a run records the kit commit it used. Machine-local runtime never enters the Vault or its backup: `node_modules` is installed once in the kit folder and hidden from git, search and backup (`.gitignore`, `.ignore` after its re-include, `tools/vault/backup.mjs` skip list, which also skips `.env*`); login values come only from the process environment; login state lives under `<tmp>/eos/e2e-kit/<project>/auth/<site>/<identity>.json`, keyed by site because a saved login works only on the origin it was saved on; test output lives under `<tmp>/eos/e2e-kit/<project>/out/<run>/`, one folder per Playwright invocation, because Playwright empties its output folder when it starts and two sessions share the kit. `node_modules` changes only in `build`, never while a run uses the kit (EFF-32). Accepted gap: the Vault backup skips `.git` at every depth, so it keeps the kit's files but not their history; a lost kit is rebuilt from its files and the next `harvest`.
- **D2. A kit is independent of worktrees.** Its specs drive the app through the browser and its API only and import no application code, so one installed kit runs against any target by `baseURL`: a local stack started from any tree, at the subject or the base, or a deployed environment. No run makes a harness, copies a config or links a `node_modules` again. Its page objects follow the current UI; a base run that fails on a selector instead of the assertion is the test's failure under the existing red-at-base rule, never a red.
- **D2a. Who changes what.** A run writes only `specs/tickets/<KEY>/`; support, page objects, API helpers and the regression shelf change only through `build` and `harvest`, each as a commit of the kit's git with its `harvest-log.md` line (what passed, on which target, the PIDs it started and stopped).
- **D3. Architecture** (the standard is `playbooks/e2e-kit/references/architecture.md`, written in slice 1 from the research): Playwright test fixtures that expose small page objects; one setup project per identity that saves its `storageState` and is reused until it expires; API helpers that create and clean the data a spec needs instead of clicking through it; user-facing locators; tags by area; two spec shelves, `specs/regression/<area>/` (kept, run by tag) and `specs/tickets/<KEY>/` (a run's own specs, promoted by the harvest).
- **D4. Maps stay canonical; the kit keeps kit facts.** Identities, environments, the health probe and permissions stay in the project's `environment.md`, the owner-curated map the playbooks already read; `build` proposes there what the harvest learned (which login reaches what, by env-var name), and `identities.ts` mirrors that section as data. The kit's `catalog.md` keeps only what is about the kit: areas and their specs and page objects, test-data recipes (what exists, what is missing, the helper that makes it), locator traps; it links to the map and repeats none of it ([R-SSOT-01]). Env-var names only, never a value.
- **D5. Seeded by a harvest.** A read-only scan of the project's run folders, archives and the repository's own e2e folders: helpers that recur across runs become kit support, each with its source paths; specs that proved a criterion become regression candidates by area. A candidate lands in `specs/regression/` only after it passes once against the target the catalog names; otherwise it waits in `specs/quarantine/` with its failure. The harvest runs again later to fold in new run specs.
- **D6. Playbooks use a bound kit** (slice 3): `e2e_kit` is a new binding; when it is bound, a run writes its specs in the kit's `specs/tickets/<KEY>/`, uses the kit's logins and helpers, reads the map and the catalog at readiness, records the kit commit it used, and leaves its specs for the next harvest. ticket-tester gets "one server per tree and target, one login per identity and target" (it needs a base stack, so not one server per run), and a "verify on TEST" default for a merged, deployed subject with green CI and a closed dev run. `_shared/workspace.md` §2b and `_shared/ac-verify.md` §2 and §3 change with it, since today they keep a reproduction spec in a detached tree until it is promoted into a tracked suite. Every record a spec creates on a shared environment carries the run tag and is cleaned by tag when the run ends.

## The skill (slice 1)

`playbooks/e2e-kit/`, `eos-kind: skill`, no run folder and no ledger (EFF-19): it writes only the kit and its catalog, in the session of the project they belong to ([R-PROJ-01]).

| Mode | What it does |
|---|---|
| `build` | detects whether the repository tracks a suite (D1); scaffolds the kit from `assets/kit-template/`; runs the harvest (D5) in one read-only subagent; writes the support, the catalog and the regression candidates; installs once; smoke: each identity's login and one spec per area against the catalog's target; binds `e2e_kit` in `project.yaml` |
| `harvest` | folds the run specs written since the last harvest into the kit (D5) |
| `doctor` | the smoke alone: reports a login, a helper or an area that no longer passes |

## Slices

| Slice | Size | Where | What | Done when |
|---|---|---|---|---|
| 1 | M | Core, this session | the skill (SKILL.md, references `architecture.md`, `harvest.md`, `catalog.md`, `assets/kit-template/`), the `e2e_kit` binding in `_shared/workspace.md` and the bindings PRD, `stores-and-layout.md`, the start-work route row, `tools/vault/backup.mjs` skips `node_modules` and `.env*` (test first), the Vault `.gitignore` and `.ignore` lines; `tools/playbooks/e2e-kit-skill.test.mjs` first | `node --test tools/playbooks/` and `tools/vault/backup.test.mjs` pass; the template scaffolded into a scratch folder installs, typechecks, and against a local fake app logs in once, then a second invocation reuses the saved login (the setup's `login` annotation says `reused`); the e2e-kit test's client-name check passes; the post-commit install puts `e2e-kit` in the skills folder |
| 2 | M | a session opened in project `a`'s repository | `/e2e-kit build` there: harvest, kit, catalog, map proposals, binding | the area list the harvest printed, fixed before the promotion; every identity in `identities.ts` logs in once and a second spec reuses it with no new login; at least one regression spec per listed area passes on TEST; one spec passes against a local stack started from a ticket tree and fails or passes as expected against one from a detached base tree, with no install or link in either tree |
| 3 | M | Core | D6, tests first in `ticket-tester-skill.test.mjs`, `bug-resolution-skill.test.mjs`, `feature-development-skill.test.mjs`; `workspace.md` §2b, `ac-verify.md` §2 and §3; the `repro-template` retired into the kit (not before, so `repro.template` never points at nothing); its sheet carries a replay of the three audited runs with the kit (EFF-29) | those tests pass; `ac-verify.md` §2 names ticket-tester under the per-tree, per-target rule |
| 4 | S | project `a` | the next three ticket-tester runs measured against the table in Why | wall time per phase recorded in that project's metrics; an EFF row only after (EFF-29) |

Each slice gets its own sheet and the owner's yes ([R-SCOPE-01]); slice 3 lands after slice 2 so it is checked against a real kit.

## Questions (taken as recommended, recorded as assumed)

- **Q1. Name.** A) `e2e-kit` (recommended: says what it makes); B) `e2e-foundation`.
- **Q2. A repository that tracks a suite.** A) the kit is that suite, the skill adds only the catalog (recommended, [R-SSOT-01]); B) a Vault kit beside it.
- **Q3. Harvested specs.** A) promoted only after one green run on the target, the rest quarantined (recommended: a spec of an old commit can be wrong today); B) promoted as they are.

## Out of scope

- Writing kits for projects other than `a` (each is its own slice 2, in its own session).
- ticket-tester's sheets, verdict and P6 beyond D6.
- CI for a kit: it runs on this machine only.

## Design review (2026-11-26, `eos-reviewer`, deep, read-only)

Round 1: 0 Critical, 4 High, 7 Medium, 2 Low, all probable; every one taken into this text.
- High: one kit shared by concurrent sessions would collide on Playwright's output folder, on one saved login serving two origins, and on a reinstall under a running run: D1 (output per invocation, state per site, `node_modules` only in `build`).
- High: an unversioned kit in a git-denied Vault folder has no history or revert, and its page objects follow HEAD's UI: D1 (its own local git), D2 (a base selector failure is the test's failure), D2a.
- High: the Vault's `.ignore` re-includes `projects/**`, so a `.gitignore` line alone leaves `node_modules` in every search: D1, slice 1.
- High: ticket-tester's exemption exists because it needs a base stack: D6 (per tree and target).
- Medium: the backup would copy `node_modules` and a `.env`: D1, slice 1. `repro.template` would point at nothing between slices 2 and 3: slice 3. D4 conflicted with the maps: D4 rewritten. D6 contradicted `workspace.md` §2b: slice 3 names it. The Done when items named no command and did not test D2: slices 1 and 2. Shared TEST data: D6 (tag and clean). EFF-29: slice 3's replay.
- Low: a skill with no ledger still starts servers and promotes on a claim: D2a's `harvest-log.md`, and the session writes its run note (R-LEARN-01). `extensions/` is for method deltas: D1 (`projects/<id>/e2e-kit/`).

## Slice 1 log

- 2026-11-26. Tests first: `e2e-kit-skill.test.mjs` 9 of 9 red, the backup case red, before any skill file. Proof of the template, in a scratch folder against a fake login app on a local port: it installs; `tsc --noEmit` is clean and fails on a planted error; three smoke invocations made one login, the second and third reported `reused`; with TTL 0 it signs in again. That proof found a defect: inside a test, `newContext` inherits the project's `storageState`, so the sign-in context opened already signed in and never showed its form; it now signs in from an explicit empty state.
- Review 1/5 (`eos-reviewer`, deep): 0 Critical, 4 High, 8 Medium, 1 Low. High, all fixed: a rejected login passed setup (it now fails by env-var name); no command could run a quarantined spec (a `quarantine` project under `E2E_QUARANTINE=1`); Build had no branch for a tracked suite (steps 2, 3 and 9 only); client names in this plan and in a test's literal list (placeholders here; the pre-commit term check covers registered terms, so the test lists none). Medium, fixed: per-project `testDir` and `testIgnore` instead of unanchored regexes; a `login:<name>` annotation from `asIdentity`; the saved state written aside and renamed; `--last-failed` reads the folder `E2E_OUT` names; `projects/*/e2e-kit/` always ignored by the Vault; G-KIT moved before any write, with estimate and Done when; the run note on every exit; old output folders pruned by `doctor`; `.env*` in the backup. Medium, accepted: the backup keeps the kit's files, not its git history (D1). Medium, partly: the config's project routing is proved by running it (the slice's proof), not by an offline regex test.
- Proof round 2, against the fake app: two identities made 2 logins on the first run and 0 on the second (every `login:<name>` `reused`); a full run did not run the quarantine spec; `E2E_QUARANTINE=1 --project=quarantine` ran it; a wrong password failed the setup with `login rejected for E2E_USER` and no spec ran (confirmed).
- Review 2/5 (recheck): H1, H2, H4 fixed; H3 fixed for Build, but Harvest still ran the write steps on a tracked suite (High, new) and no step wrote that path's catalog (Medium); both fixed in SKILL.md §2 step 9 and §3, with test lines. 1 High against round 1's 4: not worse.
