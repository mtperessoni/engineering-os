# Plan 073 slice 0: measurement

What slice 0 built, how far its classifier can be trusted, and the baseline the later slices are compared against. Every number names the command that printed it.

## What `collect.mjs` gained

- **Time map.** Each derived line, and each `collect` run entry, now carries:
  - `minutes_agents`: the subagents' minutes by category (the main thread's minutes were already in `minutes`);
  - `agents`: `{n, active_min}`;
  - `calls`: `{main, agents}`, the tool calls by category.

  A subagent's wait for a continuation counts as idle, never as work. While the main thread waits on a foreground dispatch, that time is `dispatch` in `minutes` and the agent's work in `minutes_agents`, so never add the two into one total. The derived line is written to `metrics/runs/` as `v: 2` (the slice 0 classifier; `v: 1` lines count kit, maps and record-bound git queries differently), so the time map outlives the 30-day transcript cleanup.
- **Record waste.** `record_waste` holds `{evidence_ids, uncited, uncited_share, process_lines, paired_at_once}`:
  - an evidence ID counts as cited when a sheet, a ship body, the AC matrix, `report.md`, the final message or a gate line names it (an ID cited only by another evidence file still counts as uncited);
  - a pair written at once is a `process` started and stopped (same PID or task ID) under one second apart. The timestamps cannot tell a foreground command from a background one: a subagent's lines are appended in one batch when it returns, so a dev server it ran shows the same pair. Such a pair was written after the process ended, so the live leak check never saw it running. Slice 1 renamed this field from `foreground_pairs`.
