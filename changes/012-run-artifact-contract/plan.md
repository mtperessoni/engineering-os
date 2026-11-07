# Plan 012: one artifact contract for every run folder

Status: done 2026-11-07 (all four slices; see the Log). Approved by the owner on 2026-11-07 (session engineering-os-df, answer "Siga em frente" to the decision sheet, every decision at its recommendation). Size L: it changes the six playbooks, the run-state tools and what the cockpit of plan 010 reads, so it is cut into four slices, one per session (R-CTX-01), with a design review of the contract before any playbook moves.

## Goal

Every file of a run folder is in one of three tiers, and its path says which: **core** (every run), **role** (fixed name and place, present when its event happens) and **agent-scoped** (free, under `work/`). The contract is [docs/prd/_shared/run-artifacts.md](../../docs/prd/_shared/run-artifacts.md) (RUN-ART-01 to RUN-ART-12); this plan does not restate it.

## Problem (2026-11-07, confirmed by reading the six `docs/prd/<playbook>/artifacts.md` and `tools/run-state/ledger.mjs`)

- The run folder path and four files are shared; everything else differs by playbook for the same role. The answered decision sheet is `plan.md`, `findings-sheet.md`, `review-sheet.md`, `plan-sheet.md`, `repro-sheet.md` or `handoff-sheet.md`; the final sheet is `ship/sheet.md` or `final/sheet.md`; findings are ledger lines, a checker's JSONL or a Markdown list.
- The gate-honesty check keeps the names by hand (`RUN_FILES`, `RUN_DIRS` in `ledger.mjs`) and has drifted: it lacks `findings-sheet.md`, `plan-sheet.md`, `repro-sheet.md`, `findings.md`, `final/`, `plan/`, `layout/`, `specs/`, and lists `feedback-sheet.md`, `replies.md`, `review/`, `repro/`, which no playbook writes. A gate citing a sheet of doc-audit or ticket-tester is probably not checked for existence.
- The eval graders hard-code a path per playbook; the cockpit can only show `**/*.md` and cannot name the sheet a waiting run waits on.

## Owner decisions (2026-11-07)

| # | Decision | Choice |
|---|---|---|
| D1 | "Agent-scoped" | a playbook's own working files, free in layout, under `work/` (subagent files are a role, `subagents/`) |
| D2 | `intake.md` | core in every playbook, pr-review and doc-audit included |
| D3 | `work/` folder | yes: the root holds only core and role entries |
| D4 | Findings | ledger `evidence` lines `F<n>`/`Q<n>`/`A<n>`; applied to ticket-tester (still planned) and kept in pr-review; doc-audit keeps its checker JSONL as evidence |
| D5 | One source | rules in the shared PRD page, names as constants in `tools/run-state/layout.mjs`, a test checks one against the other |
| D6 | Number | 012: `changes/011-project-folders/` was opened by session engineering-os-83 after the sheet was shown |

## Slices

| # | Content | Files | Estimate |
|---|---|---|---|
| 1 | Contract page (RUN-ART-*), its index rows, the `ART` area in the PRD standard, this plan; design review of the contract by a fresh reader | 5 | 50 min |
| 2 | Shared agent text and the first three playbooks: `run-contract.md` §4–5 (tiers, `layout: 2`, `sheet` on the waiting gate line, `body` on `side_effect`, ledger JSON under `work/`), `state.yaml` template, `sheets.md`, `final-message.md`, `outward.md`, `workspace.md` (`plan_dir` copies `work/plan.md`), `dod.md` §1, `run-lifecycle.md` (cite RUN-ART); bug-resolution, feature-development, pr-feedback (SKILL, assets, references, `artifacts.md`); their eval graders; the authoring templates; `sheets` and `work` added to the gate-honesty lists of `ledger.mjs` so citations stay checked until slice 4 | ~27 | 90 min |
| 3 | pr-review, doc-audit, ticket-tester the same way; ticket-tester `artifacts.md` cites RUN-LIFE-06 instead of restating the path and core files | ~20 | 75 min |
| 4 | Tests first: `tools/run-state/layout.mjs` and its check against the PRD Layout block; `ledger.mjs` gate honesty and the root-entry check read `layout.mjs` (the hand lists go), both only on `layout: 2` runs; `audit.mjs` reports a closed `layout: 2` run without a core file; final review over the plan's diff (R-REV-01) | ~6 | 60 min |

Total: about 4 h 35 min. Stop and report at each slice end and at 1.5× a slice's estimate (R-DEL-02).

## Migration map (for slices 2 and 3)

