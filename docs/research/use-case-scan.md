# Use-case scan of project A's sessions

> Load this when you need to know which kinds of work the owner's sessions are and which playbook covers each kind.

**TL;DR.** Over 30 days, project A's 106 sessions break down as follows:

| Kind | Sessions | Share |
|---|---|---|
| Code review of teammates' PRs | 36 | 34 % |
| Feature work | 23 | 22 % |
| Bug work | 22 | 21 % |
| PR-feedback work | 12 | 11 % |
| Other | 13 | 12 % |

The costly kinds differ from the frequent one:

| Kind | Median active min | Median owner turns | Median tokens per session |
|---|---|---|---|
| Feature | 73 | 7 | ≈ 16.4M |
| Bug | 59 | 5 | ≈ 14.1M |
| Review | 11 | 1 | ≈ 0.7M |

Bug and feature sessions both reproduce or verify in e2e, and they share these steps: worktree setup, root cause, e2e verification and PR creation. Answering review comments on the owner's own PRs has no playbook, yet it takes about 15 h a month.

**Implications for the Engineering OS.**
1. Bug v0 (0.6a) matches the observed loop: worktree, reproduction in e2e, root cause, fix, PR. Its ship step creates the PR through A's own PR route (EP-pr), because 14 of the 22 bug sessions created one.
2. **AC verification in e2e** recurs in both bug and feature work. One `ac-verification` step serves both designs ([feature gaps F-GAP-10](../designs/feature-development/gaps.md)).
3. **The PR feedback loop** is a gap: 12 sessions, 4 owner turns and 28 min median, 15.3 h in total. It is recorded as a candidate receive side of code review ([code-review gaps CR-GAP-11](../designs/code-review/gaps.md)), decided at Phase 4 start.
4. **Code review is the most frequent session**, but each one is short and cheap. Its saving per session is small, so Phase 4's position after Phase 3 stays; the count is input to OD-7.
5. **Tickets span sessions:** 16 of 32 tickets took more than one session (up to 11). That supports the run state in `runs/<id>/` and the progress line (R-PROG-01).
6. Slice 0.2 can take "the last 10 bug sessions of A" from this classifier: 22 bug sessions exist in the window.

**Source and method.** The scan read 106 session transcripts of A, from 2026-10-07 to 2026-11-06. Older ones had been deleted by the 30-day default before `cleanupPeriodDays` was raised.

The tool is [tools/scan/usecases.mjs](../../tools/scan/usecases.mjs): Node, no dependencies, 15 offline tests. It is read-only and keeps typed owner prompts only.
- **Ticket of a session:** weighted from tracker calls, branch switches, command arguments and edited worktree paths. Only tracker key fields and branch names confirm that a prefix belongs to the tracker; document ids such as `OQ-2` in a path or a comment body confirm nothing. The checkout's branch is not used to pick the ticket, because sessions open in the main checkout.
- **Kind of a session:** the ticket's type, else the ticket's own branch prefix, else the opening prompt and the session title. The branch convention was checked against tickets whose type is known: `fix/` → Bug in 6 of 6, and `feat/` → story, task or epic in 7 of 7.

Per-session records and the per-ticket report hold client data and live in Vault `metrics/patterns/a/`; this file holds counts only. [secondary: heuristic classification]

## Sessions by kind
| Kind | Playbook | Sessions | Median owner turns | Median active min | Active h (total) | Median tokens |
|---|---|---|---|---|---|---|
| Review (teammates' PRs) | code-review (Phase 4) | 36 | 1 | 11 | 6.2 | ≈ 0.7M |
| Feature | feature-development (Phase 5) | 23 | 7 | 73 | 46.7 | ≈ 16.4M |
| Bug | bug-resolution (v0 in Phase 0) | 22 | 5 | 59 | 29.5 | ≈ 14.1M |
| PR feedback (own PR, review comments) | none: candidate CR-GAP-11 | 12 | 4 | 28 | 15.3 | ≈ 6.4M |
| OS and kit work | out of scope | 4 | 2 | 20 | 6.3 | ≈ 0.9M |
| Worklog and PR housekeeping | out of scope (worklog skill) | 4 | 2 | 3 | 0.1 | ≈ 0.9M |
| Investigation without edits | EP-research | 3 | 1 | 2 | 0.1 | ≈ 1.5M |
| Security (dependency pins) | security (trigger-gated) | 2 | 6 | 63 | 2.1 | ≈ 10.7M |

Tickets: 32. By their dominant kind: 16 bug, 10 feature, 4 PR feedback, 1 review, 1 housekeeping. 43 sessions name no ticket, and 29 of them are PR reviews.

## Activity inside the work sessions (sessions with the tag)
| Kind | Root cause | e2e run or spec | AC verification | Planning | Impact analysis | PR created | Worktree set up |
|---|---|---|---|---|---|---|---|
| Bug (22) | 11 | 8 | 0 | 0 | 1 | 14 | 9 |
| Feature (23) | 1 | 12 | 5 | 3 | 2 | 10 | 5 |
| PR feedback (12) | 2 | 6 | 2 | 0 | 0 | 9 | 3 |

Team skills used (sessions): PR creation 23, worktree setup 17, test writing 17, scaffolding 12, worklog 5, styling 2, grooming 1, PR review 1, AC verification 1.

## Limits
- The scan covers one project and 30 days. B and C were not scanned. The broader 210-session history is in Vault os-plan/research/historical-pattern-analysis.md.
- The rules are keyword- and type-based over Portuguese and English text. Tags count a session once, whatever the depth of the activity.
- Active minutes cap each idle gap at 15 min. Tokens include cache reads, which dominate long sessions.
