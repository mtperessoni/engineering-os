# Architecture of an e2e kit

Read when: a run detects where the kit lives or writes in it (that section alone), `build` scaffolds a kit, `harvest` turns run specs into kit code, or a run writes a spec in a bound kit and needs the kit's conventions.

Contents: Where the kit lives · 1 Principles · 2 Layout · 3 Logins · 4 What the code does not show

## Where the kit lives

A repository that tracks a browser suite (an `e2e` binding, or a tracked runner config) keeps it: that suite is the kit, and this skill writes only its catalog, at `projects/<id>/e2e-kit/catalog.md`. Otherwise the kit is `projects/<id>/e2e-kit/` in the Vault, local-only, its own git repository with no remote. Machine-local state (the saved login per site and identity, each invocation's output) lives under `<tmp>/eos/e2e-kit/<project>/`.

**What makes it reusable.** Generic capabilities under `capabilities/` over one project file, `adapter/index.ts`; the kit's `README.md` (`assets/kit-template/README.md`) routes to one guide per task, the [capability docs](../assets/kit-template/docs/capabilities/README.md) give each capability's fields and traps, and `areas/<tag>.md`, one file per area, holds this project's routes, code paths, data recipes and traps, each with its proof line (`catalog.md` is generated from them). A run that uses the kit writes its ticket specs in `specs/tickets/<KEY>/` and names what it lacked in its report. A harvest, or a Kit retro the owner asks for, may record facts with `npm run learn` in its own kit worktree, merges them and adds what the run lacked. Every other kit change happens in this skill, as a kit commit with its `harvest-log.md` line.

## 1. Principles

- **One kit, every target.** Specs drive the app through the browser and its public API and import no application code, so one installed kit runs against a local stack started from any tree or against a deployed environment, chosen by `E2E_BASE_URL`. A run that uses the kit does not copy a config or link a `node_modules`; the one exception is the run's kit worktree (`references/retro.md` §4), which links the kit's `node_modules` and unlinks that link before it is removed.
- **Learned once, reused.** A login, a selector, a data recipe or a trap found by one run can go into the kit through a harvest, so the next run may start from it ([R-SSOT-01]).
- **Fast by construction.** Saved logins, data through the API, tags to pick a slice; never more browser work than the assertion needs.

## 2. Layout

The template is the folder of `assets/kit-template/README.md`, whose Layout table says what each path holds; each file's header says the rest. `capabilities/` is Core-owned and never edited in a kit. Its files:

- Root: `assets/kit-template/playwright.config.ts`, `assets/kit-template/identities.ts`, `assets/kit-template/package.json`, `assets/kit-template/tsconfig.json`, `assets/kit-template/stack.config.json`, `assets/kit-template/.gitignore`, `assets/kit-template/.gitattributes`, `assets/kit-template/README.md`, `assets/kit-template/catalog.md`, `assets/kit-template/harvest-log.md`.
- Areas: `assets/kit-template/areas/sample.md`, `assets/kit-template/areas/all.md`.
- Capabilities: `assets/kit-template/capabilities/adapt.ts`, `assets/kit-template/capabilities/api.ts`, `assets/kit-template/capabilities/headers.ts`, `assets/kit-template/capabilities/index.ts`, `assets/kit-template/capabilities/lookup.ts`, `assets/kit-template/capabilities/navigate.ts`, `assets/kit-template/capabilities/presets.ts`, `assets/kit-template/capabilities/records.ts`, `assets/kit-template/capabilities/sign-in.ts`, `assets/kit-template/capabilities/sweep.ts`, `assets/kit-template/capabilities/tenant.ts`, `assets/kit-template/capabilities/types.ts`.
- The project's own code: `assets/kit-template/adapter/index.ts`, `assets/kit-template/api/client.ts`, `assets/kit-template/fixtures/index.ts`, `assets/kit-template/pages/app.ts`, `assets/kit-template/pages/components.ts`, `assets/kit-template/specs/smoke.spec.ts`.
- Setup and support: `assets/kit-template/setup/auth.setup.ts`, `assets/kit-template/setup/session.setup.ts`, `assets/kit-template/setup/cleanup.teardown.ts`, `assets/kit-template/support/closers.ts`, `assets/kit-template/support/env.ts`, `assets/kit-template/support/session.ts`, `assets/kit-template/support/page-prep.ts`, `assets/kit-template/support/scrub.mjs`, `assets/kit-template/support/scrub-reporter.mjs`, `assets/kit-template/support/evidence-reporter.mjs`.
- Scripts: `assets/kit-template/scripts/areas-lib.mjs`, `assets/kit-template/scripts/brief.mjs`, `assets/kit-template/scripts/catalog.mjs`, `assets/kit-template/scripts/check-kit.mjs`, `assets/kit-template/scripts/learn.mjs`, `assets/kit-template/scripts/migrate-catalog.mjs`, `assets/kit-template/scripts/run.mjs`, `assets/kit-template/scripts/session.mjs`, `assets/kit-template/scripts/stack.mjs`.
- Guides: `assets/kit-template/docs/writing-a-spec.md`, `assets/kit-template/docs/login-and-identities.md`, `assets/kit-template/docs/test-data.md`, `assets/kit-template/docs/page-objects.md`, `assets/kit-template/docs/red-triage.md`, `assets/kit-template/docs/recipes/README.md`, `assets/kit-template/docs/capabilities/README.md`, `assets/kit-template/docs/capabilities/sign-in.md`, `assets/kit-template/docs/capabilities/tenant.md`, `assets/kit-template/docs/capabilities/navigate.md`, `assets/kit-template/docs/capabilities/records.md`, `assets/kit-template/docs/capabilities/lookup.md`, `assets/kit-template/docs/capabilities/api.md`.

Specs live on three shelves: `specs/regression/<area>/` (kept, tagged `@<area>`), `specs/tickets/<KEY>/` (a run's own, until a harvest or a kit retro promotes it), `specs/quarantine/` (harvested, not green on the target; never run). Group by feature area, not by ticket, once a spec is kept ([organizing tests](https://dev.to/playwright/organizing-playwright-tests-effectively-2hi0)).

## 3. Logins

- A saved login is valid only on the origin it was saved on: one state per site and identity, outside the kit and the Vault (`SKILL.md`, Hard limits), trusted while it is fresh and the session probe passes, because a sign-in costs 5 to 15 s and more through an identity provider.
- Specs that change per-user server state in parallel need one account per worker.

## 4. What the code does not show

- **Capability layer.** The capability code is the same in every kit; the adapter holds only the mechanism (a locator, a route, an API call). A capability enters the template only when a real kit hit the gap (plan 068).
- **What `npm run check` fails:** a fixed-time wait, a `networkidle` wait, a snapshot ref, an index locator or an unknown identity on the kept shelf; the same in `specs/tickets/` is only printed as a harvest item.
- **No retries:** a pass on retry is flaky, not green. A flaky spec goes to `specs/quarantine/` with its failure.
- **One output folder per invocation.** The runner empties its output folder at start, so pointing `E2E_OUT` at a failed invocation (for `--last-failed`) deletes the trace the run cites.
- **`npm run area` filters by path as well as by tag,** which keeps committed ticket specs of unmerged changes out.
- Raise `E2E_WORKERS` only while the machine has room; each spec makes its own tagged records, so order never matters.
- An integration proved through a mock stays `probable`.
