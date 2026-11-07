# Artifacts

> Load this when you want to know what the owner sees at each stop of a feature run, or which files a run leaves behind and where.

## What the owner sees

| Message or sheet | When | The owner decides | Template |
|---|---|---|---|
| "subject · scoping", then the scope line | start, then after intake | nothing; corrects defaults if wrong | `SKILL.md` steps 1, 6 |
| Go-ahead sheet | after the shape | goal, slices, estimate and PR plan, criteria, and the conditional items | `assets/go-ahead.md`; example `references/example-go-ahead.md` |
| G-SLICE | between slices | continue, re-scope or stop | `SKILL.md` step 14 |
| Ship sheet | after final verification | each manual check, push, PR and ticket comment | `assets/ship.md` |

The progress line (here also at every slice end) and the final message are the same in every playbook ([run-lifecycle](../_shared/run-lifecycle.md#run-state-and-history)).

## The run folder

The folder RUN-LIFE-06 defines, for the subject FEAT-RT-05 names, laid out as [run-artifacts](../_shared/run-artifacts.md) says (core files, role folders, `work/`). What this playbook adds (RUN-ART-11):

| File | Holds | Written at |
|---|---|---|
| `sheets/go-ahead.md`, `sheets/ship.md`, `sheets/slice-S<n>.md` | the sheet kinds, as printed; under plan B the ship sheet is `sheets/ship-S<n>.md` per slice | P1, P4, slice end |
| `ship/pr-<repo>.md`, `ship/ticket-comment.md` | every body (suffixed `-S<n>` under plan B) | P4 |
| `work/design-inventory.md` | the D-rows, when a design is linked | P1 |
| `work/impact-map.md` | files, model, consumers, contracts, flags, tests, ship order | P1 |
| `work/acceptance.md` | every row with its method, spec path, identity, flag and data | P1 |
| `work/design-review.md`, `work/plan.md` | route L only: every boundary field and the rollout order; the approved plan without answers, the file copied to `plan_dir` | P1 |
| `evidence/` | red runs at the start commit, related checks, baseline, the full suite | P2, P3 |

## In the repositories

- **Before G1.9**: nothing. Code is read at the base; a detached tree, when needed, is removed at Finish.
- **After G1.9**: a ticket worktree per repository (per slice under plan B) with the specs and the change; it stays after Finish, because pr-feedback works in it. A plan copy goes to `plan_dir` only on route L and only when that binding names a folder.
