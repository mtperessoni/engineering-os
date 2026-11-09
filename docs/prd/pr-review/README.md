# pr-review

> Load this when you want to know, in one page, what the PR-review playbook does, for whom, how its phases run and where it stops for the owner. The version it describes is on [INDEX.md](../INDEX.md).

## Problem

Reviewing teammates' PRs is the most frequent session kind: up to 36 of 106 sessions in 30 days in one project, plus paired PRs across front end and back end in another; the v0.3 pilot was a merged 310-file PR. The playbook's own reasons name the failures it guards against: a comment posted full of `undefined`, drafts offered again after the head moved, points already raised in a thread drafted a second time, carried-in commits judged as the author's own work, counts taken from a skim, and a team reviewer agent that posts or approves on its own.

## What it does

Review one or more teammates' PRs and hand the owner one review sheet per PR: what the change does, what is wrong with it (each Critical and High attacked by the reviewer, and each Critical and probable High also by a fresh reader that sees only the claim and the code), a verdict proposal and the exact comments that would be posted. Nothing reaches the PR host until the owner answers each item. Merged PRs get a post-merge review.

## Goals

- Every count and quote comes from a diff built locally between two recorded SHAs, never from the host's view or a skim.
- Every finding has a failure path; every Critical and High survived the reviewer's own refutation, and every Critical and probable High also a fresh reader's.
- Points already raised in open threads are cited, never redrafted, and still count for the verdict.
- Every acceptance criterion gets a state with its evidence.
- The owner posts only what they read, item by item; the verdict is a proposal.

## Non-goals

- The owner's own PR (pr-feedback), a ticket's defect or new behaviour (bug-resolution, feature-development).
- Editing anything, checking out a branch in a shared tree, approving or merging on its own.
- Style remarks a linter enforces, unless a written convention of the project says so.

## Flow

| Phase | What it produces | Gate | Detail |
|---|---|---|---|
| S0 Start | the PRs parsed, a run per PR, bindings, intake, scope line | none | [S0](phases/0-start.md) |
| P1 Review state | the round, every thread, approvals, build | none | [State](phases/1-review-state.md) |
| P1 Range and diff | pinned SHAs, base drift, the range rule, the local diff | none | [Range](phases/2-range-and-diff.md) |
| P1 Intent | a state per acceptance criterion | none | [Intent](phases/3-intent.md) |
| P2 Find | change map, lens passes, recorded candidates | none | [Find](phases/4-find.md) |
| P3 Refute and verdict | self and fresh refutation; the verdict proposal | none | [Refute](phases/5-refute-and-verdict.md) |
| P3 Review sheet | the sheet with every body rendered | G3.1 (evidence) | [Sheet](phases/6-review-sheet.md) |
| P4 Outward | each answered item posted and read back | G4.1 (human) | [Outward](phases/7-outward.md) |
| Finish | DOD-1 to DOD-5; the round's result recorded | G-DOD (evidence) / G-LEARN (evidence) | [Finish](phases/8-finish.md) |

## Journey

```flow
start: A teammate's PR | URL, number, branch or patch; one or several
step: S0 Start | a run per PR; the request is the yes for a read-only review
check: Still open? | | yes
  merged -> note: Post-merge review | same passes, no verdict item
  head moved since an open run -> loop: Close that run, start the next round
step: P1 Review state | round N/5; threads, approvals, build
step: P1 Range and diff | pinned SHAs, base drift, own commits only, local diff
step: P1 Intent | each criterion met, unmet, covered, delivered or stub
step: P2 Find | lens passes; a candidate needs a failure path
step: P3 Refute | self, then a fresh reader for each Critical and probable High
step: Verdict proposal | advice only; it posts nothing
check: Sheet complete and labelled? | G3.1 | yes
  no -> loop: Back to refute or the sheet
owner: Review sheet | G4.1: each inline comment, summary, verdict, ticket comment | answered
end: Finish | report, the round's result
```

## Severities

| Severity | When |
|---|---|
| Critical | data loss or corruption, an exploitable hole, another tenant's data visible, an outage on a main path, a safety net bypassed |
| High | a criterion not delivered, a regression, changed logic whose only test cannot fail, a safety net weakened, a merge conflict that would revert base work |
| Medium | a bounded real defect, or changed logic with no test |
| Low | maintainability with a stated cost, or a cited written convention |

## Dependencies

Needs a shell, git and Node; PR-host reads through the host procedure the `pr_host` binding names; a tracker connector is optional. Bindings: `tracker`, `pr_host`, `pr_api`, `pr`, `pr_base`, `workspace`, `test_cmd`, `lint_cmd`, `typecheck_cmd`, `review` ([_shared/bindings-and-workspace.md](../_shared/bindings-and-workspace.md)). A missing binding never stops a review; it only lowers what the review can claim.

## Files

| File | Load when you want to know… |
|---|---|
| [routing.md](routing.md) | teammates' PRs against the owner's own, several PRs, parallel readers and a named team reviewer |
| [phases/](phases/0-start.md) | the rules of one phase, from the round to the posted comments |
| [cases.md](cases.md) | what happens with a stacked PR, a carried-in PR, a moved head, a stub, a huge diff, … |
| [artifacts.md](artifacts.md) | the review sheet, the ledger records of each finding, and the bodies a run renders |
| [metrics.md](metrics.md) | the review baseline and the eval iterations behind each version |
| [open-questions.md](open-questions.md) | known gaps and inconsistencies |

The agent's text: [playbooks/pr-review/SKILL.md](../../../playbooks/pr-review/SKILL.md), an index whose step numbers are stable; each step's full text is in its phase file under [references/phases/](../../../playbooks/pr-review/references/phases/s0-start.md), so "`SKILL.md` step N" in an Implemented-in cell means step N there. The candidate v1 design: [docs/designs/code-review/](../../designs/code-review/README.md).
