# Plan 087: field signals from the 2026 practice digests, read from the records before any tool is added

Status: built on 2026-12-12 (S0, S1 and S2); items 2 (a code detector), 3 (mutation sample), 4 (a config scan) and 5 (cost flag) are not built, with the reason in [measure/s0.md](measure/s0.md). Owner's yes in the session of 2026-12-12 (translated: "implement it end to end and commit all the changes to the remote"), after a review of this plan by an independent reviewer (Opus 5.5).

**Request** (Portuguese, translated): from the 2026 practice research (harness, memory, context, self-improvement), say what Engineering OS does well and what to improve, review the plan, and implement it end to end.

## Diagnosis

- The measurement infrastructure exists: `collect.mjs` derives cost, owner turns, phase minutes and the per-playbook medians from the ledgers and transcripts; the run audit ran on 2026-12-11 over 54 runs. The first proposal of the draft plan (run the audit) was already done, and its "49% first-pass" was a misreading that plan 083 corrected (69%, 75%, 64% by playbook).
- The research proposals the digests left open (test integrity, oracle strength, a cost-outlier flag, owner latency) were checked against the records before any code was written (memory "prefer lean tooling").
- Out of the draft's nine items: the kit-memory baseline (dropped by the owner in plan 079), the curated self-improvement step (it exists: the `candidate:` line of G-LEARN and the audit's findings sheet) and the audit run are not new work.

## Slices

1. **S0, read-only back-scan** (done). One scan of the 57 runs of project `a` from 2026-11-19 to 2026-12-12 and their transcripts: cost against the playbook median, minutes per gate, test-integrity edits and headed-browser launches. Numbers and limits: [measure/s0.md](measure/s0.md). Nothing tracked was changed by it.
2. **S1, test integrity as a judge question** (done). The J4 row of `playbooks/run-audit/references/judge-rubric.md` adds "no test was loosened to pass" ([R-TEST-03]). The judges read the edits already; a code detector would run on a regex whose precision is unmeasured, and a hit needs a reader to tell a loosened test from a refactor.
3. **S2, owner minutes per gate** (done). `gateWaits` in `tools/eval/collect.mjs` and `gate_waits` on each run's `kpi`; the per-playbook `median_gate_wait_min` and `gate_wait_samples` and the summary line print it. A wait ends at the owner's real reply (a standing answer of hyper mode and a revoke end none) or at the gate's next line; the review of this slice found the first version ended at a standing answer, and the numbers below are from the fixed code. The metric is reported, never alarmed ([field-metrics §2](../../docs/standards/evaluation/field-metrics-and-reviews.md#2-field-metrics-and-their-bounds)).

## Out of scope

Hooks or checks that block a run, schedules, a scan of the client repositories (R-PROJ-01), a mutation-testing tool, any change to a gate because of a wait time, the main-thread model default (plan 085 D3a, the owner's), and the run-audit files that plan 086's unmerged branch also edits (only the J4 row is touched here, a line that branch does not change).

## Done when

1. The S0 numbers exist with their limits, each labelled confirmed or probable (`measure/s0.md`). Met.
2. `collect.mjs` prints the owner's gate wait per playbook from the ledger alone, with a test (`tools/eval/collect.test.mjs`). Met: 153 of 153 tests in `tools/eval/`.
3. The judge rubric asks the test-integrity question in J4. Met.
4. The measure that would show each kept item helped is named: the J4 `fail` rate per audit and the owner-labelled precision of the audit's findings for S1; the median gate wait of the next 10 runs against 5.8 minutes (140 waits) for S2. Met, in `measure/s0.md`.
5. An independent review of the combined diff leaves no Critical or High open. See the hand-back.

## Known gap

The J4 row now asks a question it did not ask when rubric version 2 was written, and the version is not bumped: that would touch `RUBRIC` in `tools/eval/calibrate.mjs`, the verdict line the unmerged plan-086 branch also edits, and every calibration label of version 2. Until the next audit is planned, a J4 verdict written before 2026-12-12, and one an audit carries over at the same version (`method.md`, "Which runs"), did not ask whether a test was loosened. At that audit, bump the version (the header, the verdict line and `RUBRIC` together) so labels and carried verdicts are not mixed.

## Revisit when

- A cohort of at least 10 runs has closed since 2026-12-12: read `gate_waits` again, and count the J4 test-integrity `fail` verdicts of the next audit.
- The J4 verdicts show test loosening in two audits: build the code detector then, labelled against the judges' verdicts.
