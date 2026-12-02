# Plan 069 evaluation (2026-12-02)

What was measured after slices 1, 2, 4 and 5 landed on branch `plan-069`, against the Metrics table of `plan.md`. Field metrics need runs made under the new contract; they are measured at run-audit r5 and are marked so here. Each number names its source in this folder or the command that printed it.

| ID | Metric | Baseline | Now | Status |
|---|---|---|---|---|
| M1 | Records share of main-thread active time | 22.5% pooled, 25.7% median per run (78 runs) | 24% median on the corrected classification (81 runs re-derived, test loops now count as tests); 23.2% projected from the calls this plan removes mechanically | field: r5. The mechanical cut alone does not reach the 15% target; the rest depends on the one-append-per-gate and brief-pointer rules being followed (probable) |
| M2 | Record tool calls per run | 58 median | 51 projected: the standalone `checks.mjs labels`, `render`, `budget` and `validate` calls that `append --check` replaces (508 calls over 78 runs) | field: r5; target 40 needs the batching rule (76% of record turns made one call) |
| M3 | Ledger lines per run | 88 median (7,206 lines) | 17.1% fewer projected: 227 repeated answers, 141 snapshot lines, 757 step lines folded with their evidence, 108 legacy `learning` lines (`measure/replay-baseline.json`) | field: r5; under the 25% target, because `process` and `side_effect` lines stay written at the action (design review) |
| M4 | Derivation fidelity | n/a | answers 91.9%, briefs 95.3%, background tasks 47.9%, dispatches 59.7%, sheets 7.1%, outward 28.3%, final message 10.0%, report IDs 92.9% (`measure/replay-baseline.json`) | measured. Only briefs pass 95%; sheets and final message are owner-language renderings, not copies, so the transcript route was dropped (plan Log) |
| M5 | Resume fidelity mid-phase | n/a | not built: with the checkpoint dropped, every fact is still written at its action, so a stop mid-phase loses nothing it lost before | dropped with the design change |
| M6 | Audit power (first failure and stall named) | not measured | failed gates now need a summary; phase minutes, tokens and Core SHA are in every derived line | field: r5 |
| M7 | Cost and version per run | 0% | 81 of 81 re-derived lines of projects a and c carry tokens (median 46.7M per run), the Core SHA and phase minutes | met |
| M8 | Judge calibration | never computed | fidelity judge, 39 labelled pairs of 103: TPR 1.0 (9 of 9 owner rejections flagged), TNR 0.0 (30 of 30 owner acceptances also flagged), agreement 0.23 (`measure/calibration-fidelity.txt`) | met as a measurement; the judge over-flags (probable: the owner answers only flagged items, so TNR reads acceptance of flagged specs) |
| M9 | Regression suite by one command | none | `runner.mjs run --suite regression --trials 3`: 10 cases from run-audit drafts, pass@3 1, pass^3 1, 30 trials (`measure/regression-dry-run.txt`) | met |
| M10 | `validate` pass rate of new runs | 72% (65/90) | old ledgers still read (tests); new runs counted at r5 on the old validator's checks plus the two new refusals | field: r5 |

## What the evaluation changed

- The transcript-derived checkpoint (the plan's first design) was dropped by evidence: the replay showed only briefs above 95%, and the review showed that facts recorded late break the outward-action check and process tracking.
- The fidelity judge flags almost everything the owner later accepts: a candidate for the next run-audit, not a change here (out of scope).
- The measured cost per run (46.7M tokens median) was invisible before M7; it is now on every run line for the audit.

## Left for run-audit r5 (at least 10 runs started after this plan lands)

M1, M2, M3, M6 and M10 on field runs; whether the one-append-per-gate rule holds (record turns with one call, baseline 76%).
