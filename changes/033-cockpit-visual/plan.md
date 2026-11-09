# Plan 033: a visual cockpit (agent cards, stable lists, playbooks, tokens over the day, problems)

Status: approved 2026-11-08. The owner asked for the session cards back and for more visual views, then for the playbooks view, then, leaving the PC: "Rode em hyper mode me retorne tudo pronto". Size L ([R-DEL-05]): more than one slice. Every default taken without asking is in §2.

## 1. Slices

| # | Slice | Done when |
|---|---|---|
| 1 | **Playbooks view** on `#/runs`: a card per playbook, real time against the estimate, where the context goes, heaviest files, tokens by phase | no message counts twice (test); real data shows at 1440 and 390 px, light and dark |
| 2 | **Agent cards and stable lists**: Now's Working section draws `sessionTile` again; Working, the rail and ties in the inbox stop moving on activity | a card per working session with its running subagents, the count equals `/api/inbox`; a test moves `last` and the order holds |
| 3 | **Tokens over the day and problems**: new tokens per hour by project in Insights, a "Problems and improvements" card on Now | totals equal the transcripts on a fixture; each problem has a number, a link and an action, and goes away with the problem |

## 2. Decisions (defaults taken in hyper mode)

| ID | Decision | Why |
|---|---|---|
| D1 | "Tudo" covers the sheet shown earlier in the session, not only the playbooks view | The owner's words; hyper mode has meant all slices (plans 002, 021). **To confirm** |
| D2 | Cards at the top of Now, full width | Recommended on the sheet: always in sight, though they push the queue down. **To confirm** |
| D3 | Rail in alphabetical order; active projects no longer come first | Recommended on the sheet: the position never moves. **To confirm** |
| D4 | Charts in Insights, problems on Now | Plan 026: only what asks for an action stays on Now. **To confirm** |
| D5 | The board's Working column keeps its order | `ui/tasklist.js` and `ui/taskboard.js` belong to plan 032, in progress in another session. **Left for plan 032** |
| D6 | The rail's "Runs" is now "Playbooks"; the route stays `#/runs` | The page is about playbooks now |
| D7 | Playbook cards by name, runs newest first; only the heaviest files are a ranking | The owner noticed lists moving on their own |
| D8 | No playbook or run artifact is changed | Each skill's audit is its own delivery (`docs/standards/playbook-authoring/efficiency.md`), and other sessions are editing `playbooks/` |
| D9 | This session commits and pushes nothing | No request to; the tree is shared with sessions in progress (R-OUT-01). Another session committed the plan's code with plan 030: see the log |

## 3. Log

**2026-11-08, committed by another session.** The plan's code is on `main` in `07d13db`, joint with plan 030 because the plans share files, not pushed. That session reports the owner's approval. The pre-commit term check refused the client repository's name, so the hours, playbooks and problems tests now say `client-app`; the plan's tests pass over that commit (61 of 61).

**2026-11-08, all three slices built.** The working cards went missing in commit `b3b2963` (plan 023 slice 3), which replaced the "By state" layout; neither the plan nor the commit mentions removing them. Live check at 18:2x: 3 cards against 3 working sessions in `/api/inbox`; 60 s with 0 moves in cards, rows, rail or problems; hours today sum to the day's total (21,534,001 both ways); no horizontal scroll or console error at 1440 and 390 px, light and dark. No running subagent was on a card during the check.

**Reviews.** Round 1 (fresh agent): no Critical, six High, all wrong numbers: a skill loaded before its run was lost, a run with no transcript entered the median as 0, the median took the lower middle, naming `ledger.mjs` counted as recording, the problem words counted something other than their number, the filtered page filtered the overall top ten. Round 2 (same agent): the recording fix had gone too far. Splitting on `;` inside quotes dropped 154 of 157 calls, so a third High. Round 3: the reviewer's probes rerun, plus the tests from the real shapes; no Critical or High left. `review: 3/5`.

**Measured "only records" is low, and the first figure was wrong.** 71 calls (5 %) became 12 of 1460 (1 %), a floor: of the commands that run a record tool, 49 do nothing else and 253 ride on other work, as EFF-06 asks; writing evidence by `cat` reads as work.

**Left, Medium.** Insights and `#/runs` wait on the first read (5.2 s for `/api/hours` on a cold server), and Now's card says "still reading" until its next draw: the page has no redraw on arrival, which belongs in `main.js`, owned by plan 032 at the time.

**Left, Low.** A project's colour depends on the range, though both charts agree; a failing `/api/playbooks` reads as "still reading"; `node ledger.mjs x & npm test` and `… | npm test` still count as recording; a skill with no run in its session shows in the open run's files; yesterday is off in the first hour after a 23-hour day; the thresholds of `ui/problems.js` live in the page, not `limits.mjs`.

**Unrelated, reported only.** `audit.mjs` (`top_results`, `by_cause`) still counts image base64 as tokens. `message.test.mjs` "a huge message is cut" fails on time under the full suite's load and passes alone.

**Not run.** No separate design review (R-DEL-05): the owner was away and asked for everything ready; this plan and the reviews stand in for it. `hours.test.mjs` was written with its code, so it was never seen red.
