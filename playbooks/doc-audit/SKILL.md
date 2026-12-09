---
name: doc-audit
description: >-
  Use when the owner asks to audit, check or clean up documentation, rules or skill bundles: "audit the docs", "run a doc audit on Core", "check the playbooks for orphan references and dead links", "are the rules still true?", "faz uma auditoria da documentação", "os docs estão desatualizados, revisa tudo". It runs the mechanical checker over the chosen scope (default: the whole Core), reads the flagged and process-defining documents against eleven judgment checks, and hands the owner one findings sheet; it changes a document only for the items the owner answered, each as the smallest fix, then rechecks. Do not use when the subject is a teammate's pull request or a code diff (pr-review), review comments on the owner's own PR (pr-feedback), a defect (bug-resolution) or new behaviour (feature-development).
compatibility: "Needs a shell, git and Node; works offline; no tracker and no PR host."
metadata:
  eos-kind: "playbook"
  eos-version: "0.5.0"
  eos-main-tier: "deep"
  eos-maturity: "draft"
  eos-origin: "Docs and skill-bundle audits of Core, 2026-11-06 (plan 002): 78 documents read by hand, 12 cross-cutting findings (copied facts, stale conditionals, unreachable records, IDs Core cannot resolve), 20 of 22 mechanical checks without a tool, and pointers and read-when lines checked only by reading. v0.4: labelled facts on the sheet, process-only pass."
  eos-owner: "owner"
  eos-requires: ""
  eos-bindings: ""
  eos-review-by: "2027-05-06"
---

# doc-audit

Audit a set of documents (rules, docs, playbooks and their bundled files) and hand the owner one findings sheet: what is broken, stale, duplicated or unclear, with `file:line` evidence and a proposed smallest fix per item. Nothing is edited until the owner answers an item; then only that item is fixed and the checker runs again.

The checker runs first over everything; a reading is spent only on the documents it flagged and on those that define a process; the owner decides each fix.

Rules are cited by ID and never restated. "Contract §n" is a section of `shared/run-contract.md`.

**Run folder** (`<run>`, contract §4): the run state as the contract defines it; `evidence/` holds `p1.jsonl` (the checker's findings), `judgment.jsonl` (the reading's findings, same shape) and `p5.jsonl` (the recheck); `intake.md` holds the scope as read; `sheets/findings.md`, its summary and `report.md` are the only Markdown the owner reads (contract §4, Layout).

**Never** (the rule's enforcer is its `rules/index.md` row; a check named here adds to it):
- change a file without an item answered A, B or D ([R-SCOPE-03] · `checks.mjs files` at DOD-3);
- invent a part only the owner can name ([R-SCOPE-03]);
- print, copy or quote a registered term's value (step 5; the term check inside `check.mjs`, tracked files only);
- push, post or publish ([R-OUT-01]), or commit without the sheet's commit choice (this playbook's own, step 11);
- edit a generated file ([R-SSOT-01]), or do what [R-GIT-01] forbids.

**Done means:** G-DOD passes over DOD-1 to DOD-5 at Finish (step 13).

**Owner supplies:** the scope (or the default), and the answers on the findings sheet (G3.1).

**Hyper mode**: `shared/hyper.md`, §5 for these gates.

| Phase | What it produces | Gate | Read on entry |
|---|---|---|---|
| S0 Scope and project | the project, run state, the scope, the scope line | none | read at entry: `references/phases/s0-start.md` (start), the contract parts it uses: `shared/run-contract.md §intro`, `shared/run-contract.md §1`, `shared/run-contract.md §2`, `shared/run-contract.md §4`, `shared/run-contract.md §6`, `shared/run-contract.md §Before the first sheet`, `shared/run-contract.md §8`, `shared/run-contract.md §9`, `shared/estimating.md` |
| P1 Mechanical pass | the checker's findings, triaged | G1.1 check | read at entry: `references/phases/p1-p2-passes.md` |
| P2 Judgment pass | the reading's findings | G2.1 evidence | read at entry: `references/phases/p1-p2-passes.md`, `references/judgment-checklist.md`; `shared/subagents.md` when the reading goes to subagents |
| P3 Findings sheet | the items, the sheet | G3.1 human | read at entry: `references/phases/p3-sheet.md`, `references/fix-patterns.md`, `shared/sheets.md`, `assets/findings-sheet.md`, `references/example-findings-sheet.md`, `shared/final-message.md` |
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

Contract §6, with the scope slug as subject: at the points §6 names, every slice end of P4 included, once per message ([R-PROG-01]).

## Exits

- **Scope outside the active project**: not audited; listed on the scope line ([R-PROJ-01]).
- **Checker cannot run** (Node missing, a crash): `X-DEP` (`shared/exceptions.md`); G1.1 records `not run`, P2 reads every document in scope, and the sheet says the mechanical pass did not run.
- **Term list stale or missing**: a sheet item asking the owner to re-derive it; no fix is committed until the term check passes.
- **Scope too large for one session**: P2 on the process documents and those with error findings; the rest under Not checked, with an estimate for a follow-up run.
- **Budget or context**: `X-BUDGET`; P4 stops even mid-item, and the report lists what was fixed and what is left ([R-DEL-02]).
