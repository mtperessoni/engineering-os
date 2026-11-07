# P5 Review (step 19)

Read when P5 starts, at step 19.

19. **Review**; read `shared/review-brief.md` when this step starts ([R-REV-01]). Its bug inputs: the root-cause claim with its label, `evidence/G1.md`, the promoted regression test with its red run at the base (E-S17), and the step-17 test names. It runs before final verification so that every review fix is verified once, together with everything else; a verification made before a review fix proves an older HEAD. Fixes go through steps 17 and 18. Record the HEAD SHA the last round read on its `step` line.
    - **Wait for the report.** Each round ends with the reviewer's hand-back and its `review` line. Nothing of step 20 starts while a round runs, the full suite included: a fix the round asks for moves HEAD. When the environment forces a hand-back while a reviewer runs, set `next:` to this step and `status: waiting-review`, so the run resumes here and never at step 20.
    - **Recheck after any fix.** A fix of any severity gets one more round over the fix diff before step 20, because G4 needs the last round to have read HEAD.
    - **Lows stop.** A Low or Medium fixed along the way is fixed once. A new Low that a later round, the recheck included, finds on the fix of a Low goes under Not done with an estimate and is not fixed again, so the loop ends.
    - **A changed regression test** (a review fix that edits it) is proved red at the base again: in the kept base tree, or one remade at the base SHA, as an untracked copy deleted after the run; the rerun line goes to `evidence/E-S17.md`. The E-G1 record covers only the unchanged test at the E-G1 base SHA.