Paths not listed keep their place (`evidence/…`, `verification/ac-matrix.md`, `approved-files.txt`, `ship/<body>`, `subagents/…`). In every playbook: `message-<gate id>.md` → `sheets/message-<gate id>.md`; answers written into a sheet file → `answer` lines only; JSON written for `ledger.mjs append` → `work/`; `state.yaml` gains `layout: 2`.

| Playbook | Today | Contract |
|---|---|---|
| bug-resolution, feature-development | `plan.md` (go-ahead sheet; also the size-L plan copied to `plan_dir`) | split: the sheet as printed → `sheets/go-ahead.md`; the plan without answers → `work/plan.md` |
| bug-resolution | `repro-sheet.md`, `handoff-sheet.md`, `ship/sheet.md` | `sheets/repro.md`, `sheets/handoff.md`, `sheets/ship.md` |
| bug-resolution | `context-map.md`, `diagnosis/` | `work/context-map.md`, `work/diagnosis/` |
| feature-development | `ship/sheet.md` | `sheets/ship.md` |
| feature-development | `design-inventory.md`, `impact-map.md`, `acceptance.md`, `design-review.md` | `work/…` |
| feature-development | G-SLICE answer (chat) | to check in slice 2: `sheets/slice-<n>.md` if it is a printed sheet |
| pr-feedback | `plan.md` (route or feedback sheet), `ship/sheet.md` (replies sheet) | `sheets/route.md` or `sheets/feedback.md`, `sheets/replies.md` |
| pr-feedback | no intake | `intake.md` (the PR as read); the raw reads stay in `evidence/` |
| pr-review | `review-sheet.md`, `message-G3.1.md` | `sheets/review.md` (one run per PR), `sheets/message-G3.1.md` |
| pr-review | no intake | `intake.md` (the PRs as read) |
| doc-audit | `findings-sheet.md`; no intake | `sheets/findings.md`; `intake.md` (the scope as read) |
| ticket-tester | `plan-sheet.md`, `final/sheet.md`, `final/ticket-comment.md` | `sheets/plan.md`, `sheets/final.md`, `ship/ticket-comment.md` |
| ticket-tester | `plan/test-plan.md`, `layout/`, `specs/` | `work/test-plan.md`, `work/layout/`, `work/specs/` |
| ticket-tester | `findings.md` | `F<n>` evidence lines with `evidence/F<n>.md` (D4) |

## Dependencies

- **Plan 011** (session engineering-os-83, in progress) edits `run-contract.md` §4, `run-lifecycle.md` (RUN-LIFE-06), the graders and `tools/run-state/{ledger,audit}.mjs`. Slices 2 to 4 start only after plan 011 is committed; slice 1 touches none of its files.
- **Plan 010** (session engineering-os-03): its slice 4 also edits `ledger.mjs` (G3, `session` on ledger lines). Slice 4 here agrees the order with that session; the cockpit reads `layout.mjs` and the gate `sheet` field once they exist (its own screens stay in plan 010).

## Out of scope

Moving run folders that already exist (only eval outputs and one legacy `state.md` run, which the cockpit marks as legacy); the doc-audit checker's output format; evidence file names; cockpit screens; plans 009 to 011.

## Log

