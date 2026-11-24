---
name: bug-resolution
description: >-
  Use when the owner hands over a reported defect to reproduce, diagnose or fix: a ticket key or tracker URL (ABC-123), a QA comment, a pasted production error or alert, or a regression after a merge. Typical asks: "faça o diagnóstico do problema" followed by a ticket URL, "tente reproduzir com testes e2e e valide comigo, não precisa implementar", "help me diagnose, don't change anything yet: is it the UI, the BFF or the service?", "esse último PR quebrou os estilos, mapeie e corrija", "crie testes e2e para reproduzir, depois corrija com testes". It writes a failing reproduction test first (e2e, or a forced API failure), diagnoses from it, and stops for the owner before any edit (go-ahead or handoff sheet) and before any push, PR or ticket comment (ship sheet). Do not use when the ask is new behaviour (feature-development), a teammate's PR (pr-review), or review comments on the owner's own PR, "address the comments" with a PR URL (pr-feedback).
compatibility: "Needs shell and git; a tracker connector and end-to-end browser tooling when the project binds them."
metadata:
  eos-kind: "playbook"
  eos-version: "0.10.0"
  eos-maturity: "draft"
  eos-origin: "Plan 004, 2026-11-06: the owner's bug loop made explicit as reproduction first (a red test at the base before any cause is named), then diagnosis, a map of fixes, the fix, review, and a final all-green verification. Plan 020, 2026-11-07: this file became an index with one file per phase, the reproduction and diagnosis moved into one subagent, and ledger lines ride on the command that finishes their step, after a field run spent 41M tokens mostly re-reading its own context. 2026-11-09: an attempt ceiling, exploring before writing, interception for missing data, a warm stack, no full suite for a small fix and restricted agent types, after three audited runs spent most of their time writing specs blind, hunting data and waiting for a suite that found nothing. 2026-11-10: the fix, its review fixes and the final checks moved into one fix subagent on the balanced tier, with the investigation kept deep, after the runs of 2026-11-09 spent most of their cost on Opus re-reading 250k to 330k of main context in those phases (a pilot, EFF-34). Earlier: pilot iteration 1 of plan 002."
  eos-owner: "owner"
  eos-requires: ""
  eos-bindings: "tracker, pr_host, pr_api, pr, pr_base, repro, e2e, workspace, tests, test_cmd, lint_cmd, typecheck_cmd, full_suite, ac_verify, review"
  eos-profiles: "core"
  eos-review-by: "2027-05-06"
---

# bug-resolution

One reported defect, from the ticket to a reviewed fix the owner ships. The order is fixed, because each phase feeds the next with evidence instead of opinion. Each phase's steps are in its own file, read when the phase starts and not before; the last column is what the main thread reads on entry (the investigation subagent reads its own files).

