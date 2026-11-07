# Artifacts

> Load this when you want to know what the owner sees at each stop of a PR-feedback run, or which files a run leaves behind and where.

## What the owner sees

| Message or sheet | When | The owner decides | Template |
|---|---|---|---|
| First progress line | after reading | nothing; it says the estimate comes after triage | `SKILL.md` S0.6 |
| Route sheet | the PR is no longer open | replies only, follow-up delivery, or stop | `_shared/merged-subject.md` §3 |
| Scope line | after triage | nothing; corrects defaults if wrong | `SKILL.md` S1.2 |
| Feedback sheet | after triage, before any edit | goal, estimate, each thread's triage, decisions in fixes, owner questions, unpushed commits, the e2e rerun | `assets/feedback-sheet.md`; example `references/example-feedback-sheet.md` |
| Replies sheet | before anything leaves the machine | push, each reply, the summary, each resolve, the description, the re-request, a merge commit | `assets/replies.md` |

The final message is the same in every playbook ([run-lifecycle](../_shared/run-lifecycle.md#run-state-and-history)).

## The run folder

`<Vault>/runs/<project>/pr-<repo>-<n>/<date>-pr-feedback-pr-<repo>-<n>-r<N>/`

Besides the files every run holds ([run-lifecycle](../_shared/run-lifecycle.md#run-state-and-history)):

| File | Holds | Written at |
|---|---|---|
| `evidence/pr-description-before.md` | the PR description as read, redacted | S0 |
| `evidence/comments.json` | every thread: kind, anchor, bot fields, resolution, redacted text, replies | S0 |
| `evidence/resolution-reads.txt` | one resolution read per thread | S0 |
| `plan.md` | the route sheet or the feedback sheet, and its answers | S0 or S1 |
| `approved-files.txt` | the files the fixes may change | after G1.1 |
| `evidence/` | red and green test runs, related checks, baseline, full suite, the environment probe, the e2e reruns | S2 |
| `subagents/review-r<n>-brief.md`, `review-r<n>.txt` | each review round of the fix diff | S2 |
| `ship/sheet.md`, `ship/reply-<thread>.md`, `ship/summary.md`, `ship/description-<repo>.md`, `ship/commit-merge-base.txt` | the replies sheet and every body | S3 |

## On the PR branch

- **Before G1.1**: nothing; the code is read at the PR head.
- **After G1.1**: new commits on the PR's own branch, in its existing worktree when there is one; never a new branch, an amend or a rebase. They reach the remote only on the push item.
