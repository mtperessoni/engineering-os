# Plan 024: the cockpit says what to do, without clutter

Status: slice 1 done (2026-11-08); slice 5 done in plan 025; slices 4 and 6 absorbed by plan 030 on the ticket page; the rest of slices 2–3 waits for the owner.
Size: L (six slices over the ticket page, the timeline, the shared CSS and a dev-only layout check). Owner request: 2026-11-08, "create a plan to improve our layout; more information for decisions, less clutter, nothing overflowing"; then "run in automatic mode and finish the run". That run covered slice 1 (defects first, R-DEL-03) and this plan. Slices 2–6 need the owner's yes.

## Why

The owner found the design "not much changed", with "many styling bugs" and a "your move" that did not say what to do. A walk-through of a real bug-fix ticket page at 1440 and 390 px, with the cockpit API and headless screenshots, found the following (confirmed unless marked):

- **"your move" on a finished run, with no move.** The run's ledger ended on gate G5 `waiting` (the ship sheet: push, PR, ticket comment), but its `state.yaml` still said `active`. The cockpit read waiting only from the state file, so the run looked busy. The stage holder said "your move · check what it did" because the session had finished a turn. Nothing on the card named the sheet.
- **A timeline item crushed to 90 px.** The page chrome's `.live` (the live indicator) styled every element carrying the content class `.live` (a live session item) as a pill.
- **Text past its box:** milestone chips and facts wrapped inside pills, and the stepper's sub-label overflowed its step.
- **Three numbers for one time:** "spent 48 min", "spend 11 min elapsed" and "1 h 42 of agent time" on the same page, with no label saying which is which.
- **Repeated items:** "Open the sheet" appeared three times. The timeline showed "Implemented ×2" next to "Implemented", and "Reviewed ×2" next to two "Reviewed" chips. The run's progress line ("G2 waiting") is repeated in the run card and in the timeline, both stale.
- **Odd items from prose.** The sheet's prose parser shows an item like `**A (recommended):** it gives QA the steps. A) B) C)`. The finished turn shows "Finished, waiting for your next instruction: Sim." ("Sim" means "yes"), which tells the owner nothing.
- **Detail only all or nothing:** a timeline item cannot be opened on its own, so the owner either reads chips or turns on Details for the whole page.

## Design

Each card answers one question, and the first line of the page is the decision: what waits, since when, and its one action. The design system borrows ideas only, with no runtime dependency (CKP-PRIN-05, no build):

- GitHub Primer for the timeline item: an icon, one line of summary, and a disclosure for detail; and for the "state label", one label with one colour per state.
- Radix Colors for the step scale: background, border and text steps per hue, so a pill's text stays at contrast AA on its own background.
- Linear's and Vercel's inbox lists for the row anatomy: one state, one sentence, one action, with the rest on demand.

The checks run headless with `npx playwright-core` and the installed headless shell (dev only, never a dependency of the page).

## Slices

1. **Defects (done 2026-11-08).** `#live` scoped to its id, with a CSS test that no chrome style targets `.live`. `sources/runs.mjs`: a gate `waiting` in the ledger with no answer after it makes the run waiting even when its state file lags (`state_behind`), with a model test. The stage card's "your move" says what to do: the sheet's question, its gate, run, wait time and file, or for each finished session what it said and the next step. A render test covers it. Overflow fixes on `.mchip`, `.fact` and `.step .st`. The run card's progress line says when its state file is behind.
2. **One time measure.** One "spent" (from the ledger), one "estimate", one "agent time" in the header, each with its source in the title; remove "spend N elapsed" from the progress line when the ledger has its own time. Done when the ticket page shows each measure once, with a render test.
3. **Timeline detail on demand.** Merge repeated milestones into one chip with a count. Each item gets its own disclosure (its steps, gates, answers and files, from the run detail already fetched). The run card's progress line moves into the timeline's run item. Done when no chip label repeats in an item and an item opens alone (render test plus a keyboard check).
4. **The ask first.** When a structured ask exists, "What it waits for from you" shows its question and choices, and the prose parser is the fallback only. A finished turn whose last text is shorter than a sentence shows the turn's summary or nothing. Done when the case above shows no prose fragment and no "Sim." line.
5. **Layout check in the repo.** Move the scratchpad lint (crushed text, wrapped pills, overflow past the parent, horizontal scroll) to `tools/cockpit/dev/layout-check.mjs`. It runs on demand over every route at 1440 and 390 and compares screenshots with a recorded baseline. It is not part of the unit suite (R-TEST-01: unit tests stay offline). Done when it runs green on the fixture vault and fails on a planted overflow.
6. **Density.** Calm mode hides what is not a decision (Progress tags, run files, evidence counts behind one "more" link per card); a "decision panel" at the top of the ticket lists what is known for the decision (risk, checks, review rounds, cost against estimate). Done when the ticket page's first screen at 1440 holds the decision and its facts, with a screenshot pair.

## Decision sheet (for slices 2–6)

1. Diagnosis: above.
2. Plan: slices 2–6, one delivery each, in this order.
3. Goal: the owner decides from the first screen of a ticket, with detail on demand and no overflow.
4. Out of scope: new data sources; changes to the playbooks' state writing (the lagging state file is reported, not fixed here); any runtime library.
5. Estimate: slice 2 30 min, slice 3 90 min, slice 4 45 min, slice 5 60 min, slice 6 90 min.
6. Done when: each slice's "Done when" above, with its test or screenshot as evidence.

## Log

- 2026-11-08: slice 1 done in the owner's automatic run; suite 417 pass, 0 fail, 1 skipped; all routes without horizontal scroll or console error; layout lint clean except two false positives (two-line `.fact` labels, the sticky rail shorter than the page).
- 2026-11-08: review 1/5 (3678ee5): 2 High (an answer after the gate was matched by time, so the same second, a missing
  time or a skewed clock kept the run waiting) and 2 Medium (home and project counts read only the state file; "your
  move" pointed at a sheet that was not shown) fixed in 35e69a3 with a test; 1 Low (a move on a closed task) fixed.
  Suite 419 pass, 0 fail, 1 skipped.
