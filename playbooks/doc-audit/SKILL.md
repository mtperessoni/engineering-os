---
name: doc-audit
description: >-
  Use when the owner asks to audit, check or clean up documentation, rules or skill bundles: "audit the docs", "faz uma auditoria da documentação"; yields a findings sheet and fixes the answered items. Do not use when it is a PR or how runs went; use pr-review or run-audit.
compatibility: "Needs a shell, git and Node; works offline; no tracker and no PR host."
metadata:
  eos-kind: "playbook"
  eos-version: "0.7.0"
  eos-main-tier: "deep"
  eos-maturity: "draft"
  eos-origin: "Plans 002 (hand audits of Core), 078 (outcome contract), 085 (target shape)."
  eos-owner: "owner"
  eos-requires: ""
  eos-bindings: ""
  eos-review-by: "2027-05-06"
---

# doc-audit

**Goal.** The owner holds one findings sheet over the chosen documents: what is broken, stale, duplicated or unclear, each item with its `file:line` evidence and the smallest fix; then only the items the owner answered are fixed and rechecked. The owner decides every change to a rule or a document, and the mechanical checker runs first so that reading is spent only where a script cannot decide (plan 002: 20 of 22 checks had no tool).

## Done when

1. Every document in scope went through the checker, every error and warn finding triaged (G1.1), and every document chosen for reading was read or is named under Not checked (G2.1).
2. Every judgment failure is on a sheet item or a No-fix row, and every error-severity judgment finding was confirmed by a reader that is not its author, or stays `probable`. The sheet passed the render and label checks of its waiting G3.1 append (contract §7).
3. No file changed outside the items answered A, B or D: `node "$EOS_CORE/tools/run-state/checks.mjs" files` exits 0 before each commit and at Finish (DOD-3).
4. Every fixed item's findings are gone from the recheck and no touched file has a new error finding (G5.1). A fix that touches a script or its tests also meets P-REGRESSION ([R-PROOF-01]): a test that fails without the change, the tests of the touched files green, the touched modules' tests failing nothing the baseline does not (working-defaults §8), and one independent review of that diff with no Critical or High open ([R-REV-01]).
5. No registered term's value, project id from the term check or machine path is in the sheet, the report or the closing message (DOD-5).

## Hard limits

- A file changes only for an item the owner answered A, B or D, because the owner decides each fix. Held by `checks.mjs files` (Done when 3).
- A part only the owner can name (a failure path, an owner, a channel, a policy) is never written in by a fix: it becomes a No-fix row, because an invented part reads as decided. Prose only.
- A registered term's value is never printed, copied or quoted, because the term list holds confidential names. Held by `tools/doc-audit/check.mjs` over tracked files, which withholds values; prose only for the working-tree term check (its command prints file names only), the sheet, report and messages.
- Fixes are committed only on the sheet's commit choice or the owner's request, because an uncommitted fix is what the owner reviews by default. Prose only; `checks.mjs files` holds the commit's scope, not the choice.
- A rule or standard changes only as the accepted today vs proposed ([R-DEL-06]).

## Gotchas

- A false positive left unrecorded comes back next run: it becomes a sheet item proposing an allowlist row (`tools/doc-audit/allow.tsv`), never a silent skip. (plan 002)
- The checker's term check covers tracked files only: changed and untracked files need the working-tree term check, and the sheet says what the term check covered. (plan 002)
- Auditing Core itself, the project resolver exits 1 because Core is no project: expected, not a stop; the run id is `core`. (plan 002)
- The process element most often missing is the failure path, element 7 of `references/judgment-checklist.md` §3: what happens when a step fails or the owner says no. (plan 002)
- A standing "take the recommended option" would commit fixes if the sheet recommended committing, so the sheet's commit choice recommends leaving them uncommitted unless the request asked for a commit (`assets/findings-sheet.md`). (plan 002)
- A finding from a reading subagent, or one its author graded, reads as settled: it stays `probable` until you check its quoted line, and an error-severity one goes to a reader in a fresh context first. (plan 058)
- In a shared tree another session's change looks like a fix out of scope: record the paths already changed before the first fix, so `checks.mjs files --dirty-before` leaves them out, and name them in the report. (plan 078)

## Stops

