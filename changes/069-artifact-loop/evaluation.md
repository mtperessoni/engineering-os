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

## A/B by playbook, round 1 (2026-12-02)

The projections above were tested on trials: the same fixture case, run on the Core before this plan (`1651875`) and after it (`0257484`), 2 trials per playbook (doc-audit prev: 1, its second trial was cut by a session restart). Each trial is a Sonnet subagent that runs the playbook from that arm's installed skills with a scratch Vault and does the subagent phases itself, so the absolute values are not a field run's; the delta between the arms is the measure. Harness: `measure/arms.mjs`, brief `measure/trial-brief.md`, the ticket-tester case `measure/cases/tt-title-search` (story F1 with a planted case-sensitivity defect). Per-trial lines: `measure/arms-r1.txt`.

| Playbook | M1 records share, prev → new (median) | M3 ledger lines | Appends | Refused record calls |
|---|---|---|---|---|
| feature-development | 29.0% → 16.5% | 52 → 38 | 8 → 11 | 2 → 8 |
| bug-resolution | 20.1% → 23.2% | 86 → 56 | 10 → 10 | 1 → 7 |
| ticket-tester | 20.9% → 30.4% | 72 → 52 | 8.5 → 7 | 3 → 2 |
| doc-audit | 27.4% → 43.6% | 39 → 35 | 10 → 13.5 | 1 → 9 |
| Pooled (7 and 8 trials) | 23.3% → 26.9% | 457 → 359 (−21%) | 63 → 83 | 7 → 26 |

- **Ledger lines: confirmed down** in every trial (−10% to −35%), with the same outcomes: every bug reproduced and fixed, every AC met, the planted defects found; `validate` 7/7 → 7/8 (the one failure was the harness refusing a subagent's `report.md` write).
- **Records time: not down** (confirmed). 164 label-check lines refused whole batches: 99 in `report.md`, 25 in `sheets/plan.md`, 18 in records (`evidence/G1.md`, `verification/ac-matrix.md`). The one-append-per-gate rule held in 1 trial of 8.
- **Part of the cost is quality the old arm skipped** (confirmed): feature-development t1's report had 21 of 21 bullet lines unlabelled before, 4 of 23 after.
- **The field baseline was overstated** (confirmed): the classifier counted wait loops and e2e scripts run from a run folder as records. Corrected in `tools/eval/collect.mjs`, it is 19.7% of active time over the 78 runs, not 22.5%.

Round 2 changes, from these findings: `append --check` runs the label check only on what the owner reads (`sheets/`, `final-message.md`, `report.md`; a record gets the render check), feature-development teaches the label format the check holds it to (a test now pins it for every playbook with a ledger), and `log.mjs note` files a note written from a run folder under that folder's project (6 of 15 trials landed in `_unregistered`). The EDD standard's gate now asks a measured A/B for any change that claims a saving (§2 step 5, §9).

## A/B by playbook, round 2 (2026-12-02)

The round-2 Core (`f25c7dc`, arm `fix`) ran the same four cases, 2 trials each, and doc-audit prev got its second trial. Round 1's trials stand as they were. The `fix` arm also carries plan 070, merged from main before the arm was cut, so a delta between `new` and `fix` is not only this round's changes (probable). Per-trial lines, medians and pooled totals: `measure/arms-r2.txt`.

| Playbook | M1 median, prev / new / fix | M3 ledger lines | Refused record calls |
|---|---|---|---|
| feature-development | 29.0% / 16.5% / 19.7% | 52 / 38 / 37 | 2 / 8 / 5 |
| bug-resolution | 20.1% / 23.2% / 29.2% | 86 / 56 / 70 | 1 / 7 / 7 |
| ticket-tester | 20.9% / 30.4% / 20.3% | 72 / 52 / 50 | 3 / 2 / 4 |
| doc-audit | 35.3% / 43.6% / 45.7% | 39 / 35 / 28 | 4 / 9 / 6 |
| Pooled, 8 trials each | 25.1% / 26.9% / 27.9% (records 14.0 / 14.9 / 14.3 min of 55.7 / 55.3 / 51.2 active) | 495 / 359 / 367 | 10 / 26 / 22 |

- **Labels on records: fixed** (confirmed). Label-check failure lines in records went from 18 in `new` to 1 in `fix`, and in `sheets/plan.md` from 25 to 10.
- **Refusals: down 15% from `new`, still twice `prev`** (confirmed). In `fix`, 88 of 118 failing lines are in `report.md`. Every fact line of the report must carry a label (contract §7), and the old arm never checked it. Whether `report.md` keeps that rule is the owner's decision; it is the largest cost left.
- **Records time: flat** (confirmed). 14.3 min against 14.0 before the plan. The share went up only because the rest of the work got shorter (51.2 active min against 55.7). The `fix` arm did not reach M1 ≤ the old arm's pooled 25.1%.
- **Quality: equal** (confirmed). `validate` passed 8/8. Every bug was reproduced and fixed, every feature AC was proved, both ticket-tester trials caught the planted case-sensitivity defect (AC-1 FAIL), and every doc-audit trial fixed the 2 planted errors.
- **Run notes: one more cause found** (confirmed). Two `fix` trials wrote their note from the run folder and it still landed in `_unregistered`. `EOS_VAULT` named the Vault by its 8.3 short name (`PERESS~1`) while the cwd had the long name. `projectOf` now compares the two paths after realpath, with a test over a junction.

What the two rounds say: the plan cut the ledger by about a quarter (−26% pooled, same outcomes). It did not cut records time, because the label check now holds owner-facing files to a rule the old arm skipped. The next saving has to come from writing less, not from checking less: generated sheets, and briefs by reference.

## Left for run-audit r5 (at least 10 runs started after this plan lands)

M1, M2, M3, M6 and M10 on field runs; whether the one-append-per-gate rule holds (record turns with one call, baseline 76%).
