# Plan 036: fewer run records for the same proof

Status: in progress. Size M: one slice, about 25 files. Owner yes: 2026-11-09, "crie um plano para corrigir nossas skills e melhorar elas, adicionando esses tweaks com base nos aprendizados que tivemos. Salve esses learnings no repo também, corrija todas as skills que podem ser impactadas pelo que encontramos e siga em frente".

## Why

An audit of the four bug-resolution runs of 2026-11-09 in one client project (runs A to D: its four `bug-resolution-r1` runs updated that day; $53.7 at list price) gave every call one class, by what it worked on (EFF-23):

| Class | Cost | Share |
|---|---:|---:|
| Work: code, tests, searches | $26.0 | 48 % |
| Run documents: evidence, sheets, report | $10.0 | 19 % |
| Calls that touch the ledger | $8.4 | 16 % (ceiling: in run A, 21 of 58 such calls only recorded) |
| Playbook documents | $4.0 | 7 % |
| Talk, tracker, dispatch | $5.3 | 10 % |

What it found (confirmed unless marked):
- About 20 of the 70 evidence lines of run A were stamps, each with its own file: `E-*-time` (the `elapsed_min` that `state.yaml` already holds), `E-*-outward` (a count of `side_effect` lines the ledger already holds), `E-*-labels` and `E-*-render` (a deterministic check that can be rerun at any time), and a second estimate line.
- The final message restates what the sheet or `report.md` already says: defaults, not done, time.
- In run A, 35 % of the run came after the ship sheet, on four follow-up asks of the owner; one was "are we sure the fix has no side effects?" (n = 1, probable).
- `run-contract.md` grew 20 % on 2026-11-09 (29.9k to 35.8k characters) in three rule commits, while tokens per bug stayed above the plan 003 baseline of 19.2M (47M, 24M and 23M; the bugs differ, probable).
- The proposals of the first audit were already rules (EFF-22, EFF-24, EFF-25), and their counterfactuals on the transcripts gave 2 % to 9 %: an audit that ends in new rules without checking the table and replaying the effect adds weight, not savings.
- Subagent reviews were about $16 of the $83 spent on this repository that day, up to five rounds on Markdown-only changes (probable).

## Decision sheet

1. **Diagnosis**: run records carry stamps that restate the ledger and the state; the same story is written several times; rules are added without measuring them.
2. **Plan**:
   1. One gate snapshot: each human gate and each final message appends one `E-<gate id>-snap` line (elapsed, stop point, outward count) instead of `-time`, `-outward`, `-labels` and `-render` records; the label and render checks still gate printing but record nothing. Progress lines between gates record nothing. One estimate line per estimate.
   2. The final message is short: headline, the claims that matter, a pointer to the sheet or `report.md`, the time, the choices. Defaults and not-done stay in the sheet or report.
   3. The bug-resolution ship sheet trades its render-check line for a side-effects line: each caller from the go-ahead and how HEAD exercised it.
   4. [R-REV-01]: a change only to Markdown rule or playbook text gets one review round.
   5. Lessons EFF-27 to EFF-29 in `docs/standards/playbook-authoring/efficiency.md`, and a size ceiling on `run-contract.md` in `tools/playbooks/budget.test.mjs`: a new rule comes with a measured gain or takes another out.
3. **Goal**: the same proof and the same gates with fewer records and calls.
4. **Out of scope**: gates, the evidence the DoD cites (G1, E-S17, E-S20, review and answer lines), the reproduction loop (changed on 2026-11-09, not yet measured), feature-development and pr-feedback (they keep no run contract), anything outside this repository.
5. **Estimate**: 120 minutes.
6. **Done when**:
   1. No playbook text asks for a `-time`, `-outward`, `-labels` or `-render` record, held by `tools/playbooks/lean-records.test.mjs`.
   2. `run-contract.md` is smaller than before and under the ceiling that `budget.test.mjs` holds.
   3. The playbook tests and the run-state tests pass.
   4. The next two or three bug-resolution runs, measured with `measure.mjs` against the table above, show the records and run-document share down by a third; if the gain is under 10 % of a run, this plan is reverted (an open item after this slice).

## Measuring

`measure.mjs` in this folder gives each call of a session (main thread and subagents) one class and prints the cost per class: `node changes/036-lean-run-records/measure.mjs <transcript folder> <session id prefix>[@<ISO start>] ...`; the session ids of the baseline are the `session` field of those runs' ledgers (run D's from its `S1` line on). It reads transcripts only.

## Log

- 2026-11-09: plan written; slice started.
- 2026-11-09: slice done. review: 2/5 (round 1: 1 High, 4 Medium, 5 Low, all fixed; round 2: those closed, 1 new Medium (the snapshot's artifact is `state.yaml`, so the Finish snapshot exists before the report) and 1 new Low (a reprint cites `-snap-2`), both fixed). Contract 35,761 → 35,744 bytes, ceiling 35,744. Skills reinstalled. Left: Done-when 4, measuring the next two or three bug-resolution runs.
