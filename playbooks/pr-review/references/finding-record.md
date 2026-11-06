# Finding record and refuter brief

Read before you record the first finding of a session (step 14) and before you brief the refuter (step 15).

## Where a finding lives

Each finding, question and dropped candidate is one `evidence` line in the run's ledger, appended with `node "$EOS_CORE/tools/run-state/ledger.mjs" append <run> evidence @<file>` (contract §4). The ledger is the record a follow-up round reads back, so the fields are fixed and machine-readable; the sheet is rendered from these lines, never the other way round. The quoted lines go in `evidence/F<n>.txt` (at most 5 lines, redacted per contract §4a), because code in a JSON value is hard to read and may trip the credential check.

Required by the ledger: `id`, `claim`, `status`, `artifact`. Added by this playbook:

| Field | Value |
|---|---|
| `id` | `F<n>` for a finding, `Q<n>` for a question, `A<n>` for an adjacent observation |
| `claim` | The problem, one sentence |
| `status` | `confirmed` (a command of this run proved it), `probable` (traced by reading), `refuted` (dropped after refutation), `unverified` (a question) |
| `artifact` | `evidence/F<n>.txt` |
| `fp` | `<lens>/<path>/<enclosing symbol>/<root-cause slug>`; never a line number, so the same root cause keeps the same `fp` in every round even when lines move |
| `lens` | `correctness`, `tests`, `security`, `performance`, `design`, a project lens name, `open`, `boundary` |
| `severity` | `Critical`, `High`, `Medium`, `Low` (below) |
| `class` | `bug`, `risk`, `improvement`, `convention`; `improvement` and `convention` never block |
| `location` | `<path>:<line>` at the head, with `head` (first 12 hex digits), `side` (`new` or `old`) and `in_diff` (`yes` or `adjacent`) |
| `failure_path` | Input or state, then the wrong outcome; it must meet the severity's criterion |
| `suggestion` | A concrete change, or a question; no patch over 10 lines |
| `refutation` | The attempt to disprove it and its result, one line (every Critical and High) |
| `by`, `refuter` | `self` or `fresh`; the fresh refuter's `stands`, `refuted` or `unclear` with its line |
| `earlier` | `new`, or `<previous run folder>/<id>` with the earlier comment id |
| `round_status` | Follow-up only, for an earlier `fp`: `fixed` (with the line that shows it), `open`, `outdated` (file or symbol gone) |

A changed status is a new line with the same `id`; the newest line of an `id` wins. A line is never edited.

Example (one line in the ledger; the fictional project of `example-review-sheet.md`):

```json
{"id":"F1","claim":"A re-submitted coupon is applied a second time to the same cart.","status":"probable","artifact":"evidence/F1.txt","fp":"correctness/src/cart/coupons.ts/applyCoupon/no-idempotency-on-resubmit","lens":"correctness","severity":"High","class":"bug","location":"src/cart/coupons.ts:48","head":"9c41e07ab2d3","side":"new","in_diff":"yes","failure_path":"user taps Apply twice before the first response returns -> two discount lines, total below cost","suggestion":"Return early when cart.coupons already holds this code; add a test that applies the same code twice.","refutation":"no guard upstream: the button is not disabled while pending (src/cart/CouponForm.tsx:22)","by":"fresh","refuter":"stands: no check of existing codes before push at coupons.ts:51","earlier":"new"}
```

## Severity

- **Critical**: data loss or corruption, an exploitable hole, another tenant's or user's data visible, an outage on a main path, a safety net bypassed.
- **High**: an acceptance criterion not delivered, a regression of existing behaviour, changed logic whose only test cannot fail, a safety net weakened.
- **Medium**: a bounded real defect, or changed logic with no test.
- **Low**: maintainability with a stated cost, or a cited written convention.

Severity follows the failure path, not the lens: a performance issue that takes a main page down is Critical.

## Follow-up rounds

Read the previous run's newest line per `id`. For each earlier `fp`, append a line with this round's `id`, `earlier` pointing at it and `round_status`. An `open` finding is listed on the sheet with its earlier comment id and never drafted again; the author already has that comment. A new candidate whose `fp` matches an earlier one is that finding.

## Refuter brief

Saved as `subagents/refuter-brief.md`, one block per claim. It carries no reasoning, no severity argument and no other finding, so the refuter judges the claim from the code alone.

```text
You are a read-only refuter. Do not edit, run git commands that change anything, post or approve.
Repository: <path of the detached worktree, or the main checkout with every read at <head SHA> through git show and git grep>
For each claim, start from the assumption that it is wrong and try to prove it false from the code: an upstream
guard, a caller that never passes the input, a test that covers it, a flag that gates it. Answer "stands" only when
you can follow its failure path yourself; "refuted" with the line that disproves it; "unclear" when it needs an
input or a run you do not have.

Claim F<n>: <claim, one sentence>
Location: <path>:<line> at <head SHA>
Hunk:
<the diff hunk, redacted>

Return per claim, one line: F<n> stands | refuted | unclear — <the line that decides it, path:line> — <what input or run would settle it, if unclear>
```

The report goes to `subagents/refuter-report.md`; the dispatch gets a `step` line with `agent`, `model`, `brief`, `report` and `minutes` (contract §4).
