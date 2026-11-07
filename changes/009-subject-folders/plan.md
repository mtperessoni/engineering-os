# Plan 009: one Vault folder per subject (tickets/)

Status: done on 2026-11-07 (session engineering-os-83); approved by the owner the same day. Size L because it merges two stores (runs and run logs), so it gets this short plan (R-DEL-05). The owner chose to run the plan and both slices in one session.

## Goal

Everything recorded about one subject sits in one folder:

```
<Vault>/tickets/<project>/<subject>/
  runs/<playbook>-r<N>/   run state (state.yaml, ledger.jsonl, evidence, sheets)
  logs/                   session digests <YYYY-MM-DD>-<session8>.yaml and notes.yaml
```

The subject is the ticket key (its case kept), else `pr-<repo>-<n>`, `plan-NNN`, `WIP-<branch>` or a title slug. Aggregates that span subjects (`metrics/evals`, `metrics/runs`, `metrics/patterns`, reports) stay in `metrics/`.

## Owner decisions (2026-11-07)

| # | Decision | Choice |
|---|---|---|
| D1 | Top folder | `tickets/` (non-ticket subjects live there too) |
| D2 | Run folder name | `<playbook>-r<N>`; the subject is the folder above it, and the start date is `started:` in state.yaml |
| D3 | Safety nets (R-SAFE-01) | yes: LC-23 keys `tickets/<id>/`; the Vault `.gitignore` and `.ignore` (template and live) deny and re-include `tickets/*/`, and evidence binaries under `tickets/**` stay ignored. The old `runs/` entries stay as extra protection. |
| D4 | Sessions | plan, slice 1 and slice 2 in this session |

It replaces the intermediate layout of commit 9a4f8a1 (`runs/<project>/<subject>/<date>-<playbook>-<subject>-r<N>/`).

## Slices

1. **Core** (tests first): `tools/run-log/log.mjs` (digest and note paths, and the cleanup of a session filed under another subject), `tools/run-state/audit.mjs` (walks `<project>/<subject>/runs/<run>`; checks the subject folder and the `<playbook>-r<N>` name against state.yaml), `kpi.mjs` (comment only; a test pins the depth), `which-lite.mjs` (scope line), `ledger.mjs` (reads the binary patterns from the template), `vault/lc23.mjs`, the Vault templates, the run contract, the DoD log commands, the docs and examples that give a run path or a run ID, and the eval graders. Out: the untracked PRDs of other sessions (their owners are told).
2. **Vault**: the live `.gitignore` and `.ignore`; a script moves `runs/**` and `metrics/logs/**` into `tickets/`, file counts are checked before and after, the old folders are removed only when empty, and the sweep is repeated at the end because other sessions keep writing digests. Then `audit` and LC-23 run against the live Vault.

## Out of scope

Renaming project id `a`; `metrics/` aggregates; history docs (`changes/001-phase-0/` to `changes/008-playbook-prds/`, `docs/roadmap/`, `docs/research/`, `docs/archive/`); the stale `state.md` wording of the playbook-authoring standard beyond its path.

## Approved Vault templates (D3)

The owner approved these three files on 2026-11-07. `tools/vault/lc23.test.mjs` checks that `tools/vault/templates/` carries them verbatim (this plan replaces `changes/001-phase-0/0.1c-proposal.md` as the approval record). A later change to a template needs a new approval record.

`gitignore`:

```
# Default deny for client-bearing paths (stores-and-layout, Vault remote). Slice 0.1c; tickets/ since plan 009.
# Each cleared project gets one `!<root>/<id>/` line per root it uses, added by the owner in a reviewed edit
# (LC-23 also needs `remote: allowed` in its project.yaml). No line ever names a local-only project.
projects/*/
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
tickets/**/*.png
tickets/**/*.jpg
tickets/**/*.jpeg
tickets/**/*.gif
tickets/**/*.webp
tickets/**/*.webm
tickets/**/*.mp4
tickets/**/*.zip
tickets/**/*.har
tickets/**/*.trace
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
!tickets/**
!archive/memory/**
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
- 2026-11-07: slice 1 done. 207 tests green (run-log, run-state, vault, which-lite, hooks, diet); `build.mjs --check` 0 errors. review: 1/5, with no Critical or High findings; M1 (an eval subject with only logs/ was read as a broken run) and M2 (the `runs/**` binary lines had been dropped, against D3) fixed with tests. Left as noted, not fixed: a run misplaced inside `logs/` is skipped silently; a narrow race in which two digest writers both remove an emptied subject folder; `log.mjs` names subjects without a ticket `WIP-<branch>` or `adhoc-*`, while §4 says title slug, so such work may file its runs and logs under different subject folders. Digest and ledger fields are unchanged (plan 010 asked to be told of any change). Committed as c01b78c.
- 2026-11-07: slice 2 done. The live Vault `.gitignore` and `.ignore` matched the old templates and were replaced by the new ones (Vault commit 706624b; LC-23 `--staged` clean). Moved 1 run and 380 log files into `tickets/`. Four digests had already been rewritten at the new place by hooks, so the older copies were dropped; no `notes.yaml` clashed. 389 files are now in `tickets/`, the old trees are empty and removed, and `audit --tickets` reports only the 2026-11-06 dry-run folder, which has been outside the contract since before this plan. Status: done.
