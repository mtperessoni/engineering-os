# Playbook PRDs

> Load this when you want to know what a playbook does, how it does it and why, or before you change one. Open one file, follow its links only if needed. The format is [docs/standards/playbook-prd.md](../standards/playbook-prd.md).

These PRDs are written for the people who review and change the playbooks. The agent never loads them: it runs the playbook's own `SKILL.md`. Each rule here names the step that implements it, so a change starts in the PRD and then moves to the SKILL.

The rendered site has one layout for every PRD, a flow strip per playbook, rule and gate cards and an all-rules page. Build it with `node tools/prd/build.mjs` and open `local/prd-site/index.html`.

## Find your question

| I want to… | Open |
|---|---|
| pick the right playbook for an ask, or see what every playbook shares | [_shared/README.md](_shared/README.md) |
| understand the bug playbook in one page | [bug-resolution/README.md](bug-resolution/README.md) |
| understand the feature skill in one page | [feature-development/README.md](feature-development/README.md) |
| understand how review comments on the owner's PR are handled | [pr-feedback/README.md](pr-feedback/README.md) |
| understand how a teammate's PR is reviewed | [pr-review/README.md](pr-review/README.md) |
| understand how documentation is audited and fixed | [doc-audit/README.md](doc-audit/README.md) |
| understand how an implemented ticket is tested against its criteria | [ticket-tester/README.md](ticket-tester/README.md) |
| understand how the runs of a period are audited, and how a finding enters the eval loop | [run-audit/README.md](run-audit/README.md) |
| know how a run starts, resumes, reports progress and budgets time | [_shared/run-lifecycle.md](_shared/run-lifecycle.md) |
| know which files every run folder holds, and where sheets, outward bodies and working notes go | [_shared/run-artifacts.md](_shared/run-artifacts.md) |
| know how gates, sheets, answers and labels work | [_shared/gates-and-sheets.md](_shared/gates-and-sheets.md) |
| know what may leave the machine, and how private data is kept out | [_shared/outward-and-safety.md](_shared/outward-and-safety.md) |
| know how bindings, worktrees, approved files and the baseline work | [_shared/bindings-and-workspace.md](_shared/bindings-and-workspace.md) |
| know how review and acceptance proofs work | [_shared/review-and-verification.md](_shared/review-and-verification.md) |
| know how a run ends, and what happens when it cannot go on | [_shared/finish-and-exits.md](_shared/finish-and-exits.md) |

## Playbooks

| Playbook | Version described | PRD | Status of the PRD |
|---|---|---|---|
| bug-resolution | 0.5.0 (draft) | [bug-resolution/README.md](bug-resolution/README.md) | pilot, slice 1 of plan 008; autonomous mode on 2026-11-07 (ADR-0014), hyper mode on 2026-11-10 (ADR-0015) |
| feature-development | 0.5.0 (draft, a skill) | [feature-development/README.md](feature-development/README.md) | one page since v0.5: a skill with a small run record, plan 031 |
| pr-feedback | 0.6.0 (draft, a skill) | [pr-feedback/README.md](pr-feedback/README.md) | one page since v0.5: a skill keeps no run, gates or phases |
| pr-review | 0.4.3 (draft) | [pr-review/README.md](pr-review/README.md) | written, slice 3 of plan 008 |
| doc-audit | 0.4.3 (draft) | [doc-audit/README.md](doc-audit/README.md) | written, slice 3 of plan 008 |
| ticket-tester | 0.1.0 (draft) | [ticket-tester/README.md](ticket-tester/README.md) | written before the playbook; built in plan 019 |
| run-audit | 0.1.0 (draft) | [run-audit/README.md](run-audit/README.md) | one page, plan 040 slice 3 |

The design pages under [docs/designs/](../designs/INDEX.md) are *candidate* v1 intent pages: read them for intent and history, and these PRDs for the behaviour that ships today.

## Rule IDs

`RUN-…` rules hold for every playbook; `BUG-…`, `FEAT-…`, `REV-…`, `FB-…`, `DOC-…`, `TT-…` and `AUD-…` belong to one playbook. `[R-…]` IDs are the owner's operating rules (`rules/`), cited and never restated.
