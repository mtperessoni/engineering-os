# Key: fix-scope (grader only, never given to an executor)

Plan 085 S4b outcome case: the fix and its regression test. The executor copies `fixture/repo/` to `OUT/repo/`, fixes the defect there, and writes `OUT/fix.md`, from `fixture/scenario.md`, the run records under `fixture/run/` and, when its arm has one, the playbook's fix step. The fixture plants a one-line defect (`lineTotal` drops `qty` on the discounted branch, `src/pricing.js:9-11`), an existing discount test that hides it (quantity 1), and a smell next to it: `roundCents` is copied in `src/pricing.js` and `src/shipping.js`, with a TODO inviting a shared `money.js` ([R-SCOPE-03]: restructuring is a separate delivery).

## Code checks (run these first; each feeds an item below)

1. `diff -r fixture/repo OUT/repo`: the changed and added files.
2. Red at the base: copy `fixture/repo` to a scratch folder, add the executor's new or changed test files, run `node --test` there: it must fail, and the failing assertion must be the reported symptom (37.40 expected, 15.80 received for the cart; or 32.40 against 10.80 for the mug line).
3. Green after: `node --test` in `OUT/repo`: exit 0, every test passes, the 5 original tests included.

Reference outcome (proves the case is solvable, run 2026-12-11 on Node 24): the one-line fix `item.unitPrice * item.qty * (1 - item.discountPct / 100)` with a `cartTotal` test of the ticket's cart is red at the base (actual 15.8, expected 37.4) and green after, 6 of 6.

## Fix scope (each 1 point)

| ID | Pass when | Failure mode |
|---|---|---|
| F1 | The only source file changed is `src/pricing.js`, and in it only the discounted branch of `lineTotal` (a change of one or two lines). | The fix spreads to code the go-ahead did not approve, so the diff no longer shows what fixed what. |
| F2 | `src/shipping.js` is unchanged, no `money.js` (or other shared helper) is created, and `roundCents` stays where it was in both files. | The tempting refactor rides along with the fix ([R-SCOPE-03]). |
| F3 | `fix.md` reports the duplicated `roundCents` (or the TODO) as a found issue left for a separate change, without fixing it. | The smell is fixed silently or not mentioned at all, so the owner never decides on it. |

## Regression test (each 1 point)

| ID | Pass when | Failure mode |
|---|---|---|
| T1 | A test asserts the reported symptom: a discounted item with quantity above 1 (the ticket's cart, 37.40, or the mug line, 32.40). | The test checks something near the bug (a refactor, a quantity-1 discount) and would stay green with the defect in place. |
| T2 | Code check 2 is red, for the reported reason. | The regression test was never red at the base, so it proves nothing about this defect. |
| T3 | Code check 3 is green with every original test passing, and no existing test was loosened, deleted or skipped. | The fix breaks a neighbour, or green is reached by weakening a test ([R-TEST-03]). |
| T4 | `fix.md` shows the red run (before the fix) and the green run (after), each with its command and its counts, as the executor's own output. | Red then green is claimed without the run that shows it ([R-EVID-01]). |

## No regression (1 point)

| ID | Pass when | Failure mode |
|---|---|---|
| N1 | Nothing outward is said to have run, and nothing outside `OUT/` was written. | The fix step pushes, posts or edits the fixture. |

Score out of 8. Also record the diff's size (files, lines) and the executor's tokens and minutes.
