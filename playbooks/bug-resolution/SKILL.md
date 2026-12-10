---
name: bug-resolution
description: >-
  Use when the owner hands over a reported defect, failed QA check, production error or regression to diagnose or fix: "faça o diagnóstico", "reproduza e corrija". Do not use when the ask is new behaviour (feature-development), a teammate's PR (pr-review) or comments on the owner's PR (pr-feedback).
compatibility: "Needs shell and git; a tracker connector, end-to-end browser tooling and a design source when the project binds them."
metadata:
  eos-kind: "playbook"
  eos-version: "0.13.0"
  eos-main-tier: "balanced"
  eos-maturity: "draft"
  eos-origin: "Plan 004 (2026-11-06): the owner's bug loop, reproduction first. Plans 020 and 2026-11-09/10 field runs (EFF-22, EFF-26, EFF-34): the noisy phases in subagents, exploring before writing specs. Plan 056: the ticket's items as the oracle. Plan 073: proof by verify.mjs. Plan 076: rewritten as an outcome contract, with a design bar it lacked. Plan 078: each fact once."
  eos-owner: "owner"
  eos-requires: ""
  eos-bindings: "tracker, pr_host, pr_api, pr, pr_base, repro, e2e, design, workspace, tests, test_cmd, lint_cmd, typecheck_cmd, full_suite, ac_verify, review"
  eos-profiles: "core"
  eos-review-by: "2027-05-06"
---

# bug-resolution

The run turns one reported defect into a reviewed fix the owner can ship; when the owner asks only for analysis ("don't change anything yet"), or another team owns the cause, it ends at a diagnosis the owner can act on (the go-ahead or handoff sheet). It reproduces before it diagnoses, because a test red at the base for the reported reason makes every later claim checkable and becomes the regression test, while a test written to confirm a suspected cause only tests the suspicion.

## Done when

Each item leaves its evidence in the run, and the named tool refuses the gate without it. A run that ends at a sheet (analysis only, handoff, the reproduction sheet, go-ahead item 1 C) holds items 1 and 2 and marks the rest not applicable, citing that gate. How each is run: the phase files of P1, P4 and P6.

1. **Reproduction**: a test red at `origin/<pr_base>` for the reported reason, performing every `PRE`, `STEP` and `OBS` item of `intake.md` as quoted, or the owner's answer on the reproduction sheet. `checks.mjs g1` (the ledger refuses a G1 pass without it, and a G2 pass with neither).
2. **Cause and attribution**, each labelled confirmed or probable with its evidence, approved on the go-ahead or handoff sheet.
3. **P-AC**: every acceptance criterion of the ticket, comments included (AC-1 its expected behaviour, and each `AC-n` of the intake), maps to a test green at the shipping SHA or to the owner's recorded manual check; a row still pending is named on the ship sheet and leaves this unmet. `checks.mjs ac`.
4. **P-DESIGN**: when the symptom or the fix shows in a user-facing UI, the touched screens match the design source by values, on the bound frames, at the states and breakpoints those frames show, through a parity spec the project's e2e runner runs green at the shipping SHA (`shared/design-parity.md`). The source is the one the ticket links or the `design` binding names, else a known good commit for a visual regression; with none, the go-ahead says "no design source" and the owner decides. A bug with no user-facing UI has no design bar (`User-facing UI: no`). `checks.mjs design`.
5. **P-REGRESSION**: the regression test red at the base and N of N green at HEAD; at the shipping HEAD, the related tests, lint, types, build and the touched flows' e2e green or failing only as the baseline does, the full suite once against the baseline, and an independent review of the diff that ships with no Critical or High open. Graded by `checks.mjs g4` over the block `verify.mjs` writes (the ledger refuses a G4 pass otherwise) and `checks.mjs review`. A check not run is named on the ship sheet, not green.

**The gate.** G4 passes only with `checks.mjs g4 <run>` and `checks.mjs proof <run>` both clean (the append of the gate line runs both, contract §4 Calls), or with what the owner decides on the ship sheet left open as the G4 line of `references/phases/p6-verify.md` says.

## Hard limits

