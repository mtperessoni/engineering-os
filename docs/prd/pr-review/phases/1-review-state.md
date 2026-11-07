# P1 Review state

> Load this when you change how a review run counts its round, reads what earlier rounds and other reviewers already said, or treats the open threads.

## Purpose

Before any reading of the code, know what the PR already carries: the round number and what earlier rounds found, every thread with its state, the approvals and the build. A point someone already raised is cited, not drafted again, and still counts.

## How it runs

```flow
start: The PR read
step: The round | review N/5; a follow-up reads the previous run
check: Round 6, or the previous round stopped? | | no
  yes -> owner: Stop before reading | one more round, or a summary that hands the PR back
step: Existing review state | threads, approvals, build; redacted, no names
step: Check each open thread at the head | fixed at head · still open · wrong cause
end: On to the range and the diff
```

## Rules

| ID | Rule | Why | Implemented in |
|---|---|---|---|
| REV-STATE-01 | The round N is the run's number, shown as `review: N/5` [R-REV-01]. A follow-up reads the previous run's recorded head, its findings with their fingerprints, its review line and the IDs of the comments it posted, as the list to re-check, never as evidence for this round. | Each round proves its own claims; the previous round only says what to look at. | `SKILL.md` step 7 |
| REV-STATE-02 | Round 6, or a previous round that stopped (worse than the one before, or open at 5/5), stops the run before any reading, with two choices: one more round, or one summary comment that hands the PR back. | Five rounds without convergence is a design problem, not a review problem. | `SKILL.md` step 7; `_shared/exceptions.md` §2 |
| REV-STATE-03 | Every comment with its thread state, each participant's approval state and the build status are read and saved, redacted, with no names or handles: per thread its ID, location, state, whether it is automated and whether the PR's author wrote it. | The review only needs to know whether a point is open and who must answer it. | `SKILL.md` step 8 |
| REV-STATE-04 | A point an open thread already raises is cited by its thread, never drafted again; a thread whose reply claims a fix is checked at the head and listed as fixed at head or still open. | The author already has that comment; the owner learns which threads can be resolved. | `SKILL.md` step 8 |
| REV-STATE-05 | A Critical or High raised in an open thread still counts: it is checked at the head, recorded as a finding with its thread, refuted like any other and drives the verdict, while the sheet cites the thread instead of drafting a comment. | A defect does not stop blocking because someone else wrote it down first. | `SKILL.md` step 8 |
| REV-STATE-06 | When a thread states the wrong cause (the point stands for another reason, or its proposed fix would not remove it), the sheet gives the corrected cause, a Critical or High becomes a finding, and the summary cites the thread with the correction. | The author must not fix the wrong thing. | `SKILL.md` step 8 |
| REV-STATE-07 | A thread whose root was deleted while its replies remain is listed with its replies' claims checked at the head, and is never replied to. | There is no thread to answer, but its claims may still matter. | `SKILL.md` step 8 |
| REV-STATE-08 | When the host cannot tell who the owner is, the default is "the owner is not the author and has no review on this PR", listed under Defaults and probable wherever it matters. | The verdict item depends on it; a wrong guess is visible. | `SKILL.md` step 8 |
| REV-STATE-09 | A paired or dependency PR is identified: named in the description or the ticket, or an open PR in another repository of the project whose branch carries the same ticket key. | Paired PRs get the boundary pass; a dependency changes the range and the verdict. | `SKILL.md` step 8 |
