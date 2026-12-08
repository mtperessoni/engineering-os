# P7 Ship

> Load this when you change the bug playbook's ship sheet: what it shows, which outward items it offers, the PR and ticket-comment bodies, the manual checks, or the order of outward actions.

## Purpose

Show the owner everything needed to decide what leaves the machine, one item per repository and action, each body rendered in full. The shared rules for outward items are [outward-and-safety](../../_shared/outward-and-safety.md); this page holds what the bug playbook adds.

## How it runs

```flow
start: G4 passed
step: Re-read the ticket
  changed -> owner: Reopen the go-ahead
step: Render every body | PR per repository, ticket comment; render check
owner: Ship sheet | G5: manual checks, push, PR, comment | answered
  manual check fails -> loop: Back to the fix | nothing below runs
step: Act on each A or B | push, then PR, then ticket comment; read each back
end: Finish
```

## Rules

| ID | Rule | Why | Implemented in |
|---|---|---|---|
| BUG-P7-01 | The ticket is re-read before the ship sheet; a changed behaviour or criterion reopens the go-ahead. | The fix answers the ticket as it was approved; shipping against a changed ticket ships something stale. | `SKILL.md` step 21 |
| BUG-P7-02 | The Facts block shows the diff per repository, the review count and HEAD with open findings, the final verification with counts, the bases with their check, the render check, blocked items, Outside the project, defaults and deviations since the go-ahead, what has left the machine so far, the tracker state, time against the go-ahead estimate and Not done. | The owner decides from the sheet alone (RUN-OUT-07). | `SKILL.md` step 21; `assets/ship.md` |
| BUG-P7-03 | Each AC row still "probable: manual check pending" gets its own manual-check item (0.n), answered before the push and PR items: A it holds (the row becomes confirmed), B it fails (back to the fix; nothing below runs), C not checked yet (the row stays probable, goes to Next). | Only the owner can make that check, and a failed one must stop the ship. | `assets/ship.md`; `_shared/ac-verify.md` §4 |
| BUG-P7-04 | Items: 1.n push per repository, 2.n PR per repository with its base, head, title and full body, 3 the ticket comment (only with a tracker, at most 15 lines), 4.n a media upload (only when real). A group line may answer every push and PR item at once. | One answer per action, with an explicit shortcut for the common case. | `assets/ship.md`; `_shared/outward.md` §1 |
| BUG-P7-05 | The PR body states the summary, the root cause, the regression test red at the base and green N of N at HEAD, other tests, evidence and the ticket. The ticket comment states the reproduction, cause and attribution, the fix and PR link, AC n of n, what QA checks with which flags, what is not done. | The reviewer and QA see the proof, not only the change. | `assets/ship.md` |
| BUG-P7-06 | On the security route, no body carries the exploit detail (payload, working steps against a deployed environment, identities or records reached); bodies name the area, the fix and the test only. | The PR and the ticket are read by more people than the exploit should reach. | `assets/ship.md`; Exits |
| BUG-P7-08 | The sheet names each test-only commit that went unreviewed under BUG-P6-07, and each check that did not run as its own item, answered first; running one redoes E-S20 and G4 and re-renders the sheet; a tests-only commit asked for after the sheet that leaves the regression test as it was needs no review round, only a rerun of what it reaches. | The owner decides on what actually ran. | `assets/ship.md`; `references/phases/p7-ship.md` |
| BUG-P7-07 | Outward actions run in order, each only on its own answer: the push, then each PR through the host route, then the ticket comment. The ticket is never transitioned, nothing is merged or deployed. | A PR needs its pushed branch; the ticket comment links the PR. | `SKILL.md` step 22 |

## Gates

| Gate | Type | Passes when | On fail | Owner choices |
|---|---|---|---|---|
| G5 | human | every outward item answered A, B or C, and each A or confirmed B ran with its side-effect record; a C goes to Next and never fails the gate | an unanswered item waits; an A or B that did not run is read back at its target and reported | 0.n manual checks · 1.n push · 2.n PR · 3 ticket comment · 4.n uploads; each A yes, B yes with edits, C no |
