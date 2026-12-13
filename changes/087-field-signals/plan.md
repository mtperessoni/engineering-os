# Plan 087: field signals from the 2026 practice digests, read from the records before any tool is added

Status: S0, S1 and S2 are built (2026-12-12) and reviewed (Log; S1's own review is in plan 089's Outcome). S0 and S2 are this plan's; S1, the test-integrity question for the judges, was held for the next rubric version and built by plan 089 S1 as row J10 of rubric version 3. Size: M, estimate 100 minutes. Owner's yes in the session of 2026-12-12 (translated: "implement it end to end and commit all the changes to the remote"), after a review of this plan by an independent reviewer (Opus 5.5).

**Request** (Portuguese, translated): from the 2026 practice research (harness, memory, context, self-improvement), say what Engineering OS does well and what to improve, review the plan, and implement it end to end.

## Diagnosis

- The measurement infrastructure exists: `collect.mjs` derives cost, owner turns, phase minutes and the per-playbook medians from the ledgers and transcripts; the run audit ran on 2026-12-11 over 54 runs. The first proposal of the draft plan (run the audit) was already done, and its "49% first-pass" was a misreading that plan 083 corrected (69%, 75%, 64% by playbook).
- The research proposals the digests left open (test integrity, oracle strength, a cost-outlier flag, owner latency) were checked against the records before any code was written (memory "prefer lean tooling").
- Out of the draft's nine items: the kit-memory baseline (dropped by the owner in plan 079), the curated self-improvement step (it exists: the `candidate:` line of G-LEARN and the audit's findings sheet) and the audit run are not new work.

## Slices

