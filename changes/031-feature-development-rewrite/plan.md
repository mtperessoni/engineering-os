# Plan 031: feature-development becomes a light, autonomous skill

Status: approved 2026-11-08 ("Siga em frente", on the decision sheet: 1A, 2A, 3A, 4A, 5A). Slices 1 and 2 committed; review done; the eval is the item left.
Size: L (about 40 files). The design was reviewed by the owner on the decision sheet; no independent design review ran.

## Why

An audit of the skill before its first use found the problems already measured on bug-resolution (plan 020) and pr-feedback (commit 66814e2): 15.9k tokens read at the start and about 30k before the first gate, every heavy step in the main thread, the proof run twice, a loop between review and verification, and none of the earlier fixes applied. The label check also fails on the skill's own go-ahead template.

The owner then restated what the skill is for.

## The rule, today vs proposed (R-DEL-06)

| Phase | Today | Proposed |
|---|---|---|
| Read | Ticket, comments, done check | The same; only `updated` is read again before shipping |
| Map | Impact map and acceptance rows in the main thread | One read-only subagent maps impact, callers (regression risk), open questions and what the tests need |
| Plan | Go-ahead with slices, PR plan and design rows | One complete plan: what changes per AC, questions, risks, regressions, how each AC is tested. Always stops |
| Build | An e2e spec red before the code, per slice | Code with unit and integration tests written first; related checks only |
| Review | Up to 5 rounds; any fix asks for another | Up to 3 rounds; stops at the first with no Critical or High |
| Validate | none | Shows diff, review and plan items; waits for the owner's ok to start the tests |
| Tests | AC-V, review, verification again, suite | Unit and integration, then e2e (the whole API for a backend, Playwright for a UI), then the full suite once |
| Ship | One answer per item, label check | One sheet with a group line; nothing leaves before the answer |

Standing rules from the owner: the skill runs as autonomously as it can, and when something blocks it or is in doubt it asks instead of taking a random path; it never assumes what is not confirmed.

## Decisions (owner, 2026-11-08)

1. Always stop at the plan, so everything to be done is confirmed.
2. A backend's test phase runs against the real API plus the repository's automated tests.
3. E2e specs are written only in the test phase, with no red run; unit and integration stay test-first.
4. A fix found in the test phase returns to review only when it touches auth, permissions or data writes, or exceeds 150 changed lines outside tests.
5. A light run: plan, `state.yaml` and a ledger of gates, answers, side effects, review and processes. Labels stay, with no evidence IDs or label check. An extra file does not reopen the plan; it is shown at validation. Another repository or a changed AC stops the run.
6. Taken with "siga em frente": e2e covers the ticket's ACs, with states and adjacent flows only when the plan names a risk; internal slices, G-SLICE and one PR per slice go away; design becomes plan items checked in the test phase; commits on `main`, no push; the eval runs only after the rewrite, because the old flow is being removed and is no comparison.

## Slices

**Slice 1, about 120 min:** the new skill, its test, the clauses in R-TEST-01, R-REV-01 and R-SCOPE-01, the install list, the review brief, the KPI gate list, the eval rewritten and run.

**Slice 2, about 75 min:** the PRD reduced, `docs/standards/playbook-authoring/efficiency.md`, the budget test over every skill with the debt frozen, the label check's digit defect, the run-record rules moved to the contract, the mentions in `_shared/`, memory and inbox.

## Done when

1. The skill's body is at most 4k tokens, the load up to the plan at most 8k, and the budget test covers every skill.
2. The eval `feature-title-search`, with graders of the new flow, passes, and its tokens are recorded as the baseline.
3. `prd build --check`, the cockpit tests and the doc audit pass, and the skill installs with no drift.
4. The standard is written and the memory saved, and a test proves that a skill with no declared reads fails.

## Out of scope

Auditing pr-review, ticket-tester and doc-audit (recorded as debt, one delivery each); the harness base context (plan 020 phase 3); pushing.

## Log

- 2026-11-08 Slice 1 committed as `5e7029d`, installed by the post-commit hook. Start load 3.3k tokens (was 15.9k), by the budget test. A replay of the skill's ledger lines on a synthetic run validated at every gate, except one sample line of the replay itself with a short SHA; that gap put the target formats on the skill. The eval is not run: the permission classifier denied a nested `claude -p` with broad tools, so it waits on the owner.
- 2026-11-08 Slice 2: efficiency standard, budget test over every skill with the debt list, run contract 4b, label check digit defect, PRD one page, `_shared` mentions, memory and inbox.
- 2026-11-08 Review 1/5 over the delivery: 2 High reported, 1 held. G-VALIDATE never got its `answer` and `pass`, so a lost session would resume at the sheet: fixed. The second, that the budget clock runs through the wait, was refuted by a run of `budget()`: 40 minutes before and after a 3-hour wait. Fixed with it: resume reads `review` lines, a round outside Review counts in the 3 and asks when none is left, the full suite runs again after the last product-code fix, the test subagent records its servers, the closing message repeats Done when, ticket-tester reads `sheets/plan.md`, and R-AGT-01 names the test subagent, a clause the review found missing and the sheet did not list. Left as recorded debt: six lessons of the standard are held only by review, and 7 of 9 skills are on the debt list.
- 2026-11-08 Review 2/5 over that fix: no Critical or High; three Medium fixed (the way out after a change asked at validation, the pid in the heredoc, `process` lines on resume). R-TEST-02 still says once per delivery while the test phase may run the suite a second time after a product-code fix: for the owner to word.
- 2026-11-08 Eval not run, so done item 2 is open. A subagent cannot start it: the installed skill is `draft`, so it carries `disable-model-invocation`, and the Skill tool refuses it and forbids following it by other means. A nested `claude -p` was denied earlier. It runs as a turn the owner types, in the prepared copy; the copy resolves to project `fixture`.