- 2026-11-07: plan approved; slice 1: contract page `docs/prd/_shared/run-artifacts.md`, rows in `docs/prd/INDEX.md` and `docs/prd/_shared/README.md`, `ART` in `docs/standards/playbook-prd.md` §4. `node tools/prd/build.mjs --check`: 93 pages, 560 rules, 0 errors (confirmed). Deviation from the sheet: `run-contract.md` §4 moved from slice 1 to slice 2, because plan 011 is editing it.
- 2026-11-07: design review (fresh reader, review: 1/5): 3 High, 7 Medium, 3 Low; their cited lines checked (confirmed). Applied: a `layout: 2` marker so runs written before the contract stay valid (RUN-ART-01, -02); `learning-inbox.md`, gate messages and ledger JSON given a place; `sheet: <kind>` on the waiting gate line, the same value as `answer.sheet`, exception stops with no file; answers only in the ledger; the size-L plan split from the go-ahead sheet (`work/plan.md`); `ship/` holds payloads and commit messages too, `side_effect` names its `body`; RUN-ART-09 limited to what the owner is shown; subagent names free; early-exit `intake.md`; intake summary line; sheet-kind and ship-name lists left to the playbooks; interim gate-honesty lists in slice 2. Not applied: dropping the test of RUN-ART-12 (owner decision D5). Slice 1 done; next: slice 2 in a fresh session, after plan 011 is committed. The peer sessions were renamed after a restart, so the plan 010 and 011 sessions were not told; slice 2 starts by checking `ListAgents` and `git log` for both.
- 2026-11-07: session engineering-os-74 (plan 010 slice 4) is editing `tools/run-log/log.mjs` and `tools/run-state/ledger.mjs` (`tokens_by`, `session` stamped on ledger lines) and asked to be told before plan 012 edits `ledger.mjs`. Told: nothing before slice 2; the `sheet: <kind>`, `body` and `layout: 2` points sent for the cockpit.
- 2026-11-07: plan 011 committed (`d1b4415`, `770d2d8`, `85ba6de`); plan 010 slice 4 committed (`a9a9ccc`), so `ledger.mjs` and `log.mjs` are free. Its `append(run, kind, entry, { session })` stamps `session` on new lines; the cockpit already reads `sheet: <kind>` as `sheets/<kind>.md` and X-… stops as no file (reported by engineering-os-74, not checked here). Slices 2 to 4 are unblocked.
- 2026-11-07: the owner chose to run slices 2 to 4 in one session ("Siga em frente no plano até concluir", session engineering-os-e0), as plan 011 did; this Log is the handoff if the context is compacted. Slice 2 done: the shared agent text (`run-contract.md` §1, §2, §4 Layout and the `gate`/`answer`/`side_effect` rows, `state.yaml` `layout: 2`, `sheets.md`, `final-message.md`, `outward.md`, `workspace.md`, `merged-subject.md` §3 (route sheet kind), `dod.md` H-5, `ac-verify.md`, `review-brief.md`), bug-resolution, feature-development and pr-feedback (SKILL, assets, references, PRD `artifacts.md` and phase pages), `run-lifecycle.md`, the PRD standard row 8, and the eleven shelf-app graders. Two corrections to the contract found while migrating: the sheet file keeps its Answers line (the echo of RUN-GATE-06, which the label check reads), only the owner's words are ledger-only; `final-message.md` is written right after the close, so H-5 says so. Not changed: `docs/designs/` and `changes/` (history), `templates/run-state.md.tmpl` (the legacy `state.md` template). The interim `ledger.mjs` lists were skipped, because slice 4 replaces them in this same session. `node tools/prd/build.mjs --check`: 0 errors (confirmed).
- 2026-11-07: slice 3 done: pr-review (`intake.md` at step 4, `sheets/review.md`, `sheets/message-G3.1.md`; one run per PR, so the kind is `review`), doc-audit (`intake.md` at the scope line, `sheets/findings.md`), their PRD `artifacts.md`, the three doc-sample graders, and the ticket-tester PRD (`work/test-plan.md`, `work/specs/`, `work/layout/`, `sheets/plan.md`, `sheets/final.md`, `ship/ticket-comment.md`, findings as `F<n>` lines). Subagent file names stay as they are (RUN-ART-08 leaves them free). `docs/prd/ticket-tester/` is untracked work of another session (last written 15:03), so its migration is left in the working tree, not committed. PRD check: 0 errors (confirmed).
- 2026-11-07: slice 4 done (`3f36307`): `tools/run-state/layout.mjs` (core files, role entries, `work/`, `layout: 2`, a frozen list of pre-contract names that gate honesty still recognises), checked by `layout.test.mjs` against the PRD Layout block; `ledger.mjs validate` checks a `layout: 2` run's root entries, each waiting gate's `sheet` and each `side_effect` `body`; `audit.mjs` reports a closed `layout: 2` run without a core file. Tests written first (4 red, then green). Full suite once: 547 tests, 546 pass, 0 fail, 1 skipped (confirmed).
- 2026-11-07: final review over the plan's commits (fresh reader, review: 1/5): 1 High, 2 Medium, 5 Low, all applied. High: `sheets.md` let answer lines go into `work/plan.md`, which is copied to a repository; fixed and rechecked by search (no playbook text puts answers in the plan). Medium: plan B ship sheets are `sheets/ship-S<n>.md`; G-SLICE writes `sheets/slice-S<n>.md`. Low: the sync message and host-call scripts live in `work/`; JSON kept as a record may stay in `evidence/`; G-DOD never cites `final-message.md`; a sheet or body must be a non-empty file (test first); the template's `layout:` is tied to `LAYOUT_VERSION` by test. Run-state and install-skill tests: 111 pass, 0 fail; PRD check 0 errors (confirmed). Left: the cockpit reads `layout.mjs` (RUN-ART-12, plan 010's session). The ticket-tester PRD, with this plan's migration in it, was committed by another session in `2c427a7` (confirmed).
