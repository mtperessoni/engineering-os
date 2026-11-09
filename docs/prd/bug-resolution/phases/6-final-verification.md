# P6 Final verification

> Load this when you change what the bug playbook proves before the ship sheet: the regression rerun, related checks, e2e of touched flows, the full suite against the baseline, or the AC matrix.

## Purpose

Prove, at the one HEAD that ships, the one the last review read unless BUG-P6-07 lets a later fix go unreviewed, that the defect is gone, nothing around it broke, and every acceptance criterion holds. This answers the owner's bar, "are we 100 % green on all ACs?", with evidence instead of a reading of the diff.

## How it runs

```flow
start: The HEAD the last review read
step: Regression test N of N | headless, N at least 3
step: Related tests, e2e of touched flows
step: Full suite | not for a small fix, as a default the ship sheet shows
step: AC matrix | AC-1, AC-r rows, parity
check: All green at one HEAD? | G4 | yes
  no -> loop: Back to the fix | through review only under BUG-P6-07; twice, then X-REPEAT
end: On to P7 Ship
```

## Rules

| ID | Rule | Why | Implemented in |
|---|---|---|---|
| BUG-P6-01 | Final verification starts only after the last review round has reported, at the HEAD that round read or a later one BUG-P6-07 lets go unreviewed. | A verification made before a review fix proves an older HEAD (RUN-REV-08). | `SKILL.md` step 20 |
| BUG-P6-02 | The regression test passes N of N headless runs at HEAD, N being the larger of 3 and the reproduction's k; one failure is a failed rerun, not noise. | One green run of a once-flaky symptom proves nothing. | `SKILL.md` step 20; `references/reproduction.md` §6 |
| BUG-P6-03 | The related tests run again, and the e2e specs of the flows the diff touches run through the e2e binding; with no UI runner bound, that is "not run" and a default on the ship sheet. | Adjacent flows are where a fix regresses; a missing runner is shown, never hidden. | `SKILL.md` step 20 |
| BUG-P6-04 | A small fix (at most 5 product files; no auth, permissions, data writes, build or shared configuration; no related check failing outside the baseline) skips the full suite, as a default the ship sheet shows and the owner can overrule. Otherwise it runs once, with the exact command recorded, and every failure at HEAD must be in the baseline. | The fix is judged only by the failures it introduced; on 3 of 3 audited small fixes the suite found none and cost 11 to 22 minutes. | `references/phases/p6-verify.md` |
| BUG-P6-05 | The AC matrix proves AC-1 (the ticket's expected behaviour) by the regression test N of N, AC-r rows for the adjacent flows the fix touches, and a parity row for a visual defect with a linked frame. Data a row needs is never hunted: a row on the screen's handling intercepts the response, the integration staying `probable`; a row on the changed server goes to the owner's manual check. | Every criterion has a row, a method and a result at HEAD. | `SKILL.md` step 20; `_shared/ac-verify.md` §4 |
| BUG-P6-06 | Results go to one final record per repository and HEAD, written before the gate line; a check that did not run says `not run: <reason>` and is listed on the ship sheet. | The ship sheet cites one record for everything it states about verification. | `SKILL.md` step 20; `references/evidence-records.md` §4 |
| BUG-P6-07 | A failure returns to the fix step; a fix made here returns to review only when the diff since the last round read changes the regression test, touches auth, permissions, data writes, build or shared configuration, or exceeds 150 changed lines outside tests; either way verification reruns the regression test and what the fix reaches, and the ship sheet names each commit that went unreviewed; at most twice, then `X-REPEAT`. | A second identical failure needs the owner's decision, not a third try; 7 audited review rounds found no Critical or High, so a verify-review loop buys little (EFF-10). | `references/phases/p6-verify.md` |

## Gates

| Gate | Type | Passes when | On fail |
|---|---|---|---|
| G4 | evidence | every check above green at one HEAD, which is the HEAD the last review round read or a later one under BUG-P6-07, or, after a fix made here, at an earlier HEAD that fix cannot reach, named in the record; every full-suite failure in the baseline; every AC row confirmed, or "probable: manual check pending" where the go-ahead approved the unit + manual default or BUG-P6-05 sent it there; a check recorded not run only as a default the ship sheet shows | back to the fix step, through review only under BUG-P6-07; at most twice, then `X-REPEAT` |
