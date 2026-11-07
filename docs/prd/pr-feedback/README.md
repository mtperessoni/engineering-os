# pr-feedback

> Load this when you want to know, in one page, what the PR-feedback playbook does, for whom, how its phases run and where it stops for the owner. The version it describes is on [INDEX.md](../INDEX.md).

## Problem

Review comments on the owner's own PRs took 12 of 106 sessions in 30 days (11 %), with a median of 4 owner turns and 28 active minutes, 15.3 hours in total, and no playbook before this one. The comments come from people and from automated reviewers, mixed with bot status posts; some are real defects, some misread the code, some ask for work that belongs elsewhere. Handled ad hoc, real defects got fixed without a test, false positives got code changes, bots got answered, and replies went out before the owner read them.

## What it does

The owner's PR has review comments and the owner wants them handled: real defects fixed with a failing test first, misreadings and false positives answered with evidence, bigger asks parked as their own deliveries, and nothing posted that the owner has not read. Reading and triage are read-only; every choice goes on one sheet the owner answers in a line; each push, reply and resolve is its own yes.

## Goals

- Every open thread ends with a posted reply, a Next entry or the owner's "no".
- A defect is fixed only with a test red at the PR head and green after the fix.
- A false positive is answered with the code line that refutes it, never with a code change.
- The owner's own unpushed fixes are verified, not redone.
- The PR's history stays intact: new commits on the PR branch, no amend, no rebase, no force-push.

## Non-goals

- Someone else's PR (pr-review), a ticket's defect or new behaviour (bug-resolution, feature-development), merge conflicts as the only ask.
- Work outside one slice: parked as its own delivery with an estimate.
- Approving, merging, transitioning the ticket, force-pushing.

## Flow

| Phase | What it produces | Gate | Detail |
|---|---|---|---|
| S0 Start | project, run state, bindings, PR state, every comment, code read at the PR head | G0.4 (human) | [S0](phases/0-start.md) |
| S1 Triage | one category per thread, the fixes and their proofs | none | [Triage](phases/1-triage.md) |
| S1 Feedback sheet | the sheet the owner answers before any edit | G1.1 (human) | [Sheet](phases/2-feedback-sheet.md) |
| S2 Fix | tests first, the fixes, new commits on the PR branch | none | [Fix](phases/3-fix.md) |
| S2 Verify and review | related checks, e2e 3 in a row, review of the fix diff | G2.1 (evidence) | [Verify](phases/4-verify-and-review.md) |
| S3 Replies | one draft per thread and the replies sheet | G3.1 (human) | [Replies](phases/5-replies.md) |
| S3 Outward | push, replies, resolves, description, re-request | none | [Outward](phases/6-outward.md) |
| Finish | DOD-1 to DOD-6; every open thread accounted for | G-DOD (evidence) / G-LEARN (evidence) | [Finish](phases/7-finish.md) |

G0.4 appears only when the PR is no longer open; it then replaces the other human gates.

## Journey

```flow
start: Comments on the owner's PR | one PR or several, people or bots
step: S0 Start | PR state first, then every comment of every kind
check: Still open and the owner's? | | yes
  merged or closed -> owner: Route sheet | G0.4: replies only · follow-up delivery · stop
  someone else's -> stop: Suggest pr-review
step: S1 Triage | read the cited code at the PR head; one category per thread
owner: Feedback sheet | G1.1: goal · estimate · triage per thread · decisions | go
  no fix approved -> note: Straight to the replies | no worktree, no baseline
step: S2 Fix | test red at the PR head first; new commits, no amend
check: Tests, e2e 3/3, review clean? | G2.1 | yes
  no -> loop: Back to the fix | at most twice, then X-REPEAT
owner: Replies sheet | G3.1: push · each reply · each resolve · description · re-request | answered
step: Outward, in order | push, replies, resolves, description, re-request
end: Finish | every thread answered, parked or declined
```

## Triage categories

| Category | When | Proven by |
|---|---|---|
| `fix-defect` | wrong behaviour a test can show | a test red at the PR head, green at HEAD |
| `fix-change` | an agreed change with nothing to fail (rename, wording, a committed build file) | related checks and the diff |
| `fixed-local` | the owner's unpushed commits already do it | verification, never redone |
| `answer` | a question, a misreading, a disagreement the code settles, a false positive | a code reference at the PR head |
| `out of scope` | outside the PR's diff, a restructuring, or past one slice | nothing in this run; its own delivery |
| `owner question` | a safety-net change, a product call, a disagreement the code cannot settle | the owner's answer |

## Dependencies

Needs a shell, git, the PR host access the host procedure names, and browser automation for e2e reruns. Bindings: `pr_host`, `pr_api`, `pr`, `pr_base`, `workspace`, `tests`, `test_cmd`, `lint_cmd`, `typecheck_cmd`, `full_suite`, `repro`, `tracker`, `review` ([_shared/bindings-and-workspace.md](../_shared/bindings-and-workspace.md)). Host calls follow `_shared/host-github.md` or `_shared/host-bitbucket.md`.

## Files

| File | Load when you want to know… |
|---|---|
| [routing.md](routing.md) | own-PR comments against teammates' PRs, and the several-PR and second-round entries |
| [phases/](phases/0-start.md) | the rules of one phase, with its gate |
| [cases.md](cases.md) | what happens in an unusual situation (a bot status post, a loosened test, a merged PR, …) |
| [artifacts.md](artifacts.md) | the feedback and replies sheets, and the comment capture and drafts a run keeps |
| [metrics.md](metrics.md) | how success is measured, and what evaluated it |
| [open-questions.md](open-questions.md) | known gaps and inconsistencies |

The agent's text: [playbooks/pr-feedback/SKILL.md](../../../playbooks/pr-feedback/SKILL.md).