1. **S0, read-only back-scan** (done). One scan of the 57 runs of project `a` from 2026-11-19 to 2026-12-12 and their transcripts: cost against the playbook median, minutes per gate, test-integrity edits and headed-browser launches. Numbers, command and limits: [measure/s0.md](measure/s0.md). Nothing tracked was changed by it.
2. **S1, test integrity as a judge question** (done, by plan 089 S1). A clause was first added to the J4 row and reverted in the same session (review 2): J4 would then ask two questions in one verdict, and the rubric version, which separates the calibration labels, was not bumped. It came back as its own row, J10 "Tests kept honest" ([R-TEST-03]), in `playbooks/run-audit/references/judge-rubric.md` at rubric version 3, with the header, the verdict line and `RUBRIC` in `tools/eval/calibrate.mjs` changed together and a test in `tools/eval/calibrate.test.mjs` that pins them (red before, confirmed: the message of c0116d9 says so and the test is at `calibrate.test.mjs:217`). No code detector: the back-scan found 0 `.skip`/`.only`, 0 raised timeouts, and only unlabelled candidates for removed assertions and snapshot updates.
3. **S2, owner minutes per gate** (done). `gateWaitSpans` in `tools/run-state/ledger.mjs`, next to `ownerReplied`, gives each wait: from a `waiting` gate to the owner's real reply (a standing answer of hyper mode and a revoke end none) or to the next gate line. The cockpit's `waitMinutes` and `gateWaits` in `tools/eval/collect.mjs` both read it, so "waited for you" and `kpi.gate_waits` agree. For that, the cockpit's snapshot now keeps `standing` and `late` on a run's events: it dropped them, so "waited for you" ended a wait at hyper mode's standing answer (plan 042) and counted a late line (review 3); a test through `buildSnapshot` pins it, and it was red before (100 minutes with the field, 1 without). `collect.mjs` adds `gate_waits` to each run's `kpi`, `median_gate_wait_min` and `gate_wait_samples` to each playbook, and the summary line. The metric is reported, never alarmed ([field-metrics §2](../../docs/standards/evaluation/field-metrics-and-reviews.md#2-field-metrics-and-their-bounds)).

## Out of scope

Hooks or checks that block a run, schedules, a scan of the client repositories (R-PROJ-01), a mutation-testing tool, a cost-outlier flag (1 run of 57 above 3x, no contract failure), any change to a gate because of a wait time, the main-thread model default (plan 085 D3a, the owner's), and a code detector for loosened tests (J10 is the question; the detector waits for the judges' verdicts).

## Done when

1. The S0 numbers exist with their labels, limits and a command that runs (`measure/s0.md`). Met: the command was rerun on 2026-12-12 and gave the numbers in that file.
2. `collect.mjs` prints the owner's gate wait per playbook from the ledger alone, through the helper the cockpit also uses, with tests. Met: the full tools suite passes, 2,992 of 2,993 with one skipped. (An earlier full run had one failure, a timing assertion in `tools/cockpit/message.test.mjs` that passes alone and that this plan does not touch; it did not recur in the last run.)
3. The measure that would show S2 helped is named: the median gate wait of the next 10 closed runs against 5.5 minutes over 138 waits (`measure/s0.md`). Met.
4. An independent review of the combined diff leaves no Critical or High open. Met: three reviews of the work (and one of the draft), none leaves a Critical or High (Log).

## Next audit

S1 is built, so what is left is its measure, which only an audit can give: the first run audit at rubric version 3 reports the J10 verdicts. Measure them by the owner-labelled precision of its `fail` verdicts (80% over about 20 labels, `eval-driven-development.md` §7); the code detector is built only if the judges find test loosening in two audits.

## Revisit when

- A cohort of at least 10 runs has closed since 2026-12-12: read `gate_waits` again against the 5.5 minutes.
- The first audit at rubric version 3 has judged at least 10 runs: read the J10 `fail` count and label a sample.

## Log

- 2026-12-12: draft of nine items from the practice research; independent review (Opus 5.5, read-only): items 1, 6 and 7 were already done or dropped, claims from the 2026-12-11 digest were stale, and items 3 to 5 and 8 changed shape. The plan above is the revised one.
- 2026-12-12: S0 and S2 built; the tools suite 2,989 of 2,991 (the timing test above and one skipped).
- 2026-12-12: review 1 of the combined diff (Opus 5.5): no Critical or High; one Medium bug (a standing answer of hyper mode ended a wait at 0 minutes), fixed with a test and the numbers rerun. Committed and pushed as 536a82f.
- 2026-12-12: review 2 (Opus 5.5, high) of plans 087 and 090 against Core's own standards: 13 findings, 7 Medium and 6 Low, none High. Fixed: the owner-wait logic duplicated in the cockpit (now one helper), the J4 clause (reverted, see S1), the `s0.md` command that did not run, plan shape (Size, four Done-when items, this Log), the label on the cause in R-OPS-03's origin, `== null`. Plan 090 holds the headless findings. Not changed: the project letter `a`, which plan 084 and the digests also use.
- 2026-12-12: review 3 (Opus 5.5, high) of the rework: no Critical or High; 7 findings (1 Medium, 6 Low), all fixed. The Medium: the cockpit's snapshot dropped `standing` and `late` from run events, so the shared helper did not make the cockpit agree with `collect.mjs` (fixed in `tools/cockpit/model.mjs`, with a test through `buildSnapshot`). The Low ones: the clamp of a negative wait restored in `gateWaits`; two docstrings and a test title said "any gate line" or "the same gate"; the test pinned exact sentences (now structure only); `== null` restored; the plan marked a review "Met" before it returned and credited the J4 revert to the wrong review; test counts re-run (the full tools suite: 2,992 of 2,993, one skipped).
- 2026-12-12: S1 closed (confirmed: commit c0116d9 and `judge-rubric.md` at version 3): plan 089 S1 built J10 and the version bump this plan's "Next audit" asked for; the plan's text now says so. A review of an edit that only aligned this text found 4 Low points, all fixed (log order, the review's home, two labels, one wording). Nothing else of this plan was held.
