# Open questions

> Load this when you plan a change to the PR-feedback playbook and want the known gaps, inconsistencies and decisions still open. Each item says where it was found; none is fixed by this PRD.

## Found while writing this PRD (2026-11-07)

| # | Question | Where |
|---|---|---|
| 1 | The merge commit is item 6 on the replies sheet but runs as action 0, before the push. One number on the sheet and another in the run order is easy to misread. | `assets/replies.md`; `SKILL.md` S3.4 |
| 2 | When the destination moved, the playbook always proposes a merge commit, never a rebase. That protects the reviewed commits, but some teams require rebased branches; the choice could be a project binding. | `SKILL.md` S3.1 |
| 3 | Several PRs run "one at a time" while their sheets "print together". Whether triage of the second PR waits for the first PR's answers is not stated. | `SKILL.md` S0.2 |
| 4 | There is no fixture eval case in Core; the iteration cases live outside `evals/fixtures/`. | [metrics.md](metrics.md) |
| 5 | Many GitHub calls, and every write, are still marked "verify on the first field run". The playbook records proof at G-LEARN, but no run has removed a mark yet. | `_shared/host-github.md` |
| 6 | The playbook drafts no ticket comment even when a tracker is bound and the branch names a ticket; QA learns of the fixes only from the PR. Intended? | `assets/replies.md` (Tracker line) |
