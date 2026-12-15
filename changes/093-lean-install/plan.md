# Plan 093: a leaner team install, and limits named as a team session holds them

Status: built and committed on 2026-12-15 (not pushed); the owner's yes was "do the cleanup of what is not needed and improve what is not aligned; go ahead" in the session of the same day, after a read-only audit of the installed pack in the same session. Size M. Estimate: 270 minutes (probable: starting values of `playbooks/_shared/estimating.md` §2).

**Request** (Portuguese, translated): "After installing engineering-os in some repositories I saw it is very large, with many files. Analyse which are really needed and which we may clean up, and which do not follow our good practices." Then: "Do the cleanup of what is not needed and improve what is not aligned. Go ahead."

## Why

Measured on 2026-12-15 at `a0b3c7a` by building the pack (`pack.mjs --out`) and installing it in a scratch repository. Every figure is confirmed.

| Finding | Evidence |
|---|---|
| A repository install wrote 674 files (5.3 MB), of which 300 were unique (2.3 MB) | A sha1 of each pack file. The 34 files of `playbooks/_shared/` were copied into each of the 12 skills: 408 files, 3.3 MB |
| Per-skill pruning of `shared/` saves nothing | Each skill reaches all 34 shared files through the links between them |
| Five shipped tools are run by no shipped skill, hook or tool | `eval/runner.mjs`, `playbooks/tool-terms.mjs`, `lib/projects.mjs`, `lib/terms.mjs`, `run-state/derive.mjs`: no reference in the pack; their callers (cron, diet, the Vault hooks) do not ship |
| `run-audit` ships to teams although it audits the playbooks for Core | Its own description: "reads the Vault and the session transcripts of this machine". `eval/calibrate.mjs` and `run-log/outcomes.mjs` serve it alone |
| The phase reader and the start-load meter ship but only measure Core's playbooks | `doc-audit`'s `check.mjs` imports `start-load.mjs` in a `try` and skips the report without it |
| The copy says limits are held by tools a team does not have | `tools/hooks/guard.mjs` named as the holder of R-GIT-01 and of worktree removal in 7 sentences; `tools/hooks/install-hooks.mjs` in 1; `tools/install-skill.mjs` in 2; the R-OUT-01 ask rules placed in `rules/index.md` (not shipped) in 8. A team's ask and deny rules are the `.claude/settings.json` that `init` writes |
| `init` writes five `Write(path)` deny rules that match nothing | Claude Code's permissions page, section "`Write(path)`, `Glob(path)`, and `Grep(path)` rules don't match": "use `Edit(docs/**)` in place of `Write(docs/**)`"; and "`Edit` rules apply to all built-in tools that edit files". Found by plan 091, left open there |

## Decisions

| ID | Decision |
|---|---|
| D1 | **One shared copy at `.claude/skills/_shared/`**, mirroring Core's `playbooks/_shared/`. A skill's `shared/x`, `{skill}/shared/x` and `shared/<placeholder>` paths become `../_shared/x` (relative to the skill folder, as before); a Core `playbooks/_shared/<file>` in a tool's or rule's text becomes `.claude/skills/_shared/x`. Only names of shipped shared files are rewritten. The pack stops when two skills' copies of a shared file differ. The plugin layout is unchanged (a plugin skill keeps its `shared/`) |
| D2 | **Out of the team pack:** `run-audit` (`profiles/team.yaml`, with its reason) and ten tools (`EXCLUDED_TOOLS`, each group with its reason). The import check of the build still fails if a shipped tool needs one |
| D3 | **Honest holders through the existing copy edits**, not a new guardrail: `PLUGIN_EDITS` gains `rel: '*'` entries, applied wherever the sentence ships. Each declares the Core files that must hold its sentence (`where`), and the build stops when one no longer does. A new git guard hook for teams is a safety net ([R-SAFE-01]) and stays the owner's (Q2) |
| D4 | **`Write(path)` deny rules retired.** `settingsFor` writes the `Edit(path)` rule only; `mergeSettings` drops exactly the five strings an earlier install wrote (`RETIRED_RULES`), so `install.mjs update` removes them from an installed repository and keeps every rule of the team. The protection is unchanged: those rules never matched |
| D5 | **The 34 doc-audit warnings stay with plan 092**, drafted the same day by another session for exactly those files (its D1 shows the 13 `read-when` warnings are false positives of the checker). This plan touches none of its files |

## Slices

| # | Slice | Done when | Estimate |
|---|---|---|---|
| 1 | One shared copy (D1): `pack.mjs`, `lib/skills.mjs` finds `_shared/` in a repository install | The pack holds no per-skill `shared/`; every shared path a skill names resolves to the one copy; a brief template renders from it under either name | 90 |
| 2 | The pack's contents (D2) | No excluded tool or playbook ships; the build's import check passes | 30 |
| 3 | Holders (D3) and a test that fails when shipped text names a tool the plugin lacks | `node --test tools/plugin/` green; the rewritten sentences read correctly in the pack | 75 |
| 4 | `Write(path)` rules (D4) | `settingsFor` has no `Write(`; an update of an earlier install removes them and keeps the team's own rules; a second run is unchanged | 30 |
| 5 | Docs, proof, review | Guide, contract, plugin README and CHANGELOG updated; a real session in a scratch install; one independent review | 45 |

## Done when

