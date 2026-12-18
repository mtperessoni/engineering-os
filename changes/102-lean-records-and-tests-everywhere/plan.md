# Plan 102: lean records and tests in every playbook

**Status:** done (2026-12-17). Owner's yes in session ("Aprovar tudo"), after plans 099 and 101.

## Diagnosis

bug-resolution, feature-development and ticket-tester carry plan 099 (proof at the end, no method for tests, a loop brake) and plan 101 (records batched per stop, `ledger.mjs close`). The other playbooks still close a run through the old `shared/dod.md` path (closer subagent, G-DOD and G-LEARN gates, the Finish snapshot, several writes), and e2e-kit and product still carry test-method rules for runs.

## Goal

Every playbook that writes run records batches them per owner stop and closes with `ledger.mjs close`; every playbook that tests states the goal and the limits, never the method, with the delivery contract's loop brake.

## Plan

1. `shared/dod.md`, `shared/run-records.md`, `shared/closer-brief.md`: records batched per stop; the close is `ledger.mjs close`; the closer subagent is optional. Applied in pr-review, alert-resolution, doc-audit and run-audit.
2. pr-feedback, product and product-ticket: the delivery contract's proof and loop brake (2 review rounds, no suite after every round, the base only when a check fails); e2e points to `shared/browser-testing.md`.
3. e2e-kit: keeps the method of building a kit (its purpose); drops duties it puts on other runs and repeated verification.
4. Text and tool tests; an independent review.

## Out of scope

The cockpit and the evals.

## Estimate

3 to 4 hours.

## Done when

1. No playbook tells a run to close by hand or to write one ledger call per line.
2. Every playbook that tests points to `shared/browser-testing.md` and prescribes no method.
3. The touched folders' tests pass, one file at a time.
4. An independent review leaves no Critical or High open.

## Log

- 2026-12-17: three executors in parallel (shared Finish and records with pr-review, alert-resolution, doc-audit and run-audit; pr-feedback and product; e2e-kit). product-ticket needed no change: its `Proof: e2e | API | unit` is the ticket grammar ticket-tester reads.
- 2026-12-17: independent review, 0 Critical, 0 High, 6 Medium, 5 Low. Fixed: e2e-kit keeps no run folder and its run note; the spec-file rule of the kit retro is back; `dodRows` H-5 accepts `next: END`; gates-and-evidence no longer asks G-DOD and G-LEARN at Finish; dod.md step numbers; the closer closes only after a clean validate; two false-green guards in the kit's spec guide; sheets.md cites no Finish snapshot; the per-wave review cap is pinned; pr-feedback and product list an open High in their own closing tables. Left: `rules/index.md` names G-LEARN as advisory, and `tools/run-log/story.mjs` and `tools/eval/collect.mjs` key the finish phase on G-DOD (evals are out of scope).
- 2026-12-17: every test file of the repository, 253, passes one at a time; indexes clean.
