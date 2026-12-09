---
name: doc-audit
description: >-
  Use when the owner asks to audit, check or clean up documentation, rules or skill bundles: "audit the docs", "are the rules still true?", "faz uma auditoria da documentação". Do not use for a pull request (pr-review, pr-feedback), a defect (bug-resolution) or new behaviour (feature-development).
compatibility: "Needs a shell, git and Node; works offline; no tracker and no PR host."
metadata:
  eos-kind: "playbook"
  eos-version: "0.6.0"
  eos-main-tier: "deep"
  eos-maturity: "draft"
  eos-origin: "Docs and skill-bundle audits of Core, 2026-11-06 (plan 002): 78 documents read by hand, 12 cross-cutting findings (copied facts, stale conditionals, unreachable records, IDs Core cannot resolve), 20 of 22 mechanical checks without a tool, and pointers and read-when lines checked only by reading. v0.4: labelled facts on the sheet, process-only pass. v0.6 (plan 078): outcome contract."
  eos-owner: "owner"
  eos-requires: ""
  eos-bindings: ""
  eos-review-by: "2027-05-06"
---

# doc-audit

The owner holds one findings sheet over the chosen documents (default: the whole Core): what is broken, stale, duplicated or unclear, each item with its `file:line` evidence and the smallest fix; then only the items the owner answered are fixed and rechecked. The owner decides every change to a rule or a document, and the mechanical checker runs first so that reading is spent only where it pays (plan 002: 20 of 22 checks had no tool).

## Done when

1. Every document in scope went through the checker, with every error and warn finding triaged (G1.1), and every document chosen for reading was read or is named under Not checked (G2.1).
2. Every judgment failure is on a sheet item or a No-fix row (failures = findings on items + No-fix rows), and every error-severity judgment finding was confirmed by a reader that is not its author, or stays `probable`. The sheet passed the render and label checks of its waiting G3.1 append (contract §7).
3. No file changed outside the items answered A, B or D: `node "$EOS_CORE/tools/run-state/checks.mjs" files` exits 0 before each commit and at Finish (`references/phases/finish.md`, DOD-3).
4. Every fixed item's findings are gone from the recheck and no touched file has a new error finding (G5.1). A fix that touches a script or its tests also has the tests of the touched files green ([R-TEST-02]), a test that fails without a behaviour change ([R-TEST-01]), and one independent review of that diff with no Critical or High open ([R-REV-01]).
5. No registered term's value, project id from the term check or machine path text is in the sheet, the report or the closing message (DOD-5).

## Hard limits

- A file changes only for an item the owner answered A, B or D ([R-SCOPE-03]), because the owner decides each fix. Held by `checks.mjs files` (Done when 3).
- A part only the owner can name (a failure path, an owner, a channel, a policy) is never written in by a fix: it becomes a No-fix row, because an invented part reads as decided. Prose only.
- A registered term's value is never printed, copied or quoted, because the term list holds confidential names. Held by `tools/doc-audit/check.mjs`, which withholds values, and by the working-tree check of step 5, which prints file names only; prose only for the sheet, report and messages.
- Fixes are committed only on the sheet's commit choice or the owner's request, with the message in a file, because an uncommitted fix is what the owner reviews by default. Prose only; `checks.mjs files` before the commit holds its scope, not the choice.
- Nothing is pushed, posted or published ([R-OUT-01]); shared-tree git as [R-GIT-01] (`tools/hooks/guard.mjs`); a generated file is fixed at its source ([R-SSOT-01]); a rule or standard changes only as the accepted today vs proposed ([R-DEL-06]), a safety net only on its own yes ([R-SAFE-01]).

## Gotchas

- A false positive left unrecorded comes back next run: it becomes a sheet item proposing an allowlist row (`tools/doc-audit/allow.tsv`), never a silent skip. Origin: plan 002.
- The checker's term check covers tracked files only: changed and untracked files need the working-tree check of step 5, and the sheet says what the term check covered. Origin: plan 002.
- Auditing Core itself, the resolver exits 1 because Core is no project: expected, not a stop (step 1). Origin: plan 002.
- The process element most often missing is 7, what happens when a step fails or the owner says no (`references/judgment-checklist.md`). Origin: plan 002.
- A standing "take the recommended option" would commit fixes if the sheet recommended committing, so the sheet's commit choice recommends leaving them uncommitted unless the request asked for a commit (`assets/findings-sheet.md`). Origin: plan 002.

