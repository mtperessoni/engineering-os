# Fix plan: {subject}, to green

Run: {`<subject>/runs/ticket-tester-r<N>`}. Phase: P6, after final-sheet item 2 {A | B}. Verdict before the fix: {FAIL | PASS WITH NOTES}, at {repo}@{anchor SHA}. ({confirmed}, E-P5.22)

Written in English; the owner gets a short summary in the owner's language. Nothing tracked changes until you answer item 1 (`references/fix-to-green.md` §2).

Facts (no answer needed; every line ends with its label, contract §7)
- Goal: {the rows to turn green}, with no regression against the baseline. Out of scope: {the findings not taken, the not-fixable ones below, refactoring, the specs not promoted (Next 2)}. Round {1 | 2} of at most 2. ({confirmed}, E-{id})
- Fix branch: {repo}: {PR branch | `<branch>-green` from the anchor, because the PR branch is checked out at {path}}; first commit's parent {anchor SHA}. ({confirmed}, E-{id})
- Baseline: the P2 run at the anchor, full suite {passed}/{total} with failing IDs {ids | none} | green in CI ({status keys}), local run at the anchor {started | done: {ids | none}}. ({confirmed}, E-G-BUILD)
- Not fixable here, to Next as a bug run: {F{n}: {merged subject | contract change | other repository | other team} | none}. ({confirmed | probable}, E-{id})
- Defaults taken and deviations:
  - {each default with the fact it rests on | none} ({confirmed | probable}, E-{id})
- Time: spent {min} of the run; this fix {min}; the run now stops at {stop_at_min}. ({confirmed}, E-G-FIX-snap)

Fixes (one block per finding, in the order they are fixed)
- F{n} {severity} {row}: {what fails, one line}.
  - Cause: {file:line or rule, what it does}. ({confirmed | probable: read, the red test confirms it}, E-{id})
  - Options: A) {smallest change} B) {alternative}. Recommended: A, because {one clause}.
  - Regression test: {the run's spec | the failing test | a new unit test} promoted to {path}; red at the anchor: {E-AC-{n} | runs at step 27}.
  - Files: {paths}. Callers and risks: {caller, flow, covered by {row | test} | probable: read only | none outside the flow}. Minutes: {n}.

Regression guard (step 30): at the fix HEAD, build, lint, typecheck and, in each repository the fix changed, the full suite with the baseline's command; every row re-proved or carried; flag-off for the gated rows a fix touches; layout for the screens it changes; the verdict recomputed. At most two fix rounds, then the final sheet with what is open.

Done when:
1. {each fixed row confirmed N/N at the fix HEAD, by its regression test}.
2. No full-suite failure at the fix HEAD outside the baseline, no new finding, the last review round read the fix HEAD with no open Critical or High (`checks.mjs review`).
3. {the verdict after the fix is PASS or PASS WITH NOTES | other item}.

Choices
1. Fix as planned: the fixes above, on the fix branch, one commit each; nothing is pushed. A) yes B) yes with your changes (reprinted) C) no: the findings go to Next. Recommended: A.
2. Option per fix: {F{n}: A | B, …}. Recommended: {the recommended options}.
3. {Only when shown} Also fix {the pre-existing failure | the flaky row | the Medium or Low finding} {id}: outside the ticket. A) yes B) no. Recommended: {B, because it is outside the ticket | A, because it blocks {row}}.

Answer like "1A 2 F1A F2B 3B". In a session with a question tool, each choice is asked through it with its options; this file is the record.