| Phase | What it produces | Gate | Read on entry |
|---|---|---|---|
| P0 Start | project, run state, bindings, intake, read-only footing, scope line | none | read at entry: `references/phases/p0-start.md` (start), `shared/run-contract.md §1` (start), `shared/run-contract.md`, `shared/estimating.md` |
| P1 Reproduce first | the pre-flight of owner inputs; a test in the `repro` folder that fails at the base for the reported reason, written by the investigation subagent | G-PRE human, only when an input is missing; G1 evidence, or G-REPRO human when it cannot run | read at entry: `references/phases/p1-reproduce.md`, `shared/knowledge.md`, `assets/investigate-brief.md`; the sheet files of P3 only when G-PRE or G-REPRO fires |
| P2 Diagnose | candidates from the red test's evidence, discriminating checks, attribution, the options with the recommended one's callers and edit points (same subagent) | G-HANDOFF human, only when another team owns the cause | none: the main thread reads the subagent's report and records |
| P3 Map the fixes | the go-ahead sheet: cause, callers and risks, fix options, edit points, the regression test, estimate | G2 human (hyper mode: the standing answer, unless a stop of step 15 holds) | read at entry: `references/phases/p3-go-ahead.md`, `shared/sheets.md`, `references/messages.md`, `assets/go-ahead.md`, `shared/ac-verify.md §1` |
| P4 Fix | the reproduction promoted to a regression test, red then green; the smallest change; related checks, written by the fix subagent | none | read at entry: `references/phases/p4-fix.md` (its first section; the subagent reads the steps), `assets/fix-brief.md`; `shared/workspace.md` only when the main thread makes the fix tree |
| P5 Review | [R-REV-01] over the fix diff, with the reproduction evidence; each fix by the same subagent, continued | review N/5 | read at entry: `references/phases/p5-review.md`, `shared/review-brief.md` |
| P6 Final verification | after the last review fix: every check green at HEAD (same subagent; the full suite is the main thread's) | G4 evidence | read at entry: `references/phases/p6-verify.md` (the subagent reads `shared/ac-verify.md`) |
| P7 Ship | the ship sheet and the outward items the owner answers | G5 human | read at entry: `references/phases/p7-ship.md`, `assets/ship.md`, `assets/ticket-comment.md`, `shared/outward.md` |
| Finish | cleanup, report, closed state | G-DOD, G-LEARN | read at entry: `references/phases/finish.md`, `shared/dod.md`, `assets/closing.md` |

The owner decides at every human gate, and nothing skips one, except under hyper mode.

Load a phase's files with one call, in the same call as the phase's first command: `node "$EOS_CORE/tools/playbooks/phase.mjs" bug-resolution <P0 to P7 or Finish>` prints what the last column lists, in order, so do not read those files one by one. Files read only on a branch stay lazy.

**Hyper mode** (`shared/hyper.md`, read at step 6 when the request asks for it): its gates pass as that file's §5 says.

Before G2 nothing tracked changes in any repository ([R-SCOPE-01]): the reproduction test is an untracked or ignored file of a detached tree. Every outward action waits for its own answer ([R-OUT-01]), except the push and PR of hyper mode. Rules are cited by ID, never restated.

"Contract §n" is a section of `shared/run-contract.md`. Every bare path (`intake.md`, `evidence/`, `sheets/go-ahead.md`, `work/`, ...) is under `<run>`, laid out as contract §4 (Layout) says. Step IDs in the ledger are `S<n>` with the numbers below; evidence IDs follow contract §4 (`E-S8`, `E-S13-2`, `E-G1`). A step that writes a record (a file under `evidence/`, `intake.md`, `work/context-map.md`) appends its `evidence` line `E-S<n>` with it; the templates cite only those IDs and gate IDs. A gate ID cited as `E-G<id>` names that gate's own line (contract §5), and the gate line's `evidence` field names the records it rests on, never its own ID. A cited evidence file holds the output the claim rests on (the fetch, the search, the command and its result): an empty file is no evidence. Every worktree this run makes (steps 9, 14, 16, 19) gets, at once, its `step` line saying `made: this run` (contract §2a step 4) and its `evidence` line with the path and SHA (`E-S9-1`, `E-S16-1`, ...), so Finish can list it, kept until the merge; a worktree the subagent made gets them when it returns.

## Run records

Contract §4b: ledger lines ride on the command that finishes their step, never inline JSON, SHAs from git, and background work is waited on in the same turn. Read it at step 2. Exploration: the main thread reads maps, returns and records and opens code only to check one pointer a sheet relies on, by range; the investigation subagent owns the map, the callers and the edit points (`shared/operational-efficiency.md`, read when a step explores, maps, plans, briefs, edits or checks).

**Never** (the rule's enforcer is its `rules/index.md` row; a check named here adds to it):
- commit, change a tracked file or write to the tracker before the G2 answer ([R-SCOPE-01]);
- push, open a PR or comment on the ticket before that item's own answer (at G5, or at G-HANDOFF for the handoff comment) ([R-OUT-01]); transition the ticket, merge or deploy at all (this playbook's own, step 22);
- edit unapproved files ([R-SCOPE-03] · `checks.mjs files`);
- do what [R-GIT-01] and [R-OPS-01] forbid;
- change a safety net without the owner's explicit yes ([R-SAFE-01]).

**Done means:** G-DOD passes over DOD-1 to DOD-11 of `assets/closing.md` (step 23).

**Owner supplies:** the ticket or symptom, the access the bindings name, and the answers at G-PRE (only when an input is missing), G2 (go-ahead; in hyper mode only when a stop of step 15 holds), G-REPRO (only when no reproduction runs), G-HANDOFF (only when another team owns the cause) and G5 (ship).

## S0 Start

0. Read `references/phases/p0-start.md`; it says which contract section to read at which step.
1. **Project** per contract §1.
2. **Run state** per contract §4 (create or resume).
3. **Bindings** into `intake.md`.
4. **Intake** to `intake.md`.
5. **Read-only footing** in `E-S5`.
6. **Scope line**, with the estimate in `E-S6`.

## P1 Reproduce first (G1, or G-REPRO)

Read `references/phases/p1-reproduce.md` at step 7. Step 8 runs here; steps 7 and 9 to 14 run in one investigation subagent briefed from `assets/investigate-brief.md`, which reads `references/reproduction.md` at step 9, `references/evidence-records.md` at step 10 and `references/diagnosis.md` at step 12.

7. **Context map** in `work/context-map.md` (subagent, its first output).
8. **Environment and pre-flight** in `evidence/E-S8.md` and `evidence/E-S8-preflight.md` (G-PRE).
9. **Reproduction test** at the base (subagent).
10. **Record G1** in `evidence/G1.md` (subagent writes; the main thread runs the fidelity judge from `assets/fidelity-judge-brief.md` and evaluates; `checks.mjs g1` must pass).
11. **Reproduction sheet**, only when G1 fails (G-REPRO).

## P2 Diagnose

Read `references/phases/p2-diagnose.md` when step 12 starts; its steps run in the same subagent.

12. **Candidate causes** in `work/diagnosis/hypotheses.md`.
13. **Discriminating checks** in rounds.
14. **Attribute**; another team's defect goes to the handoff sheet (G-HANDOFF).

## P3 Map the fixes (G2)

15. **Go-ahead sheet**, callers and risks first, from `work/diagnosis/options.md` (`references/phases/p3-go-ahead.md`; read `references/example-go-ahead.md` only when a template line is unclear).

## P4 Fix

Read `references/phases/p4-fix.md` when step 16 starts. Steps 16 to 18, the review fixes of step 19 and step 20 run in one fix subagent briefed from `assets/fix-brief.md` and continued between rounds; the main thread dispatches, appends its lines, runs the review and the full suite, and decides G4.

16. **Fix branch**, approved files and the baseline.
17. **Regression test, then the fix**.
18. **Related checks**.

## P5 Review

19. **Review** (`references/phases/p5-review.md`).

## P6 Final verification (G4)

20. **Final verification** at HEAD (`references/phases/p6-verify.md`).

## P7 Ship (G5)

Read `references/phases/p7-ship.md` when step 21 starts.

21. **Ship sheet**.
22. **Outward actions**, each on its own answer.

## Finish

23. **Finish** (`references/phases/finish.md`): processes, trees, G-DOD, report, G-LEARN, closed state.

## Owner messages

Every message that hands control back follows `references/messages.md` (read it with `shared/sheets.md` before the first sheet, stop or final message).

## Progress line

Contract §6, with the ticket key (or the slug) as subject: first at step 6, then at the points and once per message as §6 says ([R-PROG-01]). Reaching `stop_at_min` is `X-BUDGET`.

## Exits

The standard exits are in `shared/exceptions.md` (X-INFO after the go-ahead, X-DEP, X-SCOPE, X-REPEAT, X-BUDGET, X-ENV, X-BLOCKED); read it when one fires. This playbook adds:
- **No reproduction can run**: step 11, the reproduction sheet. The run never diagnoses past it without the owner's answer.
- **Another team's defect**: step 14, the handoff sheet, with the red reproduction as proof.
- **Contract or data-model fix** (the fix changes a contract between repositories or a data model): this playbook has no route L. Stop before the sheet's choices, report the diagnosis as a size-L delivery ([R-DEL-05]) and go to Finish.
- **Security defect** (an exposed secret or personal data, an authorization bypass, an injection): the exploit detail (payload, working steps against a deployed environment, identities and records reached) stays in `work/diagnosis/` and `evidence/repro/`; go-ahead item 6 has the owner name who sees it. PR bodies and the ticket comment name the area, the fix and the test only.
- **Fix larger than planned, or a second defect**: `X-SCOPE`. A second defect noticed during the diagnosis goes on the sheet's "Other findings" line, never into this fix ([R-DEL-03]).
