---
name: ticket-tester
description: >-
  Use when the owner asks to test or QA an implemented ticket ("testa a ABC-123", "faz o QA da ABC-123", "QA this ticket"): runs every check, proves each criterion (e2e or API), hunts for the defects the criteria miss, gives a verdict, fixes the findings the owner picks until green. Do not use when building (feature-development), on a reported bug (bug-resolution), reviewing (pr-review).
compatibility: "Needs a shell, git, Node and a browser runner; a tracker, a PR host and a design connector are used when the project binds them."
metadata:
  eos-kind: "playbook"
  eos-version: "0.10.0"
  eos-main-tier: "balanced"
  eos-maturity: "draft"
  eos-origin: "Built from the ticket-tester PRD of 2026-11-07 (plan 019) on the owner's bar 'are we 100 % green on all ACs?'; the demand shows inside feature sessions (e2e in 12 and AC verification in 5 of 23). Plan 034, 2026-11-08: this file became an index with one file per phase, and the plan, the proof and the fix moved into subagents, after an audit found the proofs were a quarter of a run's tokens and the rest was reading and writing around them at 200k to 290k per call."
  eos-owner: "owner"
  eos-requires: ""
  eos-bindings: "tracker, pr_host, pr_api, pr, pr_base, workspace, tests, test_cmd, lint_cmd, typecheck_cmd, full_suite, e2e, design, ac_verify"
  eos-review-by: "2027-05-07"
---

# ticket-tester

Test one ticket's implementation, at fixed commits, against that ticket: build it, run every existing check, prove each acceptance criterion by executing it, hunt for what the criteria miss as the QA layer says (`shared/qa.md`), trace the project's tests to the criteria, compare the screens with the design, and hand the owner one verdict with a report. A failure becomes a finding with its reproduction; nothing is fixed unless the owner picks findings at the final sheet, which opens P6 Fix to green. The run asks the owner only when an input cannot be defaulted (G-ASK), at the final sheet (G-REPORT) and at the fix sheet (G-FIX).

Each phase's file is read at the step its section names; each subagent reads its own files. The main thread dispatches, gates, writes the sheets and records; it never reads a raw output a subagent already summarized.

| Phase | What it produces | Gate | Read on entry |
|---|---|---|---|
| S0 Start | project, request, run state, bindings | none | read at entry: `references/phases/s0-start.md` (start), the contract parts it uses: `shared/run-contract.md §intro`, `shared/run-contract.md §1`, `shared/run-contract.md §2`, `shared/run-contract.md §4`, `shared/run-contract.md §6`, `shared/run-contract.md §Before the first sheet`, `shared/run-contract.md §8`, `shared/run-contract.md §9` |
| P1 Test plan | intake, commits, surface, rows, readiness (plan subagent); the scope line | G-PLAN evidence; G-ASK human, only on a question | read at entry: `references/phases/p1-plan.md`, `assets/plan-brief.md`, `shared/estimating.md`; the plan subagent reads `references/test-plan.md` when its step names a section |
| P2 to P4 Prove | checks, the matrix, findings, layout (proof subagent) | G-BUILD evidence; G-AC evidence | read at entry: `references/phases/p2-p4-prove.md`, `assets/prove-brief.md`; `references/layout.md` only when step 20 compares with a design |
| P5 Verdict and final sheet | the verdict, the final sheet, the report's facts | G-REPORT human | read at entry: `references/phases/p5-verdict.md`, `references/checks-and-proofs.md §5`, `shared/sheets.md`, `shared/final-message.md`, `shared/outward.md`, `assets/final-sheet.md`; `references/example-final-sheet.md` when step 23 fills the sheet |
| P6 Fix to green | the fix sheet, the fix, the re-test (subagents) | G-FIX human; G-GREEN evidence | read at entry: `references/phases/p6-fix.md`, `references/fix-to-green.md`, `assets/fix-sheet.md`, `assets/fix-brief.md`, `assets/fix-b-brief.md`, `shared/review-brief.md` |
| Finish | cleanup, report, closed state | G-DOD | read at entry: `references/phases/finish.md`, `shared/dod.md`, `assets/report.md` |

Rules are cited by ID and never restated. "Contract §n" is a section of `shared/run-contract.md`; the other `shared/` files and this playbook's `references/` are read only when a step says so.

