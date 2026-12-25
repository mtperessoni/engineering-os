---
name: ticket-tester
description: >-
  Use when the owner asks to test or QA an implemented ticket: "testa a ABC-123", "QA this ticket"; yields a verdict (FAIL, BLOCKED, PASS WITH NOTES, PASS) with evidence per criterion. Do not use when it is building, a bug or a PR review; use feature-development, bug-resolution or pr-review.
compatibility: "Needs a shell, git, Node and a browser runner; a tracker, a PR host and a design connector are used when the project binds them."
metadata:
  eos-kind: "playbook"
  eos-version: "1.0.0"
  eos-main-tier: "balanced"
  eos-maturity: "draft"
  eos-origin: "Plans 019, 034, 076 (verdict table), 099 (lean contract: boundaries, final proof, agent-led)."
  eos-owner: "owner"
  eos-requires: ""
  eos-bindings: "tracker, pr_host, pr_api, pr, pr_base, workspace, test_cmd, lint_cmd, typecheck_cmd, build_cmd, e2e, e2e_kit, design"
  eos-review-by: "2027-06-17"
---

# ticket-tester

**Goal.** One verdict on one ticket's implementation at fixed commits, with its evidence: is every criterion met, does the UI match its design, and what did the change break. The owner's bar is "are we 100 % green on all ACs?" without re-testing by hand, so whatever the run did not execute is named, never counted as met. The run tests and reports. How you test is yours.

Read `shared/delivery-contract.md` when the run starts. Its boundaries (§1), loop brake (§3), freedoms (§4) and sheets (§5) hold here; the proof is this file's §5, since this run grades a change instead of building one.

## Done when

1. **Planned:** the owner approved the rows before any proof ran, so they grade what was asked and not what happened: one per criterion of every source (the ticket and each comment, an approved plan, a linked document), each with an observable reading. A vague criterion takes the narrowest reading the sources support and stays probable until the owner confirms it.
2. **Proven:** each row red at the base on its own assertion (a red on a selector or a timeout is a broken test) and green at the tested SHA, through the interface where its effect shows; or named as unmet, not run or probable, with why.
3. **Verdict:** the final sheet: the verdict of §5, each row with its evidence, and the findings, each with whether the change causes it.
4. **Closed:** nothing outward without its answer; stacks and processes you started are stopped by PID.

## Specific boundaries

Beside `shared/delivery-contract.md` §1:

- No commit and no tracked change, and never a fix or an edited test to change the verdict, because the verdict would grade the run's own edit. A finding the owner picks is fixed in a new delivery with its own go-ahead.
- No load, performance or security testing unless a criterion names it.

## Default flow

1. **Start:** the ticket, the subject commits, the run (`node "$EOS_CORE/tools/run-state/ledger.mjs" new ticket-tester <key>`).
2. **Plan:** the rows, and the design source or that there is none, on the plan sheet. Stop and wait, unless `--hyper`.
3. **Checks:** the project's build, lint, types and related tests at the subject SHA, each failure compared with the base; a green CI check at the same SHA stands for its command.
4. **Prove:** the rows, then a short hunt around the touched flows; a Critical or High is rerun at the base before it is attributed to the change. The subject's and the base's stacks never share a port, or one answers for the other.
5. **Layout:** when a design source is bound, the touched screens by value, each difference a row the owner answers.
6. **Verdict:** the final sheet, each outward item on its own answer.
7. **Fix (only when the owner picks findings):** a new delivery under `shared/delivery-contract.md`, with its go-ahead, a regression test red then green per finding, and its review; at its HEAD only the rows the fix reaches are proved again.

## §5 Verdict

The first row whose condition holds wins; say the reason for each step down from PASS.

| Verdict | When |
|---|---|
| `FAIL` | a criterion unmet; a red build; a failure the change introduced; a Critical or High caused by the change |
| `BLOCKED` | a criterion not run, for any reason (environment down, an input missing, no UI runner) |
| `PASS WITH NOTES` | every criterion confirmed or probable, with any of: a probable criterion, an area not tested, a Medium or Low finding, a design difference still open, a failure the base already has, a check not run, a user-facing change with no design source |
| `PASS` | every row confirmed, every check green, no finding, every design difference accepted |

## Know-how

- `shared/workspace.md §2a` before the first tree.
- **E2e:** when grading a criterion in a browser follows `shared/browser-testing.md` (goal, limits, and the project's e2e kit first when one is bound) and nothing else.
- `shared/design-parity.md` when a row compares with a design.
- `shared/outward.md` before the ticket comment.
- `shared/hyper.md` §3 when the request asks for `--hyper`.
