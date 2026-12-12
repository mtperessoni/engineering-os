# Finding record

Read when: you record the first finding, question, adjacent observation or dropped candidate of a session (`references/finding-and-refuting.md` §4), and again in a follow-up round. The refuter brief is `assets/refuter-brief.md`.

## Where a finding lives

Each finding, question, adjacent observation and dropped candidate is one `evidence` line in the run's ledger, appended with `node "$EOS_CORE/tools/run-state/ledger.mjs" append <run> evidence @<file>` (contract §4). The ledger is the record a follow-up round reads back, so the fields are fixed and machine-readable; the sheet is rendered from these lines, never the other way round. The quoted lines go in `evidence/F<n>.txt` (at most 5 lines, redacted per contract §4a), because code in a JSON value is hard to read and may trip the credential check.

Required by the ledger: `id`, `claim`, `status`, `artifact`. Added by this playbook:

| Field | Value |
|---|---|
| `id` | `F<n>` for a finding, `Q<n>` for a question, `A<n>` for an adjacent observation |
| `claim` | The problem, one sentence |
| `status` | `confirmed` (a command of this run proved it), `probable` (traced by reading), `refuted` (dropped after refutation; the sheet's Dropped slot is rendered from these), `unverified` (a question) |
| `artifact` | `evidence/F<n>.txt`; the file must exist before the line is appended |
| `kind` | `review` (stored as `evidence_kind`) |
| `fp` | `<lens>/<path>/<enclosing symbol>/<root-cause slug>`; never a line number, so the same root cause keeps the same `fp` in every round even when lines move |
| `lens` | `correctness`, `tests`, `security`, `performance`, `design`, a project lens name, `open`, `boundary` |
| `severity` | `Critical`, `High`, `Medium`, `Low` (scale in `shared/review-standards.md`; the pr-review specifics are below) |
| `class` | `bug`, `risk`, `improvement`, `convention`; `improvement` and `convention` never block. A conflicting base that would revert base work (`references/review-state-and-range.md` §3) is `risk` with `fp` `correctness/<pr_base>/merge/revert-base-work` |
| `location` | `<path>:<line>` at the head, with `head` (first 12 hex digits), `side` (`new` or `old`) and `in_diff` (`yes` or `adjacent`) |
| `thread` | Only when an open thread already raises it (`references/review-state-and-range.md` §2): the thread id; the sheet cites the thread and no comment is drafted, and the finding still counts for the verdict |
| `thread_cause` | Only with `thread`: `as stated`, or `corrected: <the cause>` when the thread names the wrong cause; the summary then gives the corrected one |
| `at_head` | Only for an adjacent observation on an earlier pushed head (`references/review-state-and-range.md` §3): that head's SHA (12 hex digits) |
| `introduced_by` | Only when the range carries another PR's commits: that PR, from `git log -L` or blame at the head |
| `failure_path` | The failure scenario of the standards: input or state, then the wrong outcome; it must meet the severity's criterion |
| `suggestion` | A concrete change, or a question; no patch over 10 lines |
| `refutation` | The attempt to disprove it and its result, one line (every Critical and High, and every dropped candidate) |
| `by`, `refuter` | `self` or `fresh`; the fresh refuter's `stands`, `refuted` or `unclear` with its line |
| `earlier` | `new`, or `<previous run folder>/<id>` with the earlier comment id |
| `round_status` | Follow-up only, for an earlier `fp`: `fixed` (with the line that shows it), `open`, `outdated` (file or symbol gone) |

A changed status is a new line with the same `id`; the newest line of an `id` wins. A line is never edited.

Example (one line in the ledger; the fictional project of `example-review-sheet.md`):

```json
{"id":"F1","claim":"A re-submitted coupon is applied a second time to the same cart.","status":"probable","artifact":"evidence/F1.txt","kind":"review","fp":"correctness/src/cart/coupons.ts/applyCoupon/no-idempotency-on-resubmit","lens":"correctness","severity":"High","class":"bug","location":"src/cart/coupons.ts:48","head":"9c41e07ab2d3","side":"new","in_diff":"yes","failure_path":"user taps Apply twice before the first response returns -> two discount lines, total below cost","suggestion":"Return early when cart.coupons already holds this code; add a test that applies the same code twice.","refutation":"no guard upstream: the button is not disabled while pending (src/cart/CouponForm.tsx:22)","by":"fresh","refuter":"stands: no check of existing codes before push at coupons.ts:51","earlier":"new"}
```

## Severity

The scale, the failure scenario and one finding per root cause are those of `shared/review-standards.md` ("Weighing a finding"). What is specific to this playbook:
- A merge conflict whose branch-side resolution would revert base work is High.
- `class` follows the finding: `bug` and `risk` can block; `improvement` and `convention` never do, whatever their severity.
- An adjacent observation keeps its severity but never blocks, because the author did not touch those lines. The sheet lists at most 3 adjacent observations and at most 3 questions by default, so the owner's attention stays on the findings. Security is the exception: a secret or an exposure next to the change, or in an earlier head the host still serves, is always listed, cited by file, line and SHA as `shared/redaction.md` says, and flagged to the owner for rotation.

## Follow-up rounds

Read the previous run's newest line per `id`. For each earlier `fp`, append a line with this round's `id`, `earlier` pointing at it and `round_status`. An `open` finding is listed on the sheet with its earlier comment id and never drafted again; the author already has that comment. A new candidate whose `fp` matches an earlier one is that finding.
