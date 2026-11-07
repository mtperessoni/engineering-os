# feature-development

> Load this when you want to know, in one page, what the feature playbook does, for whom, how its phases run and where it stops for the owner. The version it describes is on [INDEX.md](../INDEX.md).

## Problem

Feature work is the largest use case by time: 23 sessions in the use-case scan, a median of 7 owner turns and 73 active minutes per session, 46.7 hours a month. Most of those turns re-establish what a plan should have settled once: what changes, which screen to model on, which user, flag and data prove each criterion, which base the PR targets. Acceptance was often verified by reading the diff, and "are we 100 % green on all ACs?" had no evidence behind its answer.

## What it does

One ticket's new or changed behaviour, from the ticket to a reviewed change the owner ships. It plans read-only and stops at one go-ahead sheet the owner answers in a line, then builds test-first in slices with an e2e spec for every criterion the UI shows, reviews, proves every criterion and design item at the final HEAD, and posts nothing until the owner answers each outward item.

## Goals

- One read-only plan settles every open point: impact, model to copy, slices, proof per criterion, risks, defaults.
- Every criterion has a proof method on the sheet; every UI-observable one is an e2e spec, red before the change.
- The build stays inside the approved files, slice by slice.
- Every criterion and design row is proved at the HEAD the last review read.
- Work that depends on another team is named, not planned as project work and not dropped.

## Non-goals

- A reported defect, regression or failed QA check (bug-resolution), a teammate's PR (pr-review), comments on the owner's own PR (pr-feedback).
- Sibling or parent ticket behaviour, refactors no slice needs, migrations beyond the feature.
- Transitioning the ticket, approving, merging, deploying.

## Flow

| Phase | What it produces | Gate | Detail |
|---|---|---|---|
| S0 Start | project, bindings, intake, route and done checks, scope line | none | [S0](phases/0-start.md) |
| P1 Shape | design inventory, impact map, acceptance rows | none | [Shape](phases/1-shape.md) |
| P1 Go-ahead | one sheet: goal, slices, estimate and PR plan, criteria | G1.9 (human) | [Go-ahead](phases/2-go-ahead.md) |
| P2 Build | per slice: specs red first, the smallest change, related checks | G-SLICE (human) | [Build](phases/3-build.md) |
| P3 Verify and review | the AC matrix at HEAD, then the review | none | [Verify](phases/4-verify-and-review.md) |
| P3 Final verification | every row and design item at the final HEAD, full suite | G3.4 (evidence) | [Final](phases/5-final-verification.md) |
| P4 Ship | the ship sheet and the outward actions answered | G4.4 (human) | [Ship](phases/6-ship.md) |
| Finish | DOD-1 to DOD-5; ticket worktrees kept for pr-feedback | G-DOD (evidence) / G-LEARN (evidence) | [Finish](phases/7-finish.md) |

## Journey

```flow
start: A story, task or subtask | key, URL, pasted text or a plain request
step: S0 Start | project, bindings, redacted intake
check: Is it really new behaviour? | route check | yes
  a defect -> note: Hand over to bug-resolution | unless the owner says otherwise
check: Still to do? | done check on the base | yes
  already done -> owner: Route item | verify only · follow-up delivery · stop
step: P1 Shape | design inventory, impact map, acceptance rows
owner: Go-ahead sheet | G1.9: goal · slices · estimate and PR plan · criteria | go
  stop -> end: The impact map is the deliverable
step: P2 Build | per slice: specs red first, the smallest change
  another slice -> owner: G-SLICE | continue or re-scope
step: P3 AC-V, then review | the matrix at HEAD; review moves HEAD
check: Every row confirmed at the final HEAD? | G3.4 | yes
  no -> loop: Back to the build | at most twice, then X-REPEAT
owner: Ship sheet | G4.4: manual checks, push, PR, ticket comment | answered
end: Finish | DoD, report, lessons
```

G1.9, G3.4 and G4.4 are gate IDs, not step numbers ([open-questions.md](open-questions.md)). On the main path the owner answers two sheets; G-SLICE appears only between slices.

## Routes and PR plans

- **Routes**: S, M (default) and L, the sizes of [R-DEL-05]; **verify-only** when the work is already on the base. More than 3 criteria or a design frame is not S; a data-model change is L; a contract between repositories is L when it needs more than one slice.
- **PR plans**: A, one PR per repository for the delivery (default, [R-DEL-01]); B, one PR per slice, each slice running Build to Ship on its own branch.

## Dependencies

Needs a shell, git, a tracker connector and browser automation; a design connector only when the `design` binding names one. Bindings: `tracker`, `design`, `workspace`, `pr_base`, `tests`, `test_cmd`, `lint_cmd`, `typecheck_cmd`, `full_suite`, `repro`, `e2e`, `plan_dir`, `ac_verify`, `review`, `pr_host`, `pr`, `pr_api` ([_shared/bindings-and-workspace.md](../_shared/bindings-and-workspace.md)). The project maps are read by section, only where a step needs them.

## Files

| File | Load when you want to know… |
|---|---|
| [routing.md](routing.md) | feature asks against defect reports, and the shipped-story and resumed-run entries |
| [phases/](phases/0-start.md) | the rules of one phase, with its gate |
| [cases.md](cases.md) | what happens in an unusual situation (a defect in disguise, a shipped story, a design that cannot be read, …) |
| [artifacts.md](artifacts.md) | the go-ahead, slice and ship sheets, and the impact map, acceptance rows and matrix a run keeps |
| [metrics.md](metrics.md) | the use-case baseline, and what the title-search eval checks |
| [open-questions.md](open-questions.md) | known gaps and inconsistencies |

The agent's text: [playbooks/feature-development/SKILL.md](../../../playbooks/feature-development/SKILL.md). The candidate v1 design: [docs/designs/feature-development/](../../designs/feature-development/README.md).
