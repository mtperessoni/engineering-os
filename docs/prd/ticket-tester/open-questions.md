# Open questions

> Load this when you change the ticket-tester playbook and want the gaps and decisions still open. Each item says where it was found; the owner's decisions of 2026-11-07 are listed after the table, and items 5, 9, 11 and 12 stay open.

## Found while writing this PRD (2026-11-07)

| # | Question | Where |
|---|---|---|
| 1 | The rule prefix `TT` is not in the standard's list (`docs/standards/playbook-prd.md` §4), and `docs/prd/INDEX.md` and `_shared/README.md` "Choosing a playbook" have no ticket-tester row. `tools/prd/build.mjs --check` already validates `TT-…` references, since it learns prefixes from the rules it finds. Add the three entries when plan 008 closes, or in its slice 3. | plan 008 files, owned by that plan |
| 2 | No binding names the build command. Default proposed: the repository's own build script, else the typecheck; add `build_cmd` beside `test_cmd`? | `_shared/bindings-and-workspace.md`; TT-P2-01 |
| 3 | No binding names how to reach a service's API (base URL, auth flow, contract file). Default proposed: the environment map. Add an `api` binding? | TT-P3-07 |
| 4 | No estimating row for a test run. RUN-LIFE-15 has medians for review, feedback, bug and feature, not for testing; the scope line's estimate rests on what? And RUN-LIFE-14 and RUN-LIFE-16 tie the one estimate and the stop point to a go-ahead the tester never has: proposed, the stop point is 1.5 × the scope-line estimate, counted from the start. | `_shared/estimating.md`; `_shared/run-lifecycle.md`; TT-S0-05 |
| 5 | No baseline: the owner's transcripts have not been scanned for standalone test or QA asks (turns, minutes, what was re-asked). | [metrics.md](metrics.md) |
| 6 | The tester has no go-ahead, so RUN-LIFE-04 ("before the go-ahead, missing information never stops the run") would cover the whole run. G-ASK stops it on a blocking input, as the owner asked. Is this a tightening RUN-EXIT-01 allows, or does the shared rule need a read-only variant? | `_shared/run-lifecycle.md`; TT-P1-09, TT-P3-01 |
| 7 | Running every proof at the base (a new spec, TT-P3-04, and an implementer's test before it may count, TT-P3-02) needs a second stack and may double the P3 time. Mandatory, or only for UI criteria, or only when the base stack is cheap? | TT-P3-02, TT-P3-04 |
| 8 | A `pre-existing` red test gives at best `PASS WITH NOTES`. The owner's bar is "everything green": should a pre-existing failure in the touched area give `FAIL`? | TT-P2-03, the verdict table |
| 9 | feature-development and bug-resolution prove criteria in their own final verification. Should they call the tester's P2 to P4 as one shared method, so the rules live once? That would move rules from those playbooks into `_shared/`. | RUN-VER rules; `_shared/ac-verify.md` |
| 10 | Should the verdict also be offered as a PR comment (not an approval) when the PR host is bound, or only on the ticket? | TT-P5-04, TT-P5-06 |
| 11 | Layout comparison is visual, by checklist. Is a pixel-diff tool with a threshold worth adding later, and for which projects? | TT-P4-04 |
| 12 | Accessibility (contrast, labels, keyboard) is out of scope unless a criterion names it. Should it be a default check on a front-end surface? | README non-goals |
| 13 | The tester never commits its specs (TT-P5-05). Which playbook adds them later: feature-development as a small delivery, or a lighter route? And on a teammate's PR, the PR's own branch or a branch of its own? | TT-P5-05 |
| 14 | Writes to a shared environment stop per action as `X-SAFETY` (TT-P3-08). If a project's QA environment is meant for test data, should a project binding allow writes there without a stop, as a safety-net change the owner approves once (RUN-SAFE-06)? | TT-P3-08 |
| 15 | Derived rows use IDs `AC-n.k`, which `playbooks/_shared/ac-verify.md` §4 does not list; TT-P3-11 claims its format. Add the ID form there when the SKILL is written. | TT-P1-03, TT-P3-11 |

## Decided when the playbook was built (2026-11-07, plan 019)

The owner took the recommended answer of each item ("Siga em frente e implemente"):
- **1**: the `TT` prefix is in the standard, and ticket-tester has its rows in `docs/prd/INDEX.md` and `_shared/README.md`.
- **2, 3**: no new binding; the build and the API are defaults on the scope line (`SKILL.md` step 3).
- **4**: the estimate starts from the "ticket test" line of `_shared/estimating.md`, marked `probable`; `stop_at_min` is 1.5 × the estimate counted from the scope line (`SKILL.md` step 7; `_shared/run-contract.md` §6).
- **6**: G-ASK stays a playbook-level tightening, stated at `SKILL.md` step 13; the shared rule is unchanged.
- **7**: base runs are mandatory for every spec the tester writes and every implementer's test cited as proof.
- **8**: a `pre-existing` failure gives at best `PASS WITH NOTES`, as the verdict table says.
- **10**: the verdict leaves the machine only as the ticket comment.
- **13**: the specs go to Next as a small feature-development delivery; the branch is that delivery's decision.
- **14**: every write to a shared environment stays an `X-SAFETY` stop; no binding.
- **15**: `AC-n.k` is listed in `_shared/ac-verify.md` §4.

## Review of this PRD (2026-11-07)

One read-only review, `review: 1/5`: 4 High (an incomplete verdict table, writes to a shared environment before the final sheet, committing specs from a read-only run, the implementer's tests certifying the change) and 9 Medium, all fixed in the text above, with items 4, 7, 13, 14 and 15 recording what stays open. Left as Low: some rules still hold two behaviours (TT-P3-09, TT-P1-06), to split when the SKILL steps are written.
