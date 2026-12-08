# P6 Final verification

> Load this when you change what the bug playbook proves before the ship sheet: the regression rerun, related checks, e2e of touched flows, the full suite against the baseline, or the AC matrix.

## Purpose

Prove, at the one HEAD that ships, the one the last review read unless BUG-P6-07 lets a later fix go unreviewed, that the defect is gone, nothing around it broke, and every acceptance criterion holds. This answers the owner's bar, "are we 100 % green on all ACs?", with evidence instead of a reading of the diff.

## How it runs

```flow
start: The HEAD the last review read
step: Regression test N of N | headless, N at least 3
step: Related tests, e2e of touched flows
step: Full suite | once at HEAD, every failure in the baseline
step: AC matrix | AC-1, AC-r rows, parity
check: All green at one HEAD? | G4 | yes
  no -> loop: Back to the fix | once, through a review of the fix diff (BUG-P6-07); a second fix is X-REPEAT
end: On to P7 Ship
```

## Rules

| ID | Rule | Why | Implemented in |
|---|---|---|---|
| BUG-P6-01 | Final verification starts only after the last review round has reported, at the HEAD that round read or a later one BUG-P6-07 lets go unreviewed. | A verification made before a review fix proves an older HEAD (RUN-REV-08). | `SKILL.md` step 20 |
| BUG-P6-02 | The regression test passes N of N headless runs at HEAD, N being the larger of 3 and the reproduction's k; one failure is a failed rerun, not noise. | One green run of a once-flaky symptom proves nothing. | `SKILL.md` step 20; `references/reproduction.md` §6 |
| BUG-P6-03 | The related tests run again, and the e2e specs of the flows the diff touches run through the e2e binding; with no UI runner bound, that is "not run" and a default on the ship sheet. | Adjacent flows are where a fix regresses; a missing runner is shown, never hidden. | `SKILL.md` step 20 |
| BUG-P6-04 | The full suite runs once, at the HEAD that ships, through `verify.mjs suite`, with the exact command recorded, whatever the size of the fix; every failure at HEAD must be in the baseline, and only the files that failed rerun at the base. | The fix is judged only by the failures it introduced. Green is proven, never inferred from the size of the change (plan 073 principle 6, which removed the small-fix skip). | `references/phases/p6-verify.md` |
| BUG-P6-05 | The AC matrix proves AC-1 (the ticket's expected behaviour) by the regression test N of N, AC-r rows for the adjacent flows the fix touches, and a parity row for a visual defect with a linked frame. Data a row needs is never hunted: a row on the screen's handling intercepts the response, the integration staying `probable`; a row on the changed server goes to the owner's manual check. | Every criterion has a row, a method and a result at HEAD. | `SKILL.md` step 20; `_shared/ac-verify.md` §4 |
| BUG-P6-06 | Results go to one final record per repository and HEAD, written before the gate line; a check that did not run says `not run: <reason>` and is listed on the ship sheet. | The ship sheet cites one record for everything it states about verification. | `SKILL.md` step 20; `references/evidence-records.md` §4 |
| BUG-P6-07 | A failure returns to the fix step; a fix made here whose diff since the last round read changes a non-test file returns to review for that diff only; verification then reruns the regression test and what the fix reaches, and the ship sheet names each test-only commit that went unreviewed; a second fix after that review is `X-REPEAT`. | A second identical failure needs the owner's decision, not a third try; one review of the fix diff and `X-REPEAT` keep verification and review from looping (EFF-10), and no size threshold skips the review (plan 073 principle 6). | `references/phases/p6-verify.md` |

## Gates

| Gate | Type | Passes when | On fail |
|---|---|---|---|
| G4 | evidence | every check above green at one HEAD, which is the HEAD the last review round read or a later one under BUG-P6-07, or, after a fix made here, at an earlier HEAD that fix cannot reach, named in the record; every full-suite failure in the baseline; every AC row confirmed, or "probable: manual check pending" where the go-ahead approved the unit + manual default or BUG-P6-05 sent it there; a check recorded not run only as a default the ship sheet shows | back to the fix step once, through a review of the fix diff (BUG-P6-07); a second fix is `X-REPEAT` |
