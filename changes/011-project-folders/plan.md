# Plan 011: one Vault folder per project

Status: done on 2026-11-07 (session engineering-os-83); approved by the owner the same day. Size L because it moves three stores and changes safety nets (R-DEL-05). The owner chose to run the plan and all slices in this session; the Log below is the handoff if the context is compacted.

## Goal

Everything about one project sits under `projects/<id>/`, beside the knowledge that is already there:

```
<Vault>/projects/<id>/
  project.yaml, INDEX.md, conventions.md, environment.md, learnings/, extensions/, evals/ …   (unchanged)
  tickets/<subject>/runs/<playbook>-r<N>/   run state (was <Vault>/tickets/<id>/<subject>/runs/, plan 009)
  tickets/<subject>/logs/                   session digests and notes.yaml (was <Vault>/tickets/<id>/<subject>/logs/)
  metrics/<kind>/                           evals, runs, patterns of this project (was <Vault>/metrics/<kind>/<id>/)
  archive/memory/                           archived harness memory (was <Vault>/archive/memory/<id>/); archive/e2e/ stays
```

Work with no registered project goes to `projects/_unregistered/` (no `project.yaml`, so the registry skips it). Evaluation runs go to `projects/fixture/tickets/`. Results that belong to no project (`metrics/evals/efficiency/`, `metrics/evals/skill-creator/`, `metrics/reports/`, `metrics/history/`) stay in the Vault's `metrics/`.

