# Plan 037: one delivery pipeline for every ticket

Status: done (2026-11-10). Owner yes: 2026-11-10, "implemente o plano e me retorne pronto" (all five slices, no stop between them; each slice still reports). Size L: five slices. Design: https://claude.ai/artifact/AB7kRUUa35eFsszp24zPUJ (private to the owner); the owner's review of it and of this plan is the design review.

## Why

The ticket page (plan 033 and commit 680959c) says where a ticket stands in four places that can disagree: the state pill ("working"), the Now column ("Code review for 8 h"), the last status pill ("Not merged") and the move panel ("Done · nothing waits for you"), all on one ticket on 2026-11-09 (confirmed, screenshots of two real tickets). The status row holds up to 11 pills of equal weight on two lines; "What happened" is an event list ("+39 earlier"); the PR state shows three times. No view says how often a ticket went back.

The order of the milestones cannot tell rework: on one real bug the raw order gives 15 backward moves, almost all a new test run reproducing the bug before it checks the fix; about 4 were rework (confirmed on the snapshot). A return has to come from a gate that failed.

Playbook runs already have their own pipeline view, cost and phases (`#/pipelines`, `#/runs`). The owner wants one macro pipeline for the delivery, the same for every ticket, not one per playbook.

## The pipeline

Seven stations, fixed for every ticket; the type changes only what lights the first one:

| Station | Bug | Feature | Plan, ad hoc | Sends back to Build when |
|---|---|---|---|---|
| Understand | reproduced and cause found | requirements clear, criteria written | started | |
| Plan | plan approved (`planned` alone is probable; none on size S is skipped) | same | same | |
| Build | implemented, commit count | same | same | the return lands here |
| Review | rounds, Critical and High open | same | same | a round leaves Critical or High open |
| Test | verdict, criteria x/y, the reproduction no longer fails | verdict, criteria x/y | checks green | FAIL, BLOCKED, or red after a retest (`regressed`) |
| Pull request | PR, CI, approval on the host | same | hidden | CI red, changes requested, PR closed without merge |
| Done | merged, then closed in the tracker | same | closed by its note | a later regression reopens Test |

Each station is `passed`, `notes`, `now` (an agent works there), `wait` (it waits for the owner), `failed`, `redo` (passed once, must pass again after a return), `todo` or `skipped`, solid when a run recorded it and dashed when only a session suggests it. Its time is the time between entering it and leaving it. The holder (you, agent, nobody) comes from `stages.mjs`, which already decides it.

Three tags replace the status row everywhere a ticket shows: its station, its holder, and its returns (`↺ 3`, red while one is open).

## Slices

1. **The model** (about 90 min, 8 files). `shared/delivery.mjs`, pure, tests first: `deliveryOf({kind, bug, milestones, runs, stage, workState})` returns the stations with their signal, state, entry time and events; the station it is at; the holder; the returns `{from, to, count, open, why}` from the gates; the next step. `model.mjs` sets `row.delivery` on each subject, so no page fetches runs one by one. Done waits for the merge whenever a PR is open, so a closing note no longer marks a ticket with an open PR as done; `ui/move.js` reads the same answer.
2. **The ticket page, Overview tab** (about 120 min, 12 files). Head: type, title, the three tags. Under it the track: stations, return arcs, "you are here", and one line (where, for how long, next step). A click on a station opens its events and runs. Then three cards (criteria ring, what ran, pending and next) and your move. The status row, the "What happened" column and the Now headline go; `statusTags` and `journeyOf` retire once nothing imports them.
3. **The Pipeline page** (about 120 min, 12 files). `#/pipeline`, a rail item: a flow strip of the seven stations with a count each, split by holder; a board with one column per station and one card per ticket (type stripe, key, title, holder, returns, an age bar for its time at the station). Cards that wait for the owner glow amber and sit first in their column; a column never reorders by itself (order by entry into the station). Filters: project, type, holder; Done shows the last 7 days. The playbook runs list moves to a Runs tab of Playbooks; `#/pipelines` redirects there.
4. **The ticket page, more tabs** (about 120 min, 10 files). Overview, Timeline, Pull request, Criteria, Cost and effort. Timeline: one row per station over time on the existing flow axis (long pauses squeezed), the ticket's path as a stepped line that drops back on each return, runs and sessions as bars under it; it takes in the flow card and the story. Pull request: the PR history and its card. Criteria: the whole matrix, each criterion with the test that proved it. Tabs follow the address pattern of Cost and effort (`#/c/…`).
5. **Flow health and the board's dots** (about 100 min, 10 files). A Health tab on the Pipeline page: median time at each station (bug and feature), returns by gate, the age of work in progress by station, tickets done per week. Work's cards carry the seven dots and the returns tag.

Order: 1, 2, 3, 4, 5. Each slice ends with its tests, the ticket e2e (1440 and 390 px, light and dark) and a stop for the owner (R-DEL-02).

## Decision sheet

