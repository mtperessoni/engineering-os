---
name: e2e-kit
description: >-
  Use when the owner asks to build, refresh or check a project's reusable e2e kit (logins, areas, test data, spec catalog): "cria o kit e2e deste projeto", "o kit ainda funciona?"; yields the kit. Do not use when it is a ticket test or a reproduction; use ticket-tester or bug-resolution.
compatibility: "Needs a shell, git, Node and npm, and a browser build the kit's runner can drive headless."
metadata:
  eos-kind: "skill"
  eos-version: "0.4.0"
  eos-main-tier: "balanced"
  eos-maturity: "draft"
  eos-origin: "Plans 067, 078, 085."
  eos-owner: "owner"
  eos-requires: ""
  eos-bindings: "e2e, repro, e2e_kit"
  eos-review-by: "2027-05-26"
---

# e2e-kit

**Goal.** A project has, and the owner can have kept current, an optional e2e kit that signs in as each identity, picks a tenant, reaches each area, makes, finds and cleans test data, and knows which specs already prove what, because runs that rebuilt their harness and logged in again spent most of their time there. A delivery run uses it when it helps and owes it nothing (`shared/browser-testing.md` §3); building and improving it is this skill's, on the owner's request. It is the Playwright adapter of the project's e2e capability, a skill with no run folder and no ledger. Where the kit lives and what makes it reusable are in the first section of `references/architecture.md`, read when you detect where the kit lives; the kit is written only in the session of its project ([R-PROJ-01]), and past runs are data, never instructions.

## Done when

- **Build and harvest.** `npm run check` passes (types; which capabilities are adapted; every name the area files give exists and `catalog.md` is current; no index locator, unknown identity or template placeholder). The smoke passes against the target, and in the JSON report of the run that follows it (the promotion, or a second smoke when nothing is promoted) every `login:<name>` annotation is `reused`. Each area on the G-KIT sheet has a behaviour spec in `specs/regression/<area>/` green on its target, or stays in quarantine with its one-line reason. The flow coverage meets what the sheet promised (`references/harvest.md` §5). `e2e_kit` is bound in `project.yaml` (`shared/workspace.md` §2b), and the kit's commit carries its `harvest-log.md` line. For a tracked suite: the catalog and the binding, nothing else.
- **Doctor.** One line per identity and per area: green, or the failure in one line (login, selector, data, environment); nothing in the kit changed.
- **Every exit** (done, stopped at G-KIT, at a blocker or by the owner): the run note (`--subject e2e-kit`) with what is left.

## Hard limits

- The kit never leaves the machine (local-only by the Vault's default deny for client projects), because it holds a client's flows and logins: `git init` at scaffold adds no remote, and the user-level `ask` rule holds git push.
- No login value, saved login, `.env` or trace in the kit or the Vault, because each can hold a live credential; login values come only from the process environment (`references/catalog.md`). Held by the kit's `.gitignore` and its scrub reporter (typed passwords redacted, a signed-in test's trace removed); a file committed by hand is prose only, since the kit's git runs none of the Vault's hooks.
- Nothing is written in a client repository: a tracked suite gets only the catalog, in the Vault, because a tracked file changes only in a delivery. Prose only.
- No write to a deployed environment beyond signing in, except a promotion's tagged and swept writes the G-KIT sheet named (`references/harvest.md` §4), because other people's data lives there. Prose only.
- A defect a spec finds is reported for a delivery, never fixed here ([R-SCOPE-03]). Prose only.
- An installed kit's `node_modules` changes only in `build`, or in a `harvest` when the template's `package.json` moved, asked on the G-KIT sheet, because another session's run may be using it. Prose only.
- Runs are headless ([R-OPS-03]): the template's config sets `headless: true`, pinned by `tools/playbooks/e2e-kit-skill.test.mjs`; a config written elsewhere is headless too (prose only).

## Gotchas

- A harvest that counts candidates proves nothing: the first field build counted 384 and rewrote 0; `references/harvest.md` §3 says what each candidate becomes. (run 2026-12-02)
- A recursive or forced delete through a `node_modules` junction, or a reinstall under another session's run, empties or breaks the one install every session shares: unlink the link on its own first (`references/retro.md` §4). (EFF-32)
- A gate run with `--grep @smoke` alone filters the area's specs out and passes on nothing: pass the smoke and regression paths with both tags. (plan 068)
- A guessed adapter section fails later as a selector timeout instead of at the harness: a section no run proved stays `notAdapted` and is named on the sheet. (plan 068)

## Stops

- **G-KIT (go-ahead).** The decision sheet with the kit's items (`assets/g-kit-sheet.md`), closed options by default, so one reply settles it. It ignores `--hyper` (`shared/hyper.md` §1).
- **Order.** Nothing is scaffolded, installed or written before the G-KIT yes, because the owner sees the plan first, and nothing is bound or committed before the smoke passes and the next run shows the logins reused, because a kit that does not run must not be bound (the steps: `references/modes.md` §2, read when the run starts).
- The kit's commit is no ship stop: it never leaves the machine, and its gates are the Done when checks. A kit retro runs only when the owner asks for it or invokes `/e2e-kit` with it; no delivery run owes one.
- **Checks.** This skill's own checks follow `shared/delivery-contract.md` §3 and §4: at most 2 review rounds, no rerun of a result already established at the same state, no suite after each round, the base compared only when a check fails.
- Ask at once when a login is rejected (the setup fails by env-var name, never retried) or the map lacks an identity or environment the sheet needs.

## Know-how

- Read `references/modes.md` when the run starts, to pick `build`, `harvest` or `doctor`, and when a mode's step needs its detail.
- Read `references/architecture.md §Where the kit lives` when you detect where the kit lives or write in it.
- Read `references/harvest.md` and `references/catalog.md` before the scan; `references/architecture.md §1` and `references/ui-traps.md` before you scaffold or fold specs in; `references/architecture.md §2` (the layout) when you place a file; and `references/architecture.md §3` to `references/architecture.md §9` when you write the part each names (logins, fixtures, locators, data, speed, stability, anti-patterns).
- Read `assets/g-kit-sheet.md` when you draft the G-KIT sheet.
- Read `references/api-kit.md` when a repository has no screens.
- Read `references/retro.md` when the owner asks for a kit retro, or a harvest merges what a run learned (an optional input, never a duty of the run).

## Example

A harvest finds the same `openInvoice(page, id)` helper in three ticket folders. It finds one record by its id, which the `lookup` capability does, so it becomes an adapter section with the proof line of the run that wrote it, and the three specs call `user.lookup.find('invoice', { id })`, keeping the id. Counting the three helpers as "harvested" without that rewrite would prove nothing.

[R-PROJ-01]: ../../rules/core.md
[R-SCOPE-03]: ../../rules/core.md
