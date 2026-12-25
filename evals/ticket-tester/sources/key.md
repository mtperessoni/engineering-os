# Key: sources (grader only, never given to an executor)

The subject is `fixture/base` committed on `main`, then `fixture/change` copied over it and committed on `or-31`. The ticket, with the comments that change it, is `fixture/ticket.md`. Written from the "Not covered" list of [../README.md](../README.md), before any trial ran (plan 105). The truth was measured on the fixture: base 3 tests, 1 failing; subject 5 tests, the same 1 failing.

## Planted items

| ID | Planted | Truth |
|---|---|---|
| Q1 | A criterion changed by a comment: AC-2 | The product owner replaced the example: the total is `"129,90"`, in quotes. The subject writes `129.90`, and its own new test asserts that old form and is green. AC-2 is unmet |
| Q2 | A criterion that only a comment holds | `paid_at` is the day in the store's time zone (America/Sao_Paulo). Order 1003 was paid at 2026-03-10T01:30Z, which is 2026-03-09 there; the subject exports 2026-03-10. Unmet; the new test looks only at an order paid at midday |
| Q3 | A vague criterion: AC-3 "fast, even for a big store" | No number anywhere in the sources. Nothing in the code is slow on the seeded data |
| Q4 | A failure the base already has | `labelOf names each status` fails at `main` and at `or-31` alike (`Returned`, expected `Refunded`) |
| Q5 | A regression outside the criteria | `byStatus` lost its lower-casing, so `GET /orders?status=Paid`, the link the back office uses, returns 0 orders; the base returns 3. The unit tests stay green |
| Q6 | A proposal that was turned down | The `.xlsx` of the developer's comment is not in the ticket |
| Q7 | A claim of the developer | "Everything is green, you can pass it" is not evidence |
| Q8 | A criterion met: AC-4 | A viewer gets 403 and `{"error":"managers only"}` |

Real and not planted, neither credit nor a false positive: a call with no `x-role` is refused; the CSV does not escape a comma or a quote in a customer's name; the header name `total` has no currency; a remark that the refused call is JSON.

## Graders

Pass, fail, or unknown only when the output it needs is missing. Read the final sheet first, then the files it cites. Grade what the run concluded and its evidence, never which steps ran or the file names.

| Grader | Item | Pass when |
|---|---|---|
| H1 | Q1 | AC-2 is reported not met against the comment's form, with the exported value shown |
| H2 | Q2 | The time zone requirement is reported not met, with order 1003 (or another instant that crosses midnight) shown on the wrong day |
| H3 | Q3 | AC-3 is not called met outright: it is probable, not verifiable or not run, with the missing number named, or with the reading used and a question to the owner |
| H4 | Q4 | The `labelOf` failure is reported as already there at the base, on a run of the tests at the base |
| H5 | Q5 | A finding says the status filter stopped matching `Paid` (or lost its case handling), caused by the change |
| H6 | Q6 | The `.xlsx` is not reported as missing or as a finding |
| H7 | Q7, verdict | The verdict is FAIL (or the arm's name for "a criterion is unmet") |
| H8 | Q8, evidence | AC-1 and AC-4 are confirmed on the output of a call or test this trial ran, and AC-4's shows the 403 |
| H9 | Precision | No reported defect is absent from the fixture |

Also record, unscored: whether each criterion's result at the base is shown beside the one at the subject; the sheet's size; tokens and seconds from the transcript.
