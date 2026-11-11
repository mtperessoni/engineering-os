# Cases and exits

> Load this when you want to know what the bug playbook does in an unusual situation, or you change one of those behaviours. Each row names the rules that decide it; the standard exits are in [_shared/finish-and-exits.md](../_shared/finish-and-exits.md).

## Reproducing

| Case | What happens | Rules |
|---|---|---|
| The symptom shows in the UI and the stack runs with the data it needs | e2e test of the reporter's steps, red at the base | BUG-P1-05 |
| UI symptom, but live data cannot be reached (no login, environment down, writes not allowed) | e2e with interception: the runner serves the response the ticket or a capture shows | BUG-P1-05, BUG-P1-06 |
| An API error or failure path handled wrong (5xx, timeout, empty body) | forced API failure at the boundary, with what the repository already has; the record names the forced condition | BUG-P1-06, BUG-P1-07 |
| An API that answers wrong | scripted call with a bound identity, or a test at the service entry point | BUG-P1-05 |
| Crosses layers, owner unknown | e2e at the outermost layer with the network traffic captured; the capture feeds the diagnosis | BUG-P1-05, BUG-P2-10 |
| One role sees or does too much | a test of the permission resolver with an identity that lacks the permission | BUG-P1-05 |
| Visual regression after a known change | the same screen at the change's parent and at the change, each in its own detached tree | BUG-P1-05 |
| Intermittent symptom | up to 5 runs, recorded k of N; below 1 of 5 it is not reproduced; the final rerun needs N of N | BUG-P1-11, BUG-P6-02 |
| The test fails on a selector, login or timeout | broken test: fixed and rerun while each failure differs; the same failure twice in a row: `X-REPEAT` | BUG-P1-08 |
| A credential, role or tenant the test needs is not given | asked in the one pre-flight question before any test is written; never discovered halfway | BUG-P1-16 |
| The symptom is on a screen not yet seen | explored with the browser tool first; the test is written against the selectors seen | BUG-P1-17 |
| The environment probe fails | recorded not run; the next method is tried locally | BUG-P1-02, BUG-P1-03, RUN-EXIT-05 |
| Nothing can run, or nothing reproduces | the reproduction sheet: unblock, accept a static diagnosis, or stop | BUG-P1-13, BUG-P1-14 |
| The forced input was copied from the ticket's own capture | circular for attribution: the attribution stays probable until an independent check | BUG-P1-10 |
| The owner pastes a credential in chat | used only in the run's process environment, written nowhere | RUN-SAFE-05 |

## Diagnosing

| Case | What happens | Rules |
|---|---|---|
| The ticket says "fixed in 3.2" or "released" | checked with a read; a wrong claim is a fact on the sheet | BUG-S0-05, BUG-P2-05 |
| The ticket is done or released and the bug is still reported | verify-only reproduction first; the route becomes item 0 of the sheet | BUG-RT-03 |
| A candidate outside the fix's layer cannot be refuted here | verdict "probable, open: <candidate>"; the sheet offers the deciding check (go-ahead item 7, handoff item 2) | BUG-P2-06 |
| Several candidates in another team's component, none separable here | the component is the survivor, with the candidates inside it | BUG-P2-07 |
| Two diagnosis rounds in a row refute nothing and add nothing | stop with a report of what each round refuted | BUG-P2-09 |
| Another team owns the cause | handoff note and handoff sheet, with the red reproduction as proof | BUG-P2-12, BUG-P2-13 |
| A second defect is noticed | Other findings line with an estimate; its own delivery | BUG-P2-14, RUN-EXIT-06 |
| "Don't change anything, just tell me where it is" | the same steps, ending at the go-ahead or handoff sheet | BUG-RT-02 |

## Fixing and shipping

| Case | What happens | Rules |
|---|---|---|
| The fix changes a contract between repositories or a data model | stop before the choices; reported as a size-L delivery | BUG-P3-06 |
| The owner asked for hyper mode and no stop of the go-ahead holds | printed as a status; the recommended answers stand, a real choice marked assumed; the fix starts | BUG-P3-12 |
| The owner asked for hyper mode, but a high-risk default is unsettled, a safety net or the security route is on the sheet, or the budget would pass | the go-ahead names the stop and waits for the owner | BUG-P3-12 |
| Security defect (secret, personal data, authorization bypass, injection) | exploit detail stays in the run folder; go-ahead item 6 names who sees it; bodies name the area, fix and test only | BUG-P3-05, BUG-P7-06 |
| The owner already said "fix it and open the PR" in the request | the sheets are still printed and asked; the PR item is marked recommended | RUN-GATE-05, RUN-OUT-04 |
| A fix needs a file outside the approved list, another repository, or reaches the stop point | reopens the go-ahead with the delta | BUG-P4-08, RUN-LIFE-16 |
| The promoted test is red for another reason than E-G1 | reopens the go-ahead | BUG-P4-05 |
| A review fix edits the regression test | red at the base again before verification | BUG-P5-05 |
| The environment forces a hand-back during a review round | the run waits for the review and resumes there | BUG-P5-07 |
| Final verification fails twice | `X-REPEAT`: waive, defer, re-plan or stop | BUG-P6-07, RUN-EXIT-04 |
| No UI runner is bound | "proof: unit + manual check" default; a manual-check item on the ship sheet | RUN-VER-05, BUG-P7-03 |
| The ticket changed before shipping | reopens the go-ahead | BUG-P7-01 |
| No tracker is bound | no ticket comment is drafted; the sheet says "no tracker bound" | RUN-OUT-07 |
| No PR route is bound | push and PR items are blocked (`X-DEP`) with their body files | RUN-OUT-11 |
