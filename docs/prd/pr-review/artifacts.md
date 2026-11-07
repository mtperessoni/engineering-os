# Artifacts

> Load this when you want to know what the owner sees in a review run, how each finding is recorded, or which files a run leaves behind.

## What the owner sees

| Message or sheet | When | The owner decides | Template |
|---|---|---|---|
| Scope line | after reading the PRs | nothing; corrects defaults if wrong | `SKILL.md` step 6 |
| Review sheet, one per PR | after refutation | each inline comment, the summary, the verdict, a ticket comment, a branch update, the next step | `assets/review-sheet.md`; example `references/example-review-sheet.md` |
| Sheet summary | right after the sheet | the same items, by the sheet's numbers | `_shared/final-message.md` |

## How a finding is recorded

Each finding (`F<n>`), question (`Q<n>`), adjacent observation (`A<n>`) and dropped candidate is one evidence line in the ledger, never a Markdown note; the sheet is rendered from these lines, and the next round reads them back. Its fields: the claim, status, fingerprint, lens, severity, class, location at the head, failure path, suggestion, refutation, who refuted it, the earlier round's ID, and, when relevant, the open thread it comes from. The quoted lines live in `evidence/F<n>.txt` ([finding-record.md](../../../playbooks/pr-review/references/finding-record.md)).

## The run folder

The folder RUN-LIFE-06 defines, for the subject REV-S0-02 names, laid out as [run-artifacts](../_shared/run-artifacts.md) says (core files, role folders, `work/`). Its `intake.md` is the PR as read. What this playbook adds (RUN-ART-11):

| File | Holds | Written at |
|---|---|---|
| `sheets/review.md`, `sheets/message-G3.1.md` | the sheet and its summary | P3 |
| `ship/C<n>.md`, `ship/summary.md`, `ship/verdict.md`, `ship/withdraw.md`, `ship/ticket-comment.md` | every body, render-checked | P3 |
| `evidence/review-state.json` | every thread: ID, location, state, automated or not, written by the author or not; no names | P1 |
| `evidence/drift.txt` | the merge-tree run against the base | P1 |
| `evidence/` diff, log, `integrity.txt` | the local diff and its completeness check | P1 |
| `evidence/change-map.txt` | files by layer, entry points, outside callers, safety nets | P2 |
| `evidence/F<n>.txt` | the quoted lines of each finding, redacted | P2 |
| `subagents/refuter-brief.md`, `subagents/refuter-report.txt` | the fresh refuter's brief and answer | P3 |
| `subagents/reader-brief.md` | a parallel reader's brief, when asked | P1, P2 |

## In the repositories

Nothing. The source branch is fetched into remote-tracking refs, code is read at the head with `git show`, and a detached tree made for a check is removed before the sheet is printed.