- **Classifier categories.** `classifyCall` gained:
  - `kit` (the project's e2e kit, which before was counted as records);
  - `knowledge` (the project's maps in the Vault);
  - the `browser` tool's own server name.

  It also now classifies these calls by what they do rather than by the tool they name:
  - spec runs through `npm run` and a kit's `scripts/run.*`, and a test run's own output, are tests;
  - `git worktree` is the environment;
  - `git grep` and `git show <sha>:file` read the product;
  - a formatter that writes the product is a product edit;
  - a read-only git query whose answer goes into a run record is record work.

## How far the classifier can be trusted (EDD §9)

`label-sample.mjs` draws a seeded sample of tool calls and prints them without their category. The calls were labelled by hand, by the main thread, and then scored against the classifier.

| Sample | Source | Blind to the classifier's changes | Agreement |
|---|---|---|---|
| 1 (seed 7) | 4 bug-resolution runs of 2026-12-07 | no: the first fixes were made from it | 72% before, 94% after |
| 2 (seed 11) | the same 4 runs | yes, at first scoring | 76%; 90% after its fixes |
| 3 (seed 23) | 2 feature-development and 2 ticket-tester runs | yes, at first scoring | 78% |
| 4 (seed 31) | 2 older bug-resolution runs | yes, scored with the final classifier | **72%** |

- **Per-call agreement on blind samples is about 72% to 78%.** That is below the plan's 90% target, so the target is not met.
- What is left is mostly mixed commands: one shell call that runs a check and writes its result into a record, or reads code and queries git. Tuning further on the same samples only fits those samples.
- **Shares hold better than single calls.** On the blind sample 4, each category's share of calls is within 8 points of the labels:

  | Category | Labels | Classifier |
  |---|---|---|
  | records | 38% | 32% |
  | tests | 10% | 18% |
  | product-read | 18% | 18% |

- **The ±8 points hold for shares of calls only.** Minute shares were not checked: a test run lasts long and is counted once, so a misclassified long call moves the minutes far more than one call moves the count. Until a sample is scored weighted by minutes, compare arms on call shares, and read minute shares as direction only. Records are probably under-counted and tests over-counted.
- The labels are the main thread's, not the owner's. An owner-labelled sample would calibrate this further (EDD §7).

## Baseline: project a, 2026-11-24 to 2026-12-07

Printed by `node baseline.mjs --projects <Vault>/projects --project a --since 2026-11-24 --until 2026-12-07`. Medians per playbook. "Off tier" means [R-AGT-03] failed: the main thread or an `eos-*` dispatch ran on another model. **14 of 15 bug-resolution runs, 7 of 9 feature-development runs and 11 of 11 ticket-tester runs were off tier**, so model choice is mixed into every number below.

Reading notes:
- A median hides a category that only recent runs use. `kit` is 0 here because the e2e kit arrived in the last 6 bug-resolution runs. In those runs kit calls were 49 to 110 per run (median about 63), from `calls` in each run's entry.
- `text` is generation with no tool call: thinking, sheets and reports.

## QA hunt yield (decision 4)

The open QA hunt beyond the affected flows was measured on the 9 bug-resolution runs with a QA judge file in project a.

| Runs with findings | Findings | Critical or High | Fixed before ship |
|---|---|---|---|
| 7 of 9 | 1 or 2 each, Medium or Low | **0** | **0** |

- Findings outside the flows the fix touches were pre-existing or adjacent, and nothing was done about them in the run.
- The one Medium "caused" finding sat in the very flow the fix changed. A QA pass scoped to the affected flows would have found it.
- This supports decision 4 (scope QA to the affected flows) as **probable**.

## Generated tables

### bug-resolution: 15 runs (15 with transcripts; 14 off tier)

- wall minutes 138; owner wait 44; usd 28; tokens 75.6M
- active minutes: main 32.5, subagents 65.5; subagents per run 7
- tool calls per run 522; main thread 185
- evidence IDs 56, uncited share 0.3; process lines 26, pairs written at once 9

| Category | main min | subagents min | calls (all) | share of calls |
|---|---|---|---|---|
| tests | 0.2 | 28.6 | 59 | 13% |
| browser | 0 | 0 | 0 | 0% |
| product-read | 0.6 | 2.8 | 78 | 16% |
| product-edit | 0 | 0.7 | 15 | 3% |
| kit | 0 | 0 | 0 | 0% |
| knowledge | 0.1 | 0.2 | 9 | 2% |
| records | 8.6 | 8.2 | 183 | 35% |
| playbook-read | 0.5 | 0.5 | 30 | 5% |
| git | 1.3 | 1.3 | 32 | 6% |
| env | 1.6 | 0.8 | 30 | 5% |
| dispatch | 4 | 0 | 12 | 2% |
| text | 9.6 | 19.2 | 0 | 0% |
| shell-other | 0.2 | 1.2 | 20 | 4% |
| tracker | 0.1 | 0 | 3 | 1% |
| other | 0.1 | 0 | 5 | 1% |

### feature-development: 9 runs (9 with transcripts; 7 off tier)

- wall minutes 146; owner wait 5; usd 32.5; tokens 75.9M
- active minutes: main 40.2, subagents 91.2; subagents per run 7
- tool calls per run 599; main thread 128
- evidence IDs 9, uncited share 0.1; process lines 8, pairs written at once 0

| Category | main min | subagents min | calls (all) | share of calls |
|---|---|---|---|---|
| tests | 1.5 | 39.6 | 78 | 15% |
| browser | 0 | 0 | 0 | 0% |
| product-read | 0.4 | 3.6 | 142 | 23% |
| product-edit | 0.1 | 2.1 | 31 | 5% |
| kit | 0 | 0 | 0 | 0% |
| knowledge | 0 | 0.1 | 8 | 1% |
| records | 6 | 6.5 | 114 | 24% |
| playbook-read | 0.2 | 0.1 | 17 | 3% |
| git | 0.9 | 2.9 | 68 | 10% |
| env | 0.4 | 2.2 | 16 | 3% |
| dispatch | 1.7 | 0 | 11 | 2% |
| text | 6.8 | 24.7 | 0 | 0% |
| shell-other | 0.3 | 0.8 | 25 | 4% |
| tracker | 0 | 0 | 0 | 0% |
| other | 0 | 0 | 4 | 1% |

### ticket-tester: 11 runs (11 with transcripts; 11 off tier)

- wall minutes 75; owner wait 10; usd 14; tokens 29.1M
- active minutes: main 17.4, subagents 40.9; subagents per run 4
- tool calls per run 260; main thread 76
- evidence IDs 41, uncited share 0.1; process lines 5, pairs written at once 1

| Category | main min | subagents min | calls (all) | share of calls |
|---|---|---|---|---|
| tests | 0 | 15.2 | 21 | 10% |
| browser | 0 | 0 | 0 | 0% |
| product-read | 0.2 | 1.2 | 31 | 12% |
| product-edit | 0 | 0 | 0 | 0% |
| kit | 0 | 0 | 0 | 0% |
| knowledge | 0 | 0.1 | 1 | 1% |
| records | 3.4 | 12.8 | 108 | 37% |
| playbook-read | 0.1 | 0.4 | 12 | 7% |
| git | 0.4 | 1.1 | 17 | 5% |
| env | 0.5 | 3.9 | 24 | 11% |
| dispatch | 2.3 | 0 | 4 | 2% |
| text | 3.2 | 11.7 | 0 | 0% |
| shell-other | 0 | 2.4 | 21 | 6% |
| tracker | 0 | 0.1 | 6 | 3% |
| other | 0 | 0 | 7 | 2% |