- **Go-ahead: the request**, for a read-only audit ([R-SCOPE-01]): S0 to P3 edit nothing.
- **Ship: the findings sheet (G3.1).** Each answer is the yes for that item's fix, and the commit choice is the ship item. Answered items beyond one slice are cut into slices on the sheet, with a stop at each slice end.
- Ask at once when the term list is stale or missing (a sheet item; no fix is committed until the term check passes). Under `--hyper`, `shared/hyper.md` §5.

**Exits.** A scope outside the active project is not audited and goes on the scope line ([R-PROJ-01]). A checker that cannot run is `X-DEP`: G1.1 records `not run`, P2 reads every document in scope, and the sheet says so. Over about 40 documents to read: the process documents and those with error findings first, the rest under Not checked with a follow-up estimate. `X-BUDGET` as `shared/exceptions.md` and `docs/standards/working-defaults.md` §1 say; when it stops the run, or the context nears its limit, P4 stops even mid-item and the report lists what was fixed and what is left.

## S0 Scope and project

The project, the run state (subject a slug of the scope), `intake.md` with the scope as asked or defaulted, and the scope line with its estimate as the first progress line.

## P1 Mechanical pass (G1.1)

`evidence/p1.jsonl` from the checker over the scope, the working-tree term check, and every error and warn finding triaged `true`, `false positive` or `intended`.

## P2 Judgment pass (G2.1)

`evidence/judgment.jsonl`: each chosen document read in full against the judgment checklist, its error-severity failures confirmed by a second reader.

## P3 Findings sheet (G3.1)

`sheets/findings.md`, one item per fix, every judgment failure on an item or a No-fix row; printed, then the run waits.

## P4 Fixes, answered items only

Each item answered A, B or D as the smallest change, inside `approved-files.txt`; a new problem found while fixing goes to a follow-up sheet.

## P5 Recheck (G5.1)

`evidence/p5.jsonl` from the same scope, compared with `p1.jsonl`, and each fixed judgment item rechecked on its changed lines.

## Finish

`shared/dod.md` with this playbook's DOD-1 to DOD-5, `report.md` and the closing message; the run closes with `ledger.mjs close` (`shared/dod.md` §1).

## Know-how

- `node "$EOS_CORE/tools/run-state/ledger.mjs" --help` prints the ledger formats: run it before the first ledger line. Read `shared/run-contract.md §intro`, `shared/run-contract.md §1`, `shared/run-contract.md §2`, `shared/run-contract.md §4`, `shared/run-contract.md §6` and `shared/run-contract.md §8` when the run starts, `shared/estimating.md` when you write the estimate, and `shared/run-contract.md §9` (which shared file to read on which trigger) before you record the first gate (G1.1).
- Read `references/method.md §1` when you set the scope, `references/method.md §2` when the checker runs or you lay out the run folder, `references/method.md §3` when you choose the documents to read, `references/method.md §4` when you group findings into items, `references/method.md §5` when the owner answers an item A, B or D, and `references/method.md §6` when the run closes.
- Read `references/judgment-checklist.md` before you judge the first document, and again when you score a document or set an item's priority; `shared/subagents.md` before the reading or the confirmation goes to a subagent.
- Read `references/fix-patterns.md` before you propose the first fix, `references/example-findings-sheet.md` before the first sheet of a session, and `shared/run-contract.md §Before the first sheet`, `shared/sheets.md` and `assets/findings-sheet.md` when you write the sheet, and `shared/run-clock.md` before its waiting gate (G3.1) or an earlier stop.
- Read `shared/run-setup.md §1a`, `shared/run-setup.md §1b` and `shared/run-setup.md §2d` when the run starts, for several subjects, named roots and missing-binding defaults.
- Read `shared/dod.md` and `shared/final-message.md` when the run closes; `shared/exceptions.md` when the checker cannot run, the budget is spent or a failure repeats; `shared/hyper.md` when the request asks for `--hyper`.

## Example

A release procedure says at its line 20 "notify the channel" and names none. No other document of the scope names it, so the finding is a No-fix row: `no fix: only the owner knows which channel`. Had the operations guide named the channel at its line 12, the item would propose that name and cite that `file:line`, because a fix states only what the documents already hold.
