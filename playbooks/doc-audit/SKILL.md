---
name: doc-audit
description: >-
  Use when the owner asks to audit, check or clean up documentation, rules or skill bundles: "audit the docs", "faz uma auditoria da documentação"; yields a findings sheet and fixes the answered items. Do not use when it is a PR or how runs went; use pr-review or run-audit.
compatibility: "Needs a shell, git and Node; works offline; no tracker and no PR host."
metadata:
  eos-kind: "playbook"
  eos-version: "1.0.0"
  eos-main-tier: "deep"
  eos-maturity: "draft"
  eos-origin: "Plans 002 (hand audits of Core), 078 (outcome contract), 085 (target shape), 103 (lean model: boundaries, one sheet, no gates but the two the cockpit reads)."
  eos-owner: "owner"
  eos-requires: ""
  eos-bindings: ""
  eos-review-by: "2027-06-17"
---

# doc-audit

**Goal.** The owner holds one findings sheet over the chosen documents: what is broken, stale, duplicated or unclear, each item with its `file:line` evidence and the smallest fix; then only the items the owner answered are fixed and rechecked. The owner decides every change to a rule or a document, and the mechanical checker runs first so that reading is spent only where a script cannot decide (plan 002: 20 of 22 checks had no tool).

Read `shared/review-contract.md` when the run starts; the boundaries, records and loop brake it sets hold here, and this file adds the documentation audit's own.

## Done when

1. Every document in scope went through the checker with every error and warn finding triaged, and every document chosen for reading was read or is named under Not checked.
2. Every judgment failure is on a sheet item or a No-fix row, and every error-severity judgment finding was confirmed by a reader that is not its author, or stays `probable`. The sheet passed the render and label checks of its waiting G3.1 append.
3. No file changed outside the items answered A, B or D: `node "$EOS_CORE/tools/run-state/checks.mjs" files` exits 0 before each commit and at the end.
4. Every fixed item's findings are gone from the recheck (G5.1) and no touched file has a new error finding. A fix that touches a script or its tests also meets P-REGRESSION ([R-PROOF-01]): a test that fails without the change, the tests of the touched files green, and one independent review of that diff with no Critical or High open ([R-REV-01]).
5. No registered term's value, project id from the term check or machine path is in the sheet, the report or the closing message.

## Specific boundaries

Beside `shared/review-contract.md` §1:

- A file changes only for an item the owner answered A, B or D, because the owner decides each fix. Held by `checks.mjs files` (Done when 3).
- A part only the owner can name (a failure path, an owner, a channel, a policy) is never written in by a fix: it becomes a No-fix row, because an invented part reads as decided. Prose only.
- A registered term's value is never printed, copied or quoted, because the term list holds confidential names. Held by `tools/doc-audit/check.mjs` over tracked files, which withholds values; prose only for the working-tree term check (its command prints file names only), the sheet, report and messages.
- An error-severity judgment finding goes to a second reader in a fresh context before the sheet, because an author grades its own findings kindly. Prose only.
- Fixes are committed only on the sheet's commit choice or the owner's request, because an uncommitted fix is what the owner reviews by default. Prose only; `checks.mjs files` holds the commit's scope, not the choice.
- A rule or standard changes only as the accepted today vs proposed ([R-DEL-06]).

## Gotchas

- A false positive left unrecorded comes back next run: it becomes a sheet item proposing an allowlist row (`tools/doc-audit/allow.tsv`), never a silent skip. (plan 002)
- The checker's term check covers tracked files only: changed and untracked files need the working-tree term check, and the sheet says what the term check covered. (plan 002)
- Auditing Core itself, the project resolver exits 1 because Core is no project: expected, not a stop; the run id is `core`. (plan 002)
- The process element most often missing is the failure path, element 7 of `references/judgment-checklist.md` §3: what happens when a step fails or the owner says no. (plan 002)
- A standing "take the recommended option" would commit fixes if the sheet recommended committing, so the sheet's commit choice recommends leaving them uncommitted unless the request asked for a commit (`assets/findings-sheet.md`). (plan 002)
- A finding from a reading subagent, or one its author graded, reads as settled: it stays `probable` until you check its quoted line. (plan 058)
- In a shared tree another session's change looks like a fix out of scope: record the paths already changed before the first fix, so `checks.mjs files --dirty-before` leaves them out, and name them in the report. (plan 078)

## Default flow

1. **Scope:** the project, the run (`node "$EOS_CORE/tools/run-state/ledger.mjs" new doc-audit <slug of the scope>`), `intake.md` with the scope as asked or defaulted. The request is the yes for a read-only audit ([R-SCOPE-01]): steps 1 to 4 edit nothing.
2. **Mechanical pass:** the checker over the scope, the working-tree term check, every error and warn finding triaged `true`, `false positive` or `intended`.
3. **Judgment pass:** each chosen document read in full against the judgment checklist, its error-severity failures confirmed by a second reader.
4. **Sheet (G3.1):** `sheets/findings.md`, one item per fix, every judgment failure on an item or a No-fix row; written in one batch with the waiting gate, printed, then stop. Each answer is the yes for that item's fix, and the commit choice is the ship item. Ask at once when the term list is stale or missing (a sheet item; no fix is committed until the term check passes). Under `--hyper`, `shared/hyper.md` §5.
5. **Fixes, answered items only:** each item answered A, B or D as the smallest change, inside the approved files.
6. **Recheck (G5.1):** the same scope, compared with the first pass, each fixed judgment item rechecked on its changed lines.
7. **Close:** the report, the closing message and `node "$EOS_CORE/tools/run-state/ledger.mjs" close <run> done --final <file>`.

A scope outside the active project is not audited and goes on the sheet ([R-PROJ-01]). When the context nears its limit or the owner stops the run, fixing stops even mid-item and the report lists what was fixed and what is left.

## Know-how

- Read `references/method.md §1` when you set the scope, `references/method.md §2` when the checker runs, `references/method.md §3` when you choose the documents to read, `references/method.md §4` when you write the sheet, `references/method.md §5` when the owner answers an item A, B or D, and `references/method.md §6` when the run closes.
- Read `references/judgment-checklist.md` once, before you judge the first document, and keep it for every document you score and every item's priority.
- Read `references/fix-patterns.md` before you propose the first fix, `assets/findings-sheet.md` and `shared/sheets.md` when you write the sheet, and `shared/redaction.md` before the first captured text.
- Read `shared/final-message.md` when the run closes; `shared/exceptions.md` when the checker cannot run or a failure repeats.

## Example

A release procedure says at its line 20 "notify the channel" and names none. No other document of the scope names it, so the finding is a No-fix row: `no fix: only the owner knows which channel`. Had the operations guide named the channel at its line 12, the item would propose that name and cite that `file:line`, because a fix states only what the documents already hold.

[R-PROOF-01]: ../../rules/core.md
[R-REV-01]: ../../rules/delivery.md
[R-SCOPE-01]: ../../rules/core.md
[R-PROJ-01]: ../../rules/core.md
[R-DEL-06]: ../../rules/core.md