Knowledge stays loaded on demand: `tickets/`, `metrics/` and `archive/` hold no `INDEX.md`, so the knowledge search (bootstrap: the project's `INDEX.md` files, at most three entries) never reaches them.

## Owner decisions (2026-11-07)

| # | Decision | Choice |
|---|---|---|
| D1 | Layout | as above; supersedes plan 009's `tickets/<id>/` root |
| D2 | Safety nets (R-SAFE-01) | yes: the Vault `.gitignore` keeps `projects/*/tickets/`, `projects/*/metrics/` and `projects/*/archive/memory/` denied even for a cleared project (`!projects/<id>/`), as today each root needed its own allow line; evidence binaries are ignored under any `**/tickets/**` (and `runs/**`); the legacy root denies (`tickets/*/`, `runs/*/`, `archive/memory/*/`, `metrics/*/*/`) stay. LC-23 needs no change: `projects/<id>/` is already keyed. |
| D3 | Project id `a` | kept; a readable alias is a separate delivery |
| D4 | Sessions | plan and slices in this session |

## Slices

1. **Core code and safety nets** (tests first): `tools/run-log/log.mjs`, `tools/run-state/{audit,kpi,ledger}.mjs`, `tools/which-lite.mjs` (one scope line), `tools/baseline/baseline.mjs` (`metrics/runs`), `tools/diet/{memory-archive,diet,proposal}.mjs` (`archive/memory`), `tools/vault/templates/{gitignore,ignore}`, `tools/vault/lc23.test.mjs` (a cleared project keeps tickets, metrics and archived memory ignored; the approval record moves to this plan).
2. **Docs**: run contract §4, DoD log commands, RUN-LIFE-06, architecture (stores and layout, isolation, taxonomy, security, knowledge lifecycle), glossary, evaluation standards, authoring standard, eval graders.
3. **Vault**: replace the live `.gitignore` and `.ignore`; move `tickets/<id>/` to `projects/<id>/tickets/`, `metrics/<kind>/<id>/` (registered ids, plus `_unregistered`) to `projects/<id>/metrics/<kind>/`, and `archive/memory/<id>/` to `projects/<id>/archive/memory/`; check the counts; remove only emptied folders; run `audit` and LC-23.

## Out of scope

The id rename (D3); the cockpit of plan 010 (its session is told the new paths); history docs (`changes/001-phase-0/` to `changes/010-orchestrator-cockpit/`, `docs/roadmap/`, `docs/research/`, `docs/archive/`).

## Approved Vault templates (D2)

The owner approved these files on 2026-11-07. `tools/vault/lc23.test.mjs` checks that `tools/vault/templates/` carries them verbatim (this plan replaces plan 009 as the approval record). A later change to a template needs a new approval record.

`gitignore`:

```
# Default deny for client-bearing paths (stores-and-layout, Vault remote). Slice 0.1c; project folders since plan 011.
# Each cleared project gets one `!projects/<id>/` line, added by the owner in a reviewed edit (LC-23 also needs
# `remote: allowed` in its project.yaml). No line ever names a local-only project. A cleared project's tickets, metrics
# and archived memory stay denied below: each needs its own reviewed allow line, as each root did before.
projects/*/
projects/*/tickets/
projects/*/metrics/
projects/*/archive/memory/
tickets/*/
runs/*/
archive/memory/*/
metrics/*/*/
metrics/reports/
metrics/history/
os-plan/
inbox/
local/

# Never tracked, in any project: evidence binaries, browser sessions, test output.
**/tickets/**/*.png
**/tickets/**/*.jpg
**/tickets/**/*.jpeg
**/tickets/**/*.gif
**/tickets/**/*.webp
**/tickets/**/*.webm
**/tickets/**/*.mp4
**/tickets/**/*.zip
**/tickets/**/*.har
**/tickets/**/*.trace
runs/**/*.png
runs/**/*.jpg
runs/**/*.jpeg
runs/**/*.gif
runs/**/*.webp
runs/**/*.webm
runs/**/*.mp4
runs/**/*.zip
runs/**/*.har
runs/**/*.trace
**/.auth/
*storageState*.json
test-results/
```

`ignore`:

```
# Read by ripgrep, not by git (ADP-08): re-includes the project-keyed paths that .gitignore hides, so Claude Code's Grep
# finds them. Searches are rooted at the active scope folder, never at the Vault root. Names no project.
!projects/**
!metrics/*/*/**
# Still hidden from search: browser sessions and test output.
**/.auth/
*storageState*.json
test-results/
```

`gitattributes` (unchanged):

```
# Every text file is LF in the repository and in every checkout, whatever core.autocrlf says.
* text=auto eol=lf
# Append-only logs from two machines merge without conflict (stores-and-layout rule 4).
*.jsonl merge=union
```

## Log

- 2026-11-07: plan written; slice 1 started.
- 2026-11-07: the session ended mid-slice 1; a new session found baseline and memory-archive applied and diet/proposal not yet, finished them, then ran slice 2.
- 2026-11-07: slices 1 and 2 done. 218 tests green (which-lite, vault, run-state, baseline, diet, run-log, hooks); doc-audit and `build.mjs --check` with no error. review: 1/5, with no Critical or High findings; M1 fixed with a test (kpi walked a project's eval cases and archives as runs; it now walks only `tickets/`). The Low doc gaps were fixed: unregistered logs, the D2 rule stated in stores-and-layout, taxonomy's eval home, and the doc-audit grader path. Left as noted: audit run ids omit the `tickets/` segment (`p/<subject>/runs/<run>`), and kpi ids keep it; the new lc23 safety test passed on its first run because the templates were written before it, so no red was recorded for it. Committed as d1b4415.
- 2026-11-07: slice 3 done. The live Vault `.gitignore` and `.ignore` matched the plan 009 templates and were replaced (Vault commit cfca5aa; LC-23 `--staged` clean; `git check-ignore` confirms that a project's tickets, metrics and archived memory, and `_unregistered`, are ignored). 489 files were moved file by file: 484 moves, and 5 digests already rewritten by hooks at the new place kept the newer copy. No notes merge was needed. 494 files are at the targets, and `tickets/` and `archive/` are gone from the Vault root; `metrics/` keeps only `evals/efficiency` and `evals/skill-creator`. `audit --projects` reports only the 2026-11-06 dry-run folder, which has been outside the contract since before plan 009. Found, not touched: four orphaned `*.tmp` digest files left by run-log writers that died (PIDs gone). Status: done.
- 2026-11-07, follow-up with the owner's go-ahead. Audit run ids now carry the `tickets/` segment (`<p>/tickets/<subject>/runs/<run>`), the real path below `projects/` and the same id kpi prints; tests were red first, and run-state now passes 81/81. The four orphaned `*.tmp` files were deleted after checking that their writers were gone and that each session's final digest exists. The cockpit (plan 010) had already been switched to `projects/<p>/tickets/` by its session. The untracked ticket-tester PRD now points at RUN-LIFE-06 (not committed; it is another session's work).
- 2026-11-07, at the owner's request: the slice 0.6b dry-run folder (no `state.yaml`, no ledger; its outcome is recorded in `changes/001-phase-0/plan.md` and in the project's `0.6b-candidates.md`) was moved, all 7 files, from its subject's `runs/` in `projects/a/tickets/` to `projects/a/archive/dry-runs/`. `audit --projects` on the live Vault now reports 0 runs and 0 problems.
