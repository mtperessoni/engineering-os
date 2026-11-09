# doc-audit

> Load this when you want to know, in one page, what the doc-audit playbook does, for whom, how its phases run and where it stops for the owner. The version it describes is on [INDEX.md](../INDEX.md).

## Problem

The first audits of Core (plan 002, 2026-11-06) read 78 documents by hand and found 12 cross-cutting problems: copied facts, stale conditionals, unreachable records, rule IDs Core could not resolve. 20 of 22 mechanical checks had no tool, and pointers and read-when lines were checked only by reading. An audit by reading alone is slow, misses what a script would catch, and tends to "fix" by inventing the missing parts.

## What it does

Audit a set of documents (rules, docs, playbooks and their bundled files) and hand the owner one findings sheet: what is broken, stale, duplicated or unclear, with `file:line` evidence and a proposed smallest fix per item. The mechanical checker runs first over everything; a reading is spent only on the documents it flagged and on those that define a process. Nothing is edited until the owner answers an item; then only that item is fixed and the checker runs again.

## Goals

- Every mechanical problem is found by the checker, not by reading.
- Every judgment finding quotes the `file:line` that proves it.
- Every fix is the smallest one that closes its item, and never invents a missing policy, owner or failure path.
- The recheck proves each fixed item gone and nothing new broken.

## Non-goals

- Code, diffs or PRs (pr-review, pr-feedback), defects (bug-resolution), new behaviour (feature-development).
- Archived documents, change records and generated files, unless named (a generated file is fixed at its source).
- Committing, pushing or publishing, unless the owner chooses the commit option.

## Flow

| Phase | What it produces | Gate | Detail |
|---|---|---|---|
| S0 Scope | the scope, the run, the scope line | none | [S0](phases/0-start.md) |
| P1 Mechanical pass | the checker's findings, each triaged | G1.1 (check) | [Mechanical](phases/1-mechanical.md) |
| P2 Judgment pass | eleven checks over the chosen documents | G2.1 (evidence) | [Judgment](phases/2-judgment.md) |
| P3 Findings sheet | items, No-fix rows, scores, choices | G3.1 (human) | [Sheet](phases/3-findings-sheet.md) |
| P4 Fixes | the answered items only, each its smallest change | none | [Fixes](phases/4-fixes.md) |
| P5 Recheck | the checker again; fixed findings gone | G5.1 (check) | [Recheck](phases/5-recheck.md) |
| Finish | DOD-1 to DOD-5; changed files checked against the answers | G-DOD (evidence) / G-LEARN (evidence) | [Finish](phases/6-finish.md) |

## Journey

```flow
start: "Audit the docs" | a scope, or Core by default
step: S0 Scope | paths, document count, estimate
step: P1 Checker | over every document; each finding triaged
check: Checker complete and triaged? | G1.1 | yes
  checker cannot run -> note: X-DEP | P2 reads every document
step: P2 Judgment | flagged and process documents, eleven checks
check: Every chosen document has a line? | G2.1 | yes
owner: Findings sheet | G3.1: each item A fix · B edit · C leave · D allowlist | answered
  C everywhere -> end: Report only | nothing changes
step: P4 Fixes | answered items only, smallest change, no invention
check: Fixed findings gone, nothing new? | G5.1 | yes
  no -> loop: Back to that item | at most twice, then X-REPEAT
end: Finish | fixes left uncommitted unless you chose a commit
```

## Dependencies

Needs a shell, git and Node; works offline; no tracker and no PR host. No bindings. The checker is `tools/doc-audit/check.mjs`; its allowlist is `tools/doc-audit/allow.tsv`; the term list is a Vault file whose values are never printed.

## Files

| File | Load when you want to know… |
|---|---|
| [routing.md](routing.md) | audit asks against code reviews, and the default scopes |
| [phases/](phases/0-start.md) | the rules of one pass, from the checker to the recheck |
| [cases.md](cases.md) | a false positive, a missing failure path, a stale term list, a huge scope, … |
| [artifacts.md](artifacts.md) | the findings sheet, its items and scores, and the evidence files a run keeps |
| [metrics.md](metrics.md) | the planted-defect eval and its seven graders |
| [open-questions.md](open-questions.md) | known gaps and inconsistencies |

The agent's text: [playbooks/doc-audit/SKILL.md](../../../playbooks/doc-audit/SKILL.md), an index whose step numbers are stable; each step's full text is in its phase file under [references/phases/](../../../playbooks/doc-audit/references/phases/s0-start.md), so "`SKILL.md` step N" in an Implemented-in cell means step N there.
