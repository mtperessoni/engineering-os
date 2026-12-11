# Plan 083 S2: where the main thread's money goes

Project `a`, closed runs started 2026-11-19 to 2026-12-11, read from the derived lines' `phase_cost` (`collect.mjs derive`, re-derived 2026-12-11). Prices are list prices from `tools/cockpit/prices.mjs`. A run with more than one main-thread model is left out (3 runs), because its split cannot be priced. Every figure below is computed from records, so each is confirmed as a count. A "would save" figure is an estimate (probable).

## Main-thread cost per phase

| Playbook | Runs | Main-thread USD | Top phases by main USD (share, mean context) |
|---|---|---|---|
| bug-resolution | 16 | $208 | ship 28% (262k), repro 19% (195k), review 17% (300k), intake 13% (132k) |
| ticket-tester | 13 | $81 | plan 31% (143k), report 26% (251k), build 23% (212k) |
| feature-development | 7 | $66 | tests 33% (244k), build-review 28% (232k), plan 21% (171k) |

Each main-thread call re-reads the whole context, so a phase's cost is mostly its call count times its context. Late phases run at the highest context (250k to 300k): bug ship, tester report and after, and every finish.

## The causes, ranked by their share of the money

| # | Cause | Measure | Would save (estimate) | Lever |
|---|---|---|---|---|
| 1 | The main thread runs on the deep tier | 31 of 36 priced runs had an Opus main thread. Since 12-09: 3 Opus, 2 Sonnet. The tier hook (`ff27da0`, 12-10) asks, and the measure shows the ask alone has not moved the launch model yet. | The same tokens at Sonnet cost $193 instead of $355 (46% of main-thread money). | Launch at the balanced tier. This is a standing owner decision (plan 065); the open question is how to make it hold. |
| 2 | Record calls at full context | 2,634 of 5,626 main-thread calls (47%) are records: ledger lines, state, evidence and sheets. | About as much as their share of calls, less what batching keeps. | Fewer, batched record writes per step (`append --batch` with the step's evidence, sheet and state in one call). |
| 3 | Late phases at peak context | Late phases (bug ship; tester report, finish and after; feature ship and finish) cost $102 of $355 (29%) at 250k to 300k context. | About $55 (15%), if they ran from a fresh session that re-reads about 40k. | One run phase per fresh session from `state.yaml`, or the ship phase handed to an executor with a brief (R-CTX-01, EFF-22). |

Shared sessions: 15 of 18 ticket-tester runs share their session with the run they test. Their peak context comes from the shared session, not from the tester run (the tester's own peak is 0.3M, the bug run's 0.4M). That is one more reason for lever 3: a tester run in its own fresh session would start at about 40k.

Monitor wakes are not in the derived lines, so they are not measured here. The 135 minutes one run lost to 9 timeouts is an audit case (the run-audit report), not a rate.

## What the owner picks (plan S2 "Build")

The plan builds the top one or two levers on the owner's pick, each with its test red at its base. None is built in this delivery. Lever 1 touches the launch tier, and levers 2 and 3 change how every playbook writes records or hands off a phase; each is a delivery of its own.
