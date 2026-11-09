# P5 Review

> Load this when you change how the bug playbook reviews its fix: the reviewer's inputs, when a round ends, rechecks, the Lows-stop rule, or a review fix that changes the regression test.

## Purpose

A read-only reviewer reads the fix before final verification, so every review fix is verified once, together with everything else. The shared loop is [review-and-verification](../../_shared/review-and-verification.md); this page holds what the bug playbook adds.

## How it runs

```flow
start: The fix at HEAD
step: Review round | read-only reviewer with the bug inputs, at most 5 rounds
check: Any fix needed? | | no
  yes -> loop: Fix through P4, then one more round | over the fix diff
  worse, or open at 5/5 -> owner: Stop and ask the owner
end: The HEAD the last round read is recorded
```

## Rules

| ID | Rule | Why | Implemented in |
|---|---|---|---|
| BUG-P5-01 | The reviewer receives, besides the diff and the criteria: the root-cause claim with its label, the G1 record, the promoted regression test with its red run at the base, and the names of the tests that failed before the fix. | The reviewer checks that the cause is removed, not the symptom hidden, and that the test would catch the defect coming back. | `SKILL.md` step 19; `_shared/review-brief.md` §2 |
| BUG-P5-02 | Each round ends with the reviewer's hand-back and its review record; nothing of final verification starts while a round runs, the full suite included; only the dev server a UI proof will need starts with the first round, so its cold compile overlaps the review. | A fix the round asks for moves HEAD; the cold compile took about 10 minutes on two audited runs. | `SKILL.md` step 19 |
| BUG-P5-03 | A fix of any severity gets one more round over the fix diff before final verification; the HEAD each round read is recorded. | The review closes on what it asked for; only a later fix under BUG-P6-07 ships unreviewed, named on the ship sheet. | `SKILL.md` step 19 |
| BUG-P5-04 | A Low or Medium fixed along the way is fixed once; a new Low found on the fix of a Low goes to Not done with an estimate. | The loop must end (RUN-REV-06). | `SKILL.md` step 19 |
| BUG-P5-05 | A review fix that edits the regression test proves it red at the base again, in the kept base tree or one remade at the base SHA, as an untracked copy deleted afterwards. | The G1 record covers only the unchanged test. | `SKILL.md` step 19; `references/evidence-records.md` §3 |
| BUG-P5-06 | Review fixes go through the fix and related-check rules of P4. | A review fix is held to the same scope and test rules as the fix. | `SKILL.md` step 19 |
| BUG-P5-07 | When the environment forces a hand-back while a reviewer runs, the run is left waiting for the review, so it resumes at the review and never at final verification. | Resuming at verification would verify a HEAD the review may still change. | `SKILL.md` step 19 |