## Stops

- **Go-ahead: the request.** It is the owner's request for a read-only audit ([R-SCOPE-01]): P1 to P3 edit nothing.
- **Ship: the findings sheet (G3.1).** Each answer is the yes for that item's fix, and the commit choice is the ship item.
- Ask at once when the term list is stale or missing (a sheet item; no fix is committed until the term check passes). Under `--hyper`, `shared/hyper.md` §5.

"Contract §n" is a section of `shared/run-contract.md`. **Run folder** (`<run>`, contract §4): `evidence/` holds `p1.jsonl` (the checker's findings), `judgment.jsonl` (the reading's findings, same shape) and `p5.jsonl` (the recheck); `intake.md` holds the scope as read; `sheets/findings.md`, its summary and `report.md` are the only Markdown the owner reads.

| Phase | What it produces | Gate | Read on entry |
|---|---|---|---|
| S0 Scope and project | the project, run state, the scope, the scope line | none | read at entry: `references/phases/s0-start.md` (start), the contract parts it uses: `shared/run-contract.md §intro`, `shared/run-contract.md §1`, `shared/run-contract.md §2`, `shared/run-contract.md §4`, `shared/run-contract.md §6`, `shared/run-contract.md §Before the first sheet`, `shared/run-contract.md §8`, `shared/run-contract.md §9`, `shared/estimating.md` |
| P1 Mechanical pass | the checker's findings, triaged | G1.1 check | read at entry: `references/phases/p1-p2-passes.md` |
| P2 Judgment pass | the reading's findings | G2.1 evidence | read at entry: `references/phases/p1-p2-passes.md`, `references/judgment-checklist.md`; `shared/subagents.md` when the reading goes to subagents |
| P3 Findings sheet | the items, the sheet | G3.1 human | read at entry: `references/phases/p3-sheet.md`, `assets/findings-sheet.md`; the others when the step names them |
| P4 Fixes, P5 Recheck | the answered fixes, the recheck | G5.1 check | read at entry: `references/phases/p4-p5-fix-recheck.md` |
| Finish | the report, the closed run | G-DOD | read at entry: `references/phases/finish.md`, `shared/dod.md` |

## S0 Scope and project

Read `references/phases/s0-start.md` when the run starts; it says which contract section to read at which step.

0. Contract
1. Project
2. Run state
3. Scope
4. Scope line

## P1 Mechanical pass (G1.1)

Read `references/phases/p1-p2-passes.md` when any of steps 5 to 8 is next.

5. Run the checker
6. Triage

## P2 Judgment pass (G2.1)

The same file as P1.

7. Choose the documents
8. Read and judge

## P3 Findings sheet (G3.1)

Read `references/phases/p3-sheet.md` when step 9 or 10 is next.

9. Group findings into items
10. Write the sheet

## P4 Fixes, answered items only

Read `references/phases/p4-p5-fix-recheck.md` when step 11 or 12 is next.

11. Fix each item answered A or B

## P5 Recheck (G5.1)

The same file as P4.

12. Rerun the checker

## Finish

Read `references/phases/finish.md` when the run closes.

13. Definition of done, report, closing message

## Progress line

Contract §6, subject = the scope slug.

## Exits

- **Scope outside the active project**: not audited; listed on the scope line ([R-PROJ-01]).
- **Checker cannot run** (Node missing, a crash): `X-DEP` (`shared/exceptions.md`); G1.1 records `not run`, P2 reads every document in scope, and the sheet says the mechanical pass did not run.
- **Scope too large for one session**: step 7.
- **Budget or context**: `X-BUDGET`; P4 stops even mid-item, and the report lists what was fixed and what is left ([R-DEL-02]).
