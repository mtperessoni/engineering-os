# Playbook references: the map

> Load this when you add, move or delete a file a playbook reads, when you write a step's pointer to one, or when `/doc-audit` reports a pointer without a file or a file without a pointer. It lists every shared and playbook-local file a run can read, with the trigger that loads it and the slice or playbook that owns it. Plan: `changes/002-playbooks-v0.3/plan.md` §3 and §5.

## Contents

[1. Loading rules](#1-loading-rules) · [2. Shared references](#2-shared-references-playbooks_shared-installed-as-shared) · [3. Playbook-local references](#3-playbook-local-references) · [4. Where the v0.2 run contract went](#4-where-the-v02-run-contract-went)

## 1. Loading rules

The playbooks follow skill-creator's progressive disclosure: the description is always in context, `SKILL.md` loads when the playbook starts, and everything else loads only when a step needs it.

- **S0 load** is `SKILL.md` plus `shared/run-contract.md`. Their target is the S0 load budget of [context-loading §1](../architecture/context-loading.md#1-loading-tiers-and-budgets), with the contract holding only what every run needs from S0. The contract's other parts keep their section numbers in files read on their trigger (`workspace.md`, `sheets.md`, `knowledge.md`; plan 005 slice 4), and `check.mjs` check `contract-ref` fails a "contract §n" in a playbook or shared `.md` that names no section of the core or of a part; a citation still pointing at the core's pointer bullet (old §2 or §5 for what is now §2c or §5a) passes it and is caught by review. All five playbooks are over the budget today (`check.mjs` check `s0-load`), until they are split as the [playbook standard](../standards/playbook-authoring/README.md) says. `tools/install-skill.test.mjs` holds `SKILL.md` to the spec's 500 lines (LC-03).
- **One pointer, one trigger.** Each reference is pointed to from the one step that needs it, with "read when ...". The file repeats the trigger in its first lines ("Read when: ..."), so a reader that lands on it knows whether it should be there.
- **References vs assets.** `references/` is read (method, examples, host facts); `assets/` is filled by the run (sheets, briefs, record templates). A template filled in braces is an asset.
- **One file per variant.** Host procedures are split by `pr_host`; a run reads one.
- **Self-contained bundle.** A run never needs a file outside the installed skill: the standard (`docs/standards/playbook-authoring/`) and the designs (`docs/designs/*/`) are for authors. A playbook that names one marks it "not needed to run".
- **Table of contents** for a reference or shared file over 100 lines (LC-25, [eval-types §1](../standards/evaluation/eval-types.md#1-static-checks-layer-1-eos-lint)).
- **Parity.** Every file has a pointer and every pointer has a file. `/doc-audit` checks it mechanically (`tools/doc-audit/check.mjs`: checks `pointer` and `read-when`).

## 2. Shared references (`playbooks/_shared/`, installed as `shared/`)

Owner: slice S3 of plan 002. Used by: all four playbooks unless the row says otherwise.

| File | Kind | Read when | Pointed from | Status |
|---|---|---|---|---|
| `playbooks/_shared/run-contract.md` | contract (core) | S0 of every run | each `SKILL.md` S0 | exists |
| `playbooks/_shared/workspace.md` | contract part: §2a, §2b, §2c, §3 | a step makes or reuses a worktree, writes a spec, writes the go-ahead's file list or a size-L plan, runs a bound check or starts a baseline | run-contract §9; bug step 9, feature step 10, pr-feedback S2.0, pr-review's check step | exists |
| `playbooks/_shared/sheets.md` | contract part: §5a, §7 | before the first sheet, stop, escalation or final message, and before the first human gate | run-contract §9; each first-sheet step, bug Owner messages, `final-message.md`, `exceptions.md` | exists |
| `playbooks/_shared/knowledge.md` | contract part: §10 | the step that maps the area, and G-LEARN | run-contract §9; bug step 7, feature step 8, pr-review step 13, `dod.md` | exists |
| `playbooks/_shared/state.yaml` | asset | creating the run | run-contract §4 | exists |
| `playbooks/_shared/merged-subject.md` | reference | intake finds the ticket done or the PR merged, declined or superseded | run-contract §1, §9; each intake step | exists |
| `playbooks/_shared/estimating.md` | reference | writing an estimate (scope line, go-ahead or review sheet, `X-SCOPE`); bug, feature, pr-review, doc-audit | run-contract §1, §9; each estimate item | exists |
| `playbooks/_shared/host-bitbucket.md` | reference (variant) | `pr_host: bitbucket`, before the run's first PR-host call, reads included | run-contract §9; each PR-host step | exists |
| `playbooks/_shared/host-github.md` | reference (variant) | `pr_host: github`, same trigger | same | exists |
| `playbooks/_shared/outward.md` | reference | before rendering the first ship, replies or verdict item, or the first PR-host or tracker write | run-contract §9; each ship step | exists |
| `playbooks/_shared/exceptions.md` | reference | an exit fires, or a loop hits its limit | run-contract §6, §8, §9; each Exits section | exists |
| `playbooks/_shared/review-brief.md` | reference with a fillable brief | the review step; bug, feature, pr-feedback (not pr-review) | run-contract §9; each review step | exists |
| `playbooks/_shared/ac-verify.md` | reference | the first AC verification; bug, feature | run-contract §9; bug and feature AC steps | exists |
| `playbooks/_shared/dod.md` | reference | Finish, or an exit that ends the run | run-contract §5, §9; each Finish step | exists |

## 3. Playbook-local references

Owner: the playbook's S4 slice (S6 for doc-audit). The rows match the files on disk; a file added, moved or deleted updates its row in the same change.

### bug-resolution

| File | Kind | Read when | Status |
|---|---|---|---|
| `playbooks/bug-resolution/references/reproduction.md` | reference | the reproduction step starts, and the rerun against the fix | exists |
| `playbooks/bug-resolution/references/diagnosis.md` | reference | the diagnosis step starts | exists |
| `playbooks/bug-resolution/references/evidence-records.md` | reference | a step writes the reproduction record | exists |
| `playbooks/bug-resolution/references/example-go-ahead.md` | reference | writing the go-ahead sheet | exists |
| `playbooks/bug-resolution/assets/go-ahead.md` | asset | writing the go-ahead sheet | exists |
| `playbooks/bug-resolution/assets/ship.md` | asset | writing the ship sheet (`ship/sheet.md`) | exists |
| `playbooks/bug-resolution/assets/closing.md` | asset | writing `report.md` at Finish | exists |
| `playbooks/bug-resolution/assets/handoff-sheet.md` | asset | a probable attribution points to another team: choices send the handoff, reproduce first, or stop | exists |

### feature-development

| File | Kind | Read when | Status |
|---|---|---|---|
| `playbooks/feature-development/references/routes-and-slices.md` | reference | writing the slices of the go-ahead sheet, and the route-L design review | exists |
| `playbooks/feature-development/references/impact-map.md` | reference | writing `impact-map.md` | exists |
| `playbooks/feature-development/references/acceptance.md` | reference | writing `acceptance.md` | exists |
| `playbooks/feature-development/references/example-go-ahead.md` | reference | writing the go-ahead sheet | exists |
| `playbooks/feature-development/references/design-inventory.md` | reference | the ticket links a design, or the `design` binding names a source | exists |
| `playbooks/feature-development/assets/go-ahead.md` | asset | writing the go-ahead sheet | exists |
| `playbooks/feature-development/assets/ship.md` | asset | writing the ship sheet | exists |

### pr-review

| File | Kind | Read when | Status |
|---|---|---|---|
| `playbooks/pr-review/references/lenses.md` | reference | the first lens pass of a session | exists |
| `playbooks/pr-review/references/finding-record.md` | reference | recording the first finding of a session | exists |
| `playbooks/pr-review/references/example-review-sheet.md` | reference | writing the first review sheet of a session | exists |
| `playbooks/pr-review/assets/review-sheet.md` | asset | writing the review sheet | exists |
| `playbooks/pr-review/assets/refuter-brief.md` | asset | briefing the refuter | exists |
| `playbooks/pr-review/assets/reader-brief.md` | asset | the owner asks for several PRs reviewed in parallel | exists |

### pr-feedback

| File | Kind | Read when | Status |
|---|---|---|---|
| `playbooks/pr-feedback/references/comments-capture.md` | reference | capturing the comments (may share the PR-state read) | exists |
| `playbooks/pr-feedback/references/triage.md` | reference | a thread fits no label at a glance, and grouping threads into fixes | exists |
| `playbooks/pr-feedback/references/verify.md` | reference | listing the specs the fixes touch, and running them | exists |
| `playbooks/pr-feedback/references/example-feedback-sheet.md` | reference | writing the feedback sheet | exists |
| `playbooks/pr-feedback/assets/feedback-sheet.md` | asset | writing the feedback sheet | exists |
| `playbooks/pr-feedback/assets/replies.md` | asset | writing the replies sheet | exists |

### doc-audit

| File | Kind | Read when | Status |
|---|---|---|---|
| `playbooks/doc-audit/references/judgment-checklist.md` | reference | judging the first document (step 8), and scoring a document or setting an item's priority (step 9) | exists |
| `playbooks/doc-audit/references/fix-patterns.md` | reference | proposing the first fix on a findings sheet (step 9) | exists |
| `playbooks/doc-audit/references/example-findings-sheet.md` | reference | writing the first findings sheet of a session (step 10) | exists |
| `playbooks/doc-audit/assets/findings-sheet.md` | asset | writing the findings sheet (step 10) | exists |

## 4. Where the v0.2 run contract went

Every behaviour of the v0.2 contract is kept; only its place changed.

| v0.2 section | Now |
|---|---|
| §1 Paths | run-contract §1, with project resolution and the S0 order |
| §2, §2a Bindings, worktree recipe | run-contract §2, §2a (branch cut only after intake shows work) |
| §3 Baseline | run-contract §3 (started only for a repository the run will change or test) |
| §4 Run state: re-entry, ledger, validate, side-effects check | run-contract §4 |
| §4a Redaction at capture | run-contract §4a, with pr-feedback's pattern list and one placeholder |
| §5 Gate format | run-contract §5 (plus honesty and not run) |
| §5 G-DOD, G-LEARN, close the run | `shared/dod.md` |
| §6 Progress line | run-contract §6 |
| §7 Review, `review: N/5` | `shared/review-brief.md` §1 |
| §8 Missing information | run-contract §8; X-INFO in `shared/exceptions.md` |
| §9 Outward items, final body seen, read-back | `shared/outward.md` §1, §2, §5 |
| §10 PR host: procedure, route, branch base | `shared/outward.md` §4, §5 |
| §10 PR host: create, errors | `shared/host-<pr_host>.md` §2, §4 |
| (new) Owner messages: numbered choices, deviations | run-contract §7 |
| (new) Knowledge lookup and write-back | run-contract §10 |