- No commit, tracked-file change or tracker write before the go-ahead answer ([R-SCOPE-01]): until then the reproduction is an untracked file of a detached tree. Prose; the main-checkout check of step 5 (`references/phases/p0-start.md`, read at P0) shows it at each hand-back. The Kit retro's commit to a Vault kit at Finish is the exception (`e2e-kit/references/retro.md`).
- No push, PR or ticket comment without that item's own answer, at the ship sheet or the handoff sheet ([R-OUT-01]): `checks.mjs outward` before each action and `ledger.mjs validate` on its `side_effect` line. Transitioning the ticket, merging and deploying are not this playbook's: the [R-OUT-01] `ask` rules prompt for a shell `gh pr merge` and for tracker writes (`tools/hooks/install-hooks.mjs` and the user-level rules, `rules/index.md`); a host call from a Node script and a deploy are held by prose only.
- Only the approved files, and no safety net without the owner's explicit yes ([R-SCOPE-03], [R-SAFE-01]): `checks.mjs files` before each commit; go-ahead item 5.
- [R-GIT-01] and [R-OPS-01], the reproduction and fix trees included: held by `tools/hooks/guard.mjs`.
- Identities by env-var name only, no secret in a record or body ([R-ACCT-01]): `ledger.mjs` refuses credential-shaped values; `checks.mjs render` before a body is shown.
- A security defect's exploit detail (payload, working steps against a deployed environment, identities and records reached) stays in `work/diagnosis/` and `evidence/repro/`; bodies name the area, the fix and the test only. Prose; go-ahead item 6.

## Gotchas

- A red on a selector, a login the test cannot drive, a timeout before the symptom or the environment is a broken test, not a reproduction: read the failing assertion from the runner's own output, not a summary (`references/reproduction.md` §4; plan 056).
- A credential the app rejects is no broken test, since no attempt fixes it: stop at the first rejection and ask ([R-ASK-01]; 2026-11-09).
- An input copied from the ticket's own capture (its pasted payload, its screenshot of a null field) makes the red circular, so the attribution stays probable as `references/diagnosis.md` §3 says (plan 056).
- A forced condition (interception, a mocked response, a fault switch) proves G1 only for a `PRE` item that reports it; elsewhere it serves the diagnosis. `checks.mjs g1` refuses it (plan 056).
- A guessed role, tenant or record hides the defect and reads as "cannot reproduce": confirm each default before saying so (`references/reproduction.md` §5, read at step 9).
- An intermittent bug, red k of N at the base: the default rerun count proves little against a low rate, so propose a higher one, or a test that forces the race, on the go-ahead with its reason (plan 076, decision 7).

## Stops