1. **Diagnosis**: where a ticket stands is said in four places that disagree, and rework shows nowhere.
2. **Plan**: the five slices above, one PR each unless the owner joins them.
3. **Goal**: an operator sees on one line where each ticket is, who holds it, what is left to Done and how often it went back, on the ticket and across all tickets.
4. **Out of scope**: a playbook's own phases and costs (they stay in Playbooks); new records in the run contract (every signal already exists); the tracker's statuses; Now and the inbox (they keep their lists; a later plan can add the tags).
5. **Estimate**: about 550 minutes over five slices.
6. **Done when**:
   1. `deliveryOf` tests cover a bug, a feature, a plan and each gate that sends back, and a reopened return after a regression.
   2. The ticket page shows the track and the three tags, with no status row and no "What happened" column, and one answer for where it stands.
   3. `#/pipeline` shows every open ticket by station, those that wait for the owner first in their column, and `#/pipelines` redirects to Playbooks' Runs tab.
   4. On three real tickets with rework, the returns counted match a reading of their runs.

## Open questions

1. After a failed test, is Review `redo`? Recommendation: only when commits came after its last round.
2. The `shipped` milestone (a push) makes the Pull request station probable when no PR is synced. Recommendation: yes.
3. "Pipelines" (playbook runs) becomes Playbooks' Runs tab, so the rail has one "Pipeline". Recommendation: yes.

## Log

- 2026-11-09: plan and design proposed.
- 2026-11-10: the owner gave no answer to the three open questions; each is taken as recommended (Review is `redo` only with commits after its last round; `shipped` makes the PR station probable; Pipelines becomes Playbooks' Runs tab), reversible on the owner's word. A blocked test fails its station without a return (a test environment that is down is no code to redo); the table above said FAIL or BLOCKED.
- 2026-11-10: slice 1 done. `shared/delivery.mjs` and 13 tests; `row.delivery` on every subject; the move panel reads its holder. On real tickets: the client bug with the most milestones is at Pull request, waits for the owner's merge (its closing note had made it "nothing waits"), 2 returns from failed tests; its 4 review rounds were clean. A run whose criteria are not a list crashed it (runs-why test); fixed with a test.
- 2026-11-10: slice 2 done. The head carries the type and the three tags; the status row, the state pill, "What happened" and the Now headline are gone (`statusTags` and `journeyOf` retired; `ticket-status.mjs` keeps `workType`). The track with its return arcs and a drawer per station; Overview's three columns are Done so far, What ran, Pending and next. A PR, a review or a test now counts as code built; repeated events fold with their count. Suite 697, 0 fail; ticket e2e at 1440 and 390, light and dark.
- 2026-11-10: slice 3 done. `#/pipeline` with Board and Lines tabs, filters by scope, type, holder and project; Done capped at its newest 12 with the rest in Lines. Active work by default: 41 subjects sit at Plan because they are sessions with no commit and no conclusion, so the default hides them. The playbook runs moved to `#/playbook-runs` (Playbooks' Runs tab), `#/pipelines` redirects there.
- 2026-11-10: slice 4 done, with two cuts. Tabs Overview, Timeline (`#/tl/`), Pull request (`#/pr/`, hidden for a plan or ad hoc work), Criteria (`#/ac/`), Cost and effort. Timeline draws a row per station on the flow axis, each event a dot, each return a dashed arrow to Build, where it is now up to now, and the runs under it; the story, the flow card and the Progress card moved there. Cut 1: no stepped line for the path (the dots per row and the return arrows carry the same facts; the owner can ask for it). Cut 2: Criteria shows the existing matrix card, not each criterion with the test that proved it (no record links a criterion to its test yet). Tests that looked for the story, the PR history or the criteria on the Overview now open their tab. Suite 741, 0 fail; ticket e2e on the real ticket with returns, 37 checks pass.
- 2026-11-10: slice 5 done. `shared/delivery-health.mjs` (4 tests) and each station's `passedAt`; the Health tab draws time at each station by type, returns by gate, work in progress by age and done per week, each chart with its legend and table view; it keeps the type and project filters and ignores the scope (its numbers are over all history). Work's cards, on the Flow board and the State board, carry the seven dots, the station and the returns tag. Done when 4, on real data: three subjects have returns, and each matches its records (the client bug: two failed test runs, its third passed with notes; a PR closed without merge; a branch whose two PRs closed without merge). Probable undercount: the client bug's PR review (18 threads answered on 9 November) counts no return, because the code host recorded no "changes requested" state for it.
- 2026-11-10: review over the combined diff, review: 2/5. Round 1 found 1 High and 3 Medium; each was fixed with its test. High: the PR gate had no passing gate, so a PR closed without merge kept a ticket at Build even after a new PR was approved; an open PR that is not failing, or a merge, now closes that return. Medium: Done reported open returns, and a regression after the merge did not reopen Test; it now does, and Done otherwise closes every return. Medium: a round with no time of its own was sorted first; it now takes its run's. Medium: runs, rounds or criteria in odd shapes crashed the snapshot build. Round 2 confirmed all four fixed, with no new Critical or High. Left as Low, for the owner: a closed ticket whose PR closed without merge reads "pick up"; a session's `verified` never closes a regression; one PR both closed and with changes requested counts 2 returns; "done in 7 days" in the header counts every done ticket under scope All; WIP skips a ticket with no entry time; two test assertions weaker than their names; a live PR with no timestamps cannot close an earlier return; a failed run written again after the merge reopens Done. Suite 751, 0 fail.
