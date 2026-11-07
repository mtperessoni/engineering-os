# P3 Refute and verdict

> Load this when you change how a review tries to disprove its serious findings, when it calls a fresh refuter, or how the verdict proposal is chosen.

## Purpose

Attack every Critical and High before the owner sees it: by the reviewer, and, for every Critical and every High that rests on reading alone (probable), also by a fresh reader that sees only the claim and the hunk, so it cannot inherit the reviewer's reasoning. A High a command of this run already proved needs no second reader. Then propose a verdict that follows from what still stands.

## How it runs

```flow
start: Candidates recorded
step: Self-refutation | every Critical and High: a guard, a caller, a test, a flag
check: Still standing? | | yes
  no -> note: Dropped | with the line that decided it
step: Fresh refuter | every Critical and every probable High; claim and hunk only
check: The refuter's answer | | stands
  refuted -> note: Dropped | unless a command of this run proves it
  unclear -> note: Becomes a question
step: Verdict proposal | advice; it posts nothing
end: On to the review sheet
```

## Rules

| ID | Rule | Why | Implemented in |
|---|---|---|---|
| REV-REFUTE-01 | Every Critical and High candidate is attacked first by the reviewer (an upstream guard, a caller that never passes that input, a covering test, a gating flag; a test run when a tree exists). Its outcome is confirmed (a command of this run proved it), probable (traced by reading) or dropped, with the one line that decided it; a candidate not tried is not reported [R-EVID-01]. | An untried claim reads as checked. | `SKILL.md` step 16 |
| REV-REFUTE-02 | One fresh read-only refuter per PR gets every Critical and every probable High still standing, briefed with the claim, its location and the hunk only: no reasoning, no severity argument, no other finding. | Its "stands" is worth more than the reviewer's because it cannot inherit the reviewer's reasoning. | `SKILL.md` step 16; `assets/refuter-brief.md` |
| REV-REFUTE-03 | A refuted finding is dropped unless a command of this run proves it; an unclear one becomes a question. Who refuted it (self or fresh) is recorded, and the dispatch is a step record. | The sheet shows which claims survived an independent attack. | `SKILL.md` step 16 |
| REV-REFUTE-04 | A standing Critical or High, including one cited from an open thread and a conflicting base that would revert base work, proposes request changes. | A defect blocks whoever found it first. | `SKILL.md` step 17 |
| REV-REFUTE-05 | A criterion held by a stub the author declared is not a finding against the author; when it is the only thing that would block, the verdict is the owner's choice: comment with the blocking question (recommended) or request changes. | The author said it was on hold; the owner decides how hard to push. | `SKILL.md` step 17 |
| REV-REFUTE-06 | A blocking question (one whose answer could raise a finding to High), the owner being the author, or a question only an outsider can answer proposes comment only; otherwise approve, with comments when Medium or Low stand; a dependency that must merge first gives "approve once it merges". | The verdict follows from what is known, not from mood. | `SKILL.md` step 17 |
| REV-REFUTE-07 | A post-merge review has no verdict item. When the owner's current state already equals the proposal, the item is not offered; when it differs, it splits into withdrawing the earlier review and, only after that read-back matched, submitting the new verdict. | The host takes no verdict after a merge; one item is one action (RUN-OUT-02). | `SKILL.md` step 17; `_shared/outward.md` §1 |
| REV-REFUTE-08 | A condition stated in the request ("se não tem defeito pode aprovar") is quoted on the sheet with whether it holds; it pre-fills the items and never answers them. | An answer is given after the evidence, not before (RUN-GATE-05). | `SKILL.md` step 17 |