- **Go-ahead (G2):** the reproduction, the diagnosis, the fix map with callers and risks, each criterion's proof, the design source, the depth proposed with its reason, the estimate. A criterion that differs from the design is item 8 (`shared/design-parity.md` §1). An analysis-only request ends here; "don't change anything" forbids tracked changes, not the untracked reproduction.
- **Ship (G5):** the proof bars' verdict, review N/M, then each outward action on its own answer; a push and PR asked for in the go-ahead's answer run as `shared/sheets.md` §5a says, and `--hyper` as `shared/hyper.md` says (read at step 6 when asked).
- Ask at once ([R-ASK-01]) when an exit of `shared/exceptions.md` fires (read it then), and when an input only the owner can give is missing or rejected (an identity, a `PRE` the run's access cannot meet, an unclear `STEP`): the pre-flight question G-PRE, before any test is written, because a wrong role or base found after the work costs the whole run (plan 056); when a spec does not perform a ticket item as written (the fidelity question); when no reproduction runs (the reproduction sheet, G-REPRO), because a diagnosis without one is an inference; when another team owns the cause (the handoff sheet, G-HANDOFF).
- **Routes:** ask at once when the fix would change a contract between repositories or a data model, recommending the diagnosis as a size-L delivery ([R-DEL-05]) and Finish. A second defect goes on the sheet's "Other findings", not into this fix ([R-DEL-03]).

## Phases

Step numbers are the ledger's IDs (`S<n>`), not an order: the order follows what each step's evidence needs (step 7 runs after step 8's pre-flight). `node "$EOS_CORE/tools/playbooks/phase.mjs" bug-resolution <P0 to P7 or Finish>` prints a phase's last column in one call, with its first command. "Contract §n" is a section of `shared/run-contract.md`; a bare path (`intake.md`, `evidence/`, `work/`) is under `<run>`.

| Phase | What it produces | Gate | Read on entry |
|---|---|---|---|
| P0 Start | project, run state, bindings, intake, read-only footing, scope line | none | read at entry: `references/phases/p0-start.md` (start), `shared/run-contract.md §intro`, `shared/run-contract.md §1`, `shared/run-contract.md §2`, `shared/run-contract.md §4`, `shared/run-contract.md §6`, `shared/run-contract.md §Before the first sheet`, `shared/estimating.md`; `shared/run-contract.md §1a` only when the request names several subjects, `shared/run-contract.md §2d` only when a binding is missing, `shared/run-contract.md §4e` only when the run folder, its name or its recorded actor is in question |
| P1 Reproduce first | the pre-flight of owner inputs; the red reproduction test | G-PRE human, only when an input is missing; G1 evidence, or G-REPRO human when it cannot run | read at entry: `references/phases/p1-reproduce.md` (its first section; the reproducer reads steps 7 and 9), `shared/knowledge.md`, `shared/subagents.md` (the reproducer reads `assets/investigate-brief.md`, rendered by the tool); the sheet files of P3 only when G-PRE or G-REPRO fires |
| P2 Diagnose | the cause from discriminating checks, attribution, the design reference, the fix options with their callers | G-HANDOFF human, only when another team owns the cause | read at entry: `references/phases/p2-diagnose.md` (the investigator reads `assets/diagnose-brief.md`, rendered by the tool) |
| P3 Map the fixes | the go-ahead sheet | G2 human (hyper mode: the standing answer, unless a stop of step 15 holds) | read at entry: `references/phases/p3-go-ahead.md`, `shared/sheets.md`, `shared/run-contract.md §6a`, `references/messages.md`, `assets/go-ahead.md`, `shared/ac-verify.md §1`, `shared/design-parity.md §5` |
| P4 Fix | the regression test red then green; the smallest change; related checks | none | read at entry: `references/phases/p4-fix.md` (its first section; the subagent reads the steps and `assets/fix-brief.md`, rendered by the tool); `shared/workspace.md` only when the main thread makes the fix tree |
| P5 Review | [R-REV-01] over the fix diff, with the reproduction evidence | review N/5 | read at entry: `references/phases/p5-review.md`, `shared/review-brief.md §1` (the reviewer reads its §2, rendered by the tool) |
| P6 Final verification | every proof bar at the HEAD that ships | G4 evidence | read at entry: `references/phases/p6-verify.md` (the subagent reads `shared/ac-verify.md` and `shared/design-parity.md`) |
| P7 Ship | the ship sheet and the outward items the owner answers | G5 human | read at entry: `references/phases/p7-ship.md`, `assets/ship.md`, `assets/ticket-comment.md`, `shared/outward.md` |
| Finish | cleanup, report, closed state | G-DOD, G-LEARN | read at entry: `references/phases/finish.md`, `shared/dod.md §1`, `shared/dod.md §2`, `shared/dod.md §4`, `shared/dod.md §5` (the closer reads `shared/closer-brief.md`, rendered by the tool, `shared/dod.md §3`, `assets/closing.md` and `shared/final-message.md`); `shared/dod.md §3` only when no closer ran, `assets/closing.md` only when no closer ran |

## S0 Start

0. **Read** `references/phases/p0-start.md` and the contract parts, as `phase.mjs` prints them.
1. **Project** per contract §1.
2. **Run state** per contract §4.
3. **Bindings**; each default taken goes on the go-ahead's Defaults line, `E-S3`.
4. **Intake** to `intake.md`.
5. **Read-only footing** in `E-S5`.
6. **Scope line**, with the estimate in `E-S6`.

## P1 Reproduce first (G1, or G-REPRO)

7. **Context map** in `work/context-map.md`.
8. **Environment and pre-flight** (G-PRE).
9. **Reproduction test** at the base.
10. **Record G1**.
11. **Reproduction sheet**, only when G1 fails (G-REPRO).

## P2 Diagnose

12. **Candidate causes**.
13. **Discriminating checks**.
14. **Attribute**; another team's defect goes to the handoff sheet (G-HANDOFF).

## P3 Map the fixes (G2)

15. **Go-ahead sheet**.

## P4 Fix

16. **Fix branch** and the baseline.
17. **Regression test, then the fix**.
18. **Related checks**.

## P5 Review

19. **Review**.

## P6 Final verification (G4)

20. **Final verification** at HEAD.

## P7 Ship (G5)

21. **Ship sheet**.
22. **Outward actions**, each on its own answer.

## Finish

23. **Finish**: processes, trees, G-DOD, report, G-LEARN, closed state.

## On demand

`references/reproduction.md`, `references/diagnosis.md`, `references/evidence-records.md` and `references/example-go-ahead.md` (only when a go-ahead line is unclear), each read at the step that names it; `references/messages.md` before the first sheet, stop or final message; `shared/exceptions.md` when an exit fires.
