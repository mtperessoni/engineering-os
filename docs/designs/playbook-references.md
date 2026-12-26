# Playbook references: the map

> Load this when you add, move or delete a file a playbook reads, when you write a step's pointer to one, or when `/doc-audit` reports a pointer without a file or a file without a pointer. It lists every shared and playbook-local file a run can read, with the trigger that loads it and the slice or playbook that owns it. Plan: `changes/002-playbooks-v0.3/plan.md` §3 and §5.

## Contents

[1. Loading rules](#1-loading-rules) · [2. Shared references](#2-shared-references-playbooks_shared-installed-as-shared) · [3. Playbook-local references](#3-playbook-local-references)

## 1. Loading rules

The playbooks follow skill-creator's progressive disclosure: the description is always in context, `SKILL.md` loads when the playbook starts, and everything else loads only when a step needs it.

- **The start load** is `SKILL.md` plus the contract its first Know-how line names: `shared/delivery-contract.md` for a delivery, `shared/review-contract.md` for a review or an audit. The target is the budget of [context-loading §1](../architecture/context-loading.md#1-loading-tiers-and-budgets); `check.mjs` check `s0-load` reports it. `tools/install-skill.test.mjs` holds `SKILL.md` to the spec's 500 lines (LC-03).
- **One pointer, one trigger.** Each reference is pointed to from the one step that needs it, with "read when ...". The file repeats the trigger in its first lines ("Read when: ..."), so a reader that lands on it knows whether it should be there.
- **References vs assets.** `references/` is read (method, examples, host facts); `assets/` is filled by the run (sheets, briefs, record templates). A template filled in braces is an asset.
- **One file per variant.** Host procedures are split by `pr_host`; a run reads one.
- **Self-contained bundle.** A run never needs a file outside the installed skill: the standard (`docs/standards/playbook-authoring/`) and the designs (`docs/designs/*/`) are for authors. A playbook that names one marks it "not needed to run".
- **Table of contents** for a reference or shared file over 100 lines (LC-25, [eval-types §1](../standards/evaluation/eval-types.md#1-static-checks-layer-1-eos-lint)).
- **Parity.** Every file has a pointer and every pointer has a file. `/doc-audit` checks it mechanically (`tools/doc-audit/check.mjs`: checks `pointer` and `read-when`).

## 2. Shared references (`playbooks/_shared/`, installed as `shared/`)

The files, with when each is read, are the generated [`playbooks/_shared/INDEX.md`](../../playbooks/_shared/INDEX.md). An install takes only those its skill reaches (`tools/install-skill.mjs`), so a pointer from a shared file to another pulls it into every skill that reads the first.

## 3. Playbook-local references

Owner: the playbook's S4 slice (S6 for doc-audit). The rows match the files on disk; a file added, moved or deleted updates its row in the same change.

### bug-resolution

None since plan 099: the playbook is its `SKILL.md` on `_shared/delivery-contract.md`.

### feature-development

None since plan 099: the playbook is its `SKILL.md` on `_shared/delivery-contract.md`.

### pr-review

| File | Kind | Read when | Status |
|---|---|---|---|
| `playbooks/pr-review/references/finding-and-refuting.md` | reference | the run starts, until the refutation ends | exists |
| `playbooks/pr-review/references/lenses.md` | reference | the first lens pass of a session | exists |
| `playbooks/pr-review/references/verdict-and-posting.md` | reference | drafting the verdict and the sheet, and the owner's answer | exists |
| `playbooks/pr-review/assets/review-sheet.md` | asset | writing the review sheet | exists |
| `playbooks/pr-review/assets/refuter-brief.md` | asset | briefing the refuter | exists |
| `playbooks/pr-review/assets/reader-brief.md` | asset | the owner asks for several PRs reviewed in parallel | exists |

### pr-feedback

None since v0.5: it is a one-file skill. Its only read beyond `SKILL.md` is the PR host file in `playbooks/_shared/`.

### doc-audit

| File | Kind | Read when | Status |
|---|---|---|---|
| `playbooks/doc-audit/references/judgment-checklist.md` | reference | judging the first document (P2), and scoring a document or setting an item's priority (P3) | exists |
| `playbooks/doc-audit/references/fix-patterns.md` | reference | proposing the first fix on a findings sheet (P3) | exists |
| `playbooks/doc-audit/assets/findings-sheet.md` | asset | writing the findings sheet (P3) | exists |