**Run folder** (`<run>`, contract §1 and §4): the core files and the paths each step names. Evidence IDs are `E-<phase>.<step>`, `E-AC-<n>` for a row and `F<n>` for a finding. Steps append the ones the sheets cite: `E-S0.3` bindings, `E-S0.4` intake, `E-P1.10` traceability, `E-P3.16` the stack and the commit it serves, `E-P3.17` the specs written, `E-P4.20` layout, `E-P5.21` the re-read, `E-P5.22` the verdict, `E-P5.22-counts` findings by severity, `E-<gate>-snap` each sheet's time and outward count (contract §6), `E-G-FIX` the fix sheet's answer, `E-G-GREEN` the re-test at the fix HEAD. Record as contract §4b says: a step's ledger lines go in one `ledger.mjs append <run> --batch @<file>`, chained in the same shell call with the `state.yaml` rewrite (the append prints `validate` and `budget`; a separate `validate` runs only after a hand rewrite); a subagent's lines all go in one batch when it returns; a sheet's render and label checks run once, as `--check` on the finished sheet in its gate's append.

**Never** (the run is read-only by request until G-FIX passes; P6 then changes only the files the fix sheet approves, on its fix branch):
- before G-FIX, commit or change a tracked file (the Kit retro's commit to a Vault kit at Finish is the exception, `e2e-kit/references/retro.md`); the specs the run writes stay untracked in a detached tree, or in a bound kit's `specs/tickets/<KEY>/` until the Kit retro commits them, and are copied to `<run>/work/specs/` ([R-SCOPE-01], [R-GIT-01]); push, at any point, except final-sheet item 4 answered A;
- fix the implementation outside P6, change a test to pass, or skip one in the suite ([R-SCOPE-03], [R-TEST-03]);
- write to a deployed environment without that action's own answer, or call production (step 18);
- comment, transition the ticket, approve, request changes, merge or deploy, except the final sheet's answered items ([R-OUT-01]);
- kill a process by image name ([R-OPS-01]).

**Hyper mode** (`shared/hyper.md`, read at S0 when the request asks for it): its gates pass as that file's §5 says.

**Done means:** G-DOD passes over DOD-1 to DOD-7 at Finish (step 31), whatever the verdict.

**Owner supplies:** the ticket, optionally a PR, a branch or a design link; every prerequisite the readiness check (step 12) finds missing, asked once before anything runs; the answers to G-ASK, the final sheet and, when it picks findings to fix, the fix sheet.

**Asking.** Every question to the owner (G-ASK, step 16, `X-SAFETY`, G-FIX) goes through `AskUserQuestion` with closed options, each sheet still written for the record; a session without that tool shows the sheet's text form. An answer that picks no option is not a new instruction here: re-probe what the question is about, and still missing, ask the same question again, quoting the answer, at most once; a second such answer is `X-REPEAT` at that gate.

**Context** ([R-CTX-01]): the suggestion goes on a phase-end progress report, and a fresh session resumes the run from `state.yaml`.

## S0 Start

Read `references/phases/s0-start.md` when any of steps 0 to 3 is next; it says which contract section to read at which step. Read `references/phases/p1-plan.md` when any of steps 4 to 13 is next.

0. Contract
1. Project
2. The request
3. Run state and bindings
4. Intake
5. Subject commits
6. Surface
7. Scope line

## P1 Test plan (G-PLAN, G-ASK)

The same file as steps 4 to 7.

8. Rows
9. QA inputs
10. Traceability
11. Design reference
12. Environment and identities
13. Gate

## P2 Build and existing checks (G-BUILD)

Read `references/phases/p2-p4-prove.md` when any of steps 14 to 20 is next.

14. Run the checks
15. Classify every failure

## P3 Prove the criteria (G-AC)

The same file as P2.

16. Stack
17. UI rows
18. API rows
19. Results and findings

## P4 Layout

The same file as P2.

20. Compare with the design

## P5 Verdict and final sheet (G-REPORT)

Read `references/phases/p5-verdict.md` when any of steps 21 to 24 is next.

21. Re-read
22. Verdict
23. Final sheet
24. Answers

## P6 Fix to green (G-FIX, G-GREEN)

Read `references/phases/p6-fix.md` when any of steps 25 to 30 is next.

25. Fix sheet
26. Fix tree and baseline
27. Regression test, then the fix
28. Related checks
29. Review
30. Re-test to green

## Finish

Read `references/phases/finish.md` when the run closes.

31. Cleanup, report, closed state

## Progress line

Contract §6, at the points and once per message as §6 says ([R-PROG-01]).

## Exits

`shared/exceptions.md`, read when one fires; here: steps 16 (environment down), 18 (a shared-environment write); `X-BUDGET` at `stop_at_min` ([R-DEL-02]); a fix the owner asks for is final-sheet item 2, made by P6; `X-REPEAT` at its loop limits (`references/fix-to-green.md` §4, §5) and at a second answer that picks no option (Asking).
