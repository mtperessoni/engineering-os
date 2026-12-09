# Finish (step 31; G-DOD)

Read when step 31 starts.

31. **Finish.** Copy every spec the run wrote, with its base and subject outputs, to `work/specs/`, then delete it from each tree; every tree stays and is listed in the report with its branch or SHA, until the ticket is merged (`shared/workspace.md` §2a step 5, EFF-32), and a regression test P6 committed is tracked and never deleted. Then read `shared/dod.md` and follow its order. The DoD items are the Done when of `SKILL.md`, each met or not with its evidence:
    - DOD-1 (P-AC): every row has a status at the tested SHA (after a fix, the fix HEAD), the commit each stack served equals it for every confirmed row, and `checks.mjs ac` is clean or each criterion it names is on the final sheet;
    - DOD-2 (P-DESIGN): `verification/design-parity.md` exists (`User-facing UI: no`, `Design source: none` said on the plan sheet, or every touched screen, state and breakpoint with its parity spec or "not covered" and its reason), `checks.mjs design` is clean or each row it names is on the final sheet, and every `D-n` row has the owner's answer;
    - DOD-3 (P-REGRESSION): `evidence/final.md` holds the verify block at the tested SHA, every failure classified against the base; the QA hunt ran in the plan's scope and the judge settled its findings;
    - DOD-4: every finding has steps, expected against actual, evidence and a severity;
    - DOD-5: the verdict on the final sheet and the report is the one `checks.mjs verdict` prints;
    - DOD-6: before G-FIX no tracked file changed and no commit; after it only approved files on the fix branch, each commit with its `side_effect` line; nothing left the machine but answered items and answered `X-SAFETY` actions;
    - DOD-7: a run that opened P6 has G-GREEN recorded (pass, or the round limit with what is open) and each fixed finding's regression test red at the anchor and green at the fix HEAD, or P6 ended at G-FIX C.
    `report.md` follows `assets/report.md`. The run closes `done` when every DoD item is met, whatever the verdict. The final message opens with the verdict, then criteria confirmed of total, findings by severity and design rows, then the one next step from Next.