1. A repository install holds each shared playbook file once, the skills name it there, and a real Claude Code session does not list `_shared` as a skill and reads a shared file by the skill's path.
2. The team pack ships no tool that no shipped skill, hook or tool runs, and no `run-audit`.
3. No shipped text names a Core-only tool as a limit's holder or command, and the R-OUT-01 ask rules are named where a team has them; a test fails when either comes back.
4. `init` writes no `Write(path)` rule, and `install.mjs update` removes the ones an earlier version wrote.
5. Every new or changed test fails at `a0b3c7a` and passes here; the touched suites pass; an independent review leaves no Critical or High open.

## Out of scope

- The 34 doc-audit warnings (plan 092, D5).
- Updating the three client repositories already installed: each needs a session opened there ([R-PROJ-01]) and a pull request (R-OUT-01). Run there: `node <core>/tools/install/install.mjs update --root <repository>`, then review and open the PR.
- The plugin layout (`dist/plugin`), which keeps one `shared/` per skill as a plugin skill must.

## Open questions (for the owner; none blocks this plan)

- **Q1. Standing approvals for a team.** The copy still cites `rules/index.md` for standing yeses (the Kit retro's commits, `/pr-feedback` as the yes for its fixes, an orchestration wave) and the team rules' R-OUT-01 says "The standing exceptions are listed in `rules/index.md`", which a team install does not hold. Which standing exceptions a team gets is a policy decision. Recommendation: generate a "Standing approvals" section into the team rules the build writes (`tools/plugin/rules.mjs`) from the bullets of the kept rule IDs, under the preamble that already says a sentence about a part that does not ship has nothing to apply to; `--hyper`'s push exception needs your explicit yes for teams.
- **Q2. A git guard for teams.** R-GIT-01 is kept in the team profile, but a team session has neither the owner's `guard.mjs` hook nor a deny rule for `git stash`, `reset`, `checkout`, `restore` or `commit --amend`; the copy now says so ("prose only in a team install"). Adding either is a safety net ([R-SAFE-01]). Recommendation: deny rules in `settingsFor` (no new script), after checking they do not block a team's own scripts.
- **Q3. Core documents cited as provenance.** Nine sentences cite `docs/architecture/security-rule-of-two.md` §1 and six other Core documents (`outcome-contract.md`, `efficiency.md`, a research memo, `knowledge-entry.md`, ADR-0015, `project-isolation.md`) that do not ship. Each sentence states its rule; the citation is where it comes from. Recommendation: ship `security-rule-of-two.md` (it describes the team settings and phases) through `SHIPPED_DOCS`; leave the rest.

## Outcome (2026-12-15)

- Pack: 285 files and about 2.2 MB of content (was 674 files and 5.3 MB); 0 duplicated files. An install writes 296 files with its settings, CODEOWNERS and in-repo tree.
- Real session (Claude Code headless, Haiku, a scratch repository installed from this tree): `_shared` is not in the session's skill list; asked to follow `bug-resolution`'s run-contract path, the model read `.claude/skills/_shared/run-contract.md` (confirmed).
- Tests: the touched suites pass, 1,229 tests (`tools/lib`, `plugin`, `install`, `init`, `playbooks`, `doc-audit`, `artifacts`: 567; `run-state`, `run-log`: 662). At `a0b3c7a` with the new test files, 15 of 96 fail, each for a change of this plan (confirmed).
- Changed assertions, none loosened: the install test's "more than 600 files written" became "at least the pack's file count"; the D9b row of the deny-rule test asserts the `Edit(...CODEOWNERS)` rule that holds the path instead of the `Write(...)` rule that never matched, and a new assertion forbids any `Write(` rule.
- Residual (probable, minor): tool messages cite `shared/x.md §n` (for example `checks.mjs`, `ledger.mjs`); in a repository install the file is `.claude/skills/_shared/x.md`.
- Independent review, round 1 (`eos-reviewer`): 1 High, 4 Medium, 4 Low. Fixed, each with a test that fails before the fix: a shared path before a full stop was not rewritten (High: every review brief named a missing `review-standards.md`); agents got skill-relative paths; the `{installed skill}/shared/` slot was missed; two `pr-feedback` sentences still named `guard.mjs` (the test now fails on any `guard.mjs` in shipped text); `collect.mjs` counted a read of `.claude/skills/_shared/` as a product read; the run-contract sentence claimed every cited rule is in `team.md`; `doc-audit`'s description routed to `run-audit`. The fifth Medium is by design and now said: the first update of an existing install runs the installer it already has, whose merge keeps the `Write(path)` rules; `install.mjs` now prints "run the same command once more" when it replaced itself, and the field repositories are updated with Core's installer (below). Left: the earlier CHANGELOG bullet's "12 playbooks" (history), and `hyper.md`'s and `items.md`'s descriptive rows on `run-audit`.
- **Updating the three installed repositories** (each in a session opened there, then a pull request, both the owner's): `node <core>/tools/install/install.mjs update --root <repository>`, which runs this version's installer, so one run drops the per-skill `shared/` copies, the excluded files and the `Write(path)` rules.

## Log

- 2026-12-15: read-only audit of the pack and the checks in the session; the owner's yes; coordination with the session drafting plan 092 (no shared file); built, tested at the base and here, proven in a real session.
- 2026-12-15: independent review round 1 (9 findings) fixed with a test each; round 2 (`review: 2/5`): 0 Critical, 0 High, 0 Medium, 1 Low left as documented (the first in-repo update of a plan 091 install runs its old installer). Doc check of the touched docs: 0 errors of this plan (the 3 path errors of `plugin/README.md` lines 12 and 13 exist at the base).
