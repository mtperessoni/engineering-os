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

**Goal.** One verdict on one ticket's implementation at fixed commits, with its evidence: is every criterion met, does the UI match its design, and what did the change break. The owner's bar is "are we 100 % green on all ACs?" without re-testing by hand, so whatever the run did not execute is named, never counted as met. The run tests and reports; it fixes only the findings the owner picks, as a delivery of its own. Each user-visible criterion is graded with an e2e test that fails at the base and passes at the tested commit; how you write and run it is yours.

Read `shared/delivery-contract.md` when the run starts. Its boundaries (§1), loop brake (§3), freedoms (§4) and sheets (§5) hold here; the proof is this file's §5, since this run grades a change instead of building one.

## Done when

1. **Planned:** the owner approved the test plan: one row per criterion of every requirement source (the ticket and its comments, an approved plan, a linked document), each with an observable reading, fixed before any proof runs.
2. **Proven:** each row red at the base on its assertion and green at the tested SHA, or named as unmet, not run or probable with why.
3. **Verdict:** the table in §5, on the final sheet, with the evidence per row.
4. **Closed:** nothing outward without its answer; stacks and processes you started are stopped by PID.

## Specific boundaries

Beside `shared/delivery-contract.md` §1:

- No commit and no tracked change: the run's specs stay untracked. A fix the owner picks is a new delivery with its own go-ahead.
- Never fix the implementation or edit a test to change the verdict, because the verdict would grade the run's own edit.
- No load, performance or security testing unless a criterion names it.

## Gotchas

- A vague criterion tested against an invented reading is a false pass: take the narrowest reading the sources support, labelled probable, until the owner confirms it.
- A spec green at the tested SHA proves nothing until it was red at the base on the row's assertion; a red on a selector or a timeout is a broken spec.
- Rows planned after the results are seen grade what happened, not what was asked: fix the rows on the plan sheet.
- Two stacks (subject and base) on one port collide: never start a second stack on a port that is held.
- A criterion with no effect in the UI (an API, a job, data) is proven through that interface, not by a browser.

## Default flow

1. **Start:** the ticket, the subject commits, open the run (`node "$EOS_CORE/tools/run-state/ledger.mjs" new ticket-tester <key>`).
2. **Plan:** the rows with their readings, the design source, the surface; the plan sheet. Stop and wait, unless `--hyper`.
3. **Build and checks:** the build, lint, type check and the related tests at the subject SHA, each failure compared with the base. A green CI check for the same command at the same SHA stands for it; nothing is rerun for a result CI already established.
4. **Prove:** the stack, each row red at the base and green at the tested SHA; a short hunt around the touched flows for what the change breaks, each Critical or High rerun at the base before it is attributed to the change.
5. **Layout:** when a design source is bound, the touched screens compared with it by values, each difference a row the owner answers.
6. **Verdict:** the final sheet: the verdict, each row's evidence, the findings with whether the change causes them, and each outward item (the ticket comment) on its own answer.
7. **Fix (only when the owner picks findings):** a new delivery under `shared/delivery-contract.md`: go-ahead, a regression test red then green per finding, review, and at the fix HEAD only the rows whose flow the fix diff reaches re-proved; the other rows keep their result.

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

## Example

A row "the export button is disabled for viewers": the spec at the tested SHA asserts `toBeDisabled()` on the button as a viewer and is green, and at the base the same assertion is red because the button is enabled. The row is proven. Had the base run failed with `locator('[data-test=export]') not found`, the spec would be broken at the base, the row probable, and the verdict could not be PASS.
