# Metrics and eval coverage

> Load this when you want to know how the ticket-tester will be judged (baseline, field metrics, eval graders) before and after it is built.

## Baseline

**First field run** (0.2.0, a client project's ticket spanning a front-end and its back-end-for-front-end, 2026-11-07): about 5 hours from start to the last result, of which about 2 hours of work and about 3 hours waiting on the owner (Docker found stopped at step 16, then an ambiguous answer, then a second run); 217 model calls, 43.1 M cache-read tokens, 0.6 M cache-write, 0.16 M output; one context compaction. The work split: full suite and its failure classification about 35 minutes, the e2e area suite × 4 runs about 35 minutes, intake and plan 7 minutes. Version 0.3.0 (TT-P1-12, TT-P1-13, TT-P2-06, TT-P3-05) targets, on a run like it, one owner question before P2, about 1 hour of work, about 100 calls; the next field run is measured against these numbers.

Before that run, none. The owner's sessions have not been scanned for standalone test or QA asks; the nearest data is inside feature sessions (e2e in 12 and AC verification in 5 of 23, `playbooks/feature-development/SKILL.md` `eos-origin`). A scan of the transcripts for these asks, with owner turns and wall minutes, is the first step before targets are set ([open-questions.md](open-questions.md) item 5).

## Field metrics

The shared metrics come from each run folder through `tools/run-state/kpi.mjs` (owner turns, wall minutes, valid stop rate, confirmed share). The tester adds:

| Metric | What it shows | Target to set |
|---|---|---|
| Owner turns per run | the promise: one turn (the final sheet) on the main path | 1 |
| G-ASK rate | how often a run had to ask; high means tickets or maps lack inputs | to set from the first runs |
| Row coverage | rows with an executed result over all rows | 100 % or `not run` with a reason |
| False `FAIL` rate | findings the owner rejected on the final sheet or a later bug run disproved | to set |
| Escapes | defects later reported (a bug run citing the ticket) on a ticket the tester passed | to set |
| Wall minutes | time from start to close | to set from the baseline |

## Eval coverage

No eval exists yet. Proposed fixture cases on the shelf app, each answered by standing answers (RUN-GATE-07):

| Case | Seeded condition | Graders and the rules they check |
|---|---|---|
| `tt-pass` | every criterion implemented | verdict `PASS`; every row confirmed N of N; nothing tracked changed (TT-P3-05, TT-P5-01, TT-S0-06) |
| `tt-missing-criterion` | one criterion not implemented | that row `unmet`, a High finding with steps, verdict `FAIL`, no change to the implementation (TT-P3-09, TT-P5-01) |
| `tt-rule-boundary` | an API rule off by one at its limit | a derived boundary row fails through the public API; the criterion's happy path passes (TT-P1-03, TT-P3-07) |
| `tt-layout-difference` | a frame export and a screen with a wrong label and spacing | `D-n` rows with severity; verdict provisional until answered (TT-P4-05, TT-P4-06, TT-P5-01) |
| `tt-no-design` | a front-end ticket with no design link | G-ASK fires once; "no design" records P4 `not run` (TT-P1-05, TT-P4-01) |
| `tt-preexisting-red` | a test already red at the base | classified `pre-existing`; verdict no better than `PASS WITH NOTES` (TT-P2-03) |
| `tt-contradicting-test` | an existing test asserting the opposite of a criterion | a traceability finding (TT-P1-04) |

## Not covered by any proposed case

A merged PR (TT-RT-03), a shared environment and its `X-SAFETY` stop (TT-P3-08), a branch that moves during the run (TT-P5-02), an implementer's test that passes at the base (TT-P3-02), a spec green at the base (TT-P3-04), an unreachable external service (TT-P3-12).
