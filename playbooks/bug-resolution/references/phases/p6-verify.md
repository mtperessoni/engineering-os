# P6 Final verification (step 20; G4)

Read when P6 starts, at step 20, after the last review round has reported.

20. **Final verification** at HEAD after the last review round has reported (step 19); read `shared/ac-verify.md` when this step starts. Output to `evidence/final-<repo>-<sha12>/`, the `<sha12>` taken from `git rev-parse --short=12 HEAD` in the same command that makes the folder (never typed), recorded in `evidence/final.md` (`references/evidence-records.md` §4) with its `evidence` line `E-S20`:
    - the regression test N of N green, headless (`references/reproduction.md` §6);
    - the related tests of step 18 again;
    - the e2e specs of the flows the diff touches, through the `e2e` binding (none bound: "not run: no UI runner bound", a default on the ship sheet);
    - the full suite once, after the e2e has stopped its dev server, detached with its exact command recorded, then its failing files rerun at the base SHA in the step-16 base tree for the baseline (`shared/workspace.md` §3, items 4 to 6; [R-OPS-02]); while it runs, render the ship bodies of step 21 (they do not depend on it), then wait for it in this turn (contract §4b, Waiting);
    - the AC matrix in `verification/ac-matrix.md`: AC-1 is the ticket's expected behaviour, proved by `regression N/N`; AC-r rows cover the adjacent flows the fix touches; a visual defect with a linked frame adds a parity row.
    `G4 · evidence · pass: every item above green at one HEAD, which is the HEAD the last review round read (a check recorded not run only as a default the ship sheet shows); every full-suite failure at HEAD in the baseline; every AC row confirmed, or `probable: manual check pending` when item 4 approved the unit + manual default for it (`shared/ac-verify.md` §4) · on fail: back to step 17, and a fix made here goes through step 19 for its diff before step 20 runs again; at most twice, then X-REPEAT · record: E-S20 (evidence/final.md, verification/ac-matrix.md), written first; E-G4 is the gate line citing it`
