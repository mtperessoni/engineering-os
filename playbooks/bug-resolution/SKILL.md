---
name: bug-resolution
description: >-
  Use when the owner hands over a reported defect to reproduce, diagnose or fix: a ticket key or tracker URL (ABC-123), a QA comment, a pasted production error or alert, or a regression after a merge. Typical asks: "faça o diagnóstico do problema" followed by a ticket URL, "tente reproduzir com testes e2e e valide comigo, não precisa implementar", "help me diagnose, don't change anything yet: is it the UI, the BFF or the service?", "esse último PR quebrou os estilos, mapeie e corrija", "crie testes e2e para reproduzir, depois corrija com testes". It writes a failing reproduction test first (e2e, or a forced API failure), diagnoses from it, and stops for the owner before any edit (go-ahead or handoff sheet) and before any push, PR or ticket comment (ship sheet). Do not use when the ask is new behaviour (feature-development), a teammate's PR (pr-review), or review comments on the owner's own PR, "address the comments" with a PR URL (pr-feedback).
compatibility: "Needs shell and git; a tracker connector, end-to-end browser tooling and a design source when the project binds them."
metadata:
  eos-kind: "playbook"
  eos-version: "0.13.0"
  eos-main-tier: "balanced"
  eos-maturity: "draft"
  eos-origin: "Plan 004 (2026-11-06): the owner's bug loop, reproduction first. Plans 020 and 2026-11-09/10 field runs (EFF-22, EFF-26, EFF-34): the noisy phases in subagents, exploring before writing specs. Plan 056: the ticket's items as the oracle. Plan 073: proof by verify.mjs. Plan 076: rewritten as an outcome contract, with a design bar it lacked."
  eos-owner: "owner"
  eos-requires: ""
  eos-bindings: "tracker, pr_host, pr_api, pr, pr_base, repro, e2e, design, workspace, tests, test_cmd, lint_cmd, typecheck_cmd, full_suite, ac_verify, review"
  eos-profiles: "core"
  eos-review-by: "2027-05-06"
---

# bug-resolution

The run turns one reported defect into a reviewed fix the owner can ship; when the owner asks only for analysis ("don't change anything yet"), or another team owns the cause, it ends at a diagnosis the owner can act on (the go-ahead or handoff sheet). It reproduces before it diagnoses, because a test red at the base for the reported reason makes every later claim checkable and becomes the regression test, while a test written to confirm a suspected cause only tests the suspicion.

## Done when

Each item leaves its evidence in the run, and the named tool refuses the gate without it. A run that ends at a sheet (analysis only, handoff, the reproduction sheet, go-ahead item 1 C) holds items 1 and 2 and marks the rest not applicable, citing that gate.

1. **Reproduction**: a test red at `origin/<pr_base>` for the reported reason, performing every `PRE`, `STEP` and `OBS` item of `intake.md` as quoted, or the owner's answer on the reproduction sheet. `checks.mjs g1` (the ledger refuses a G1 pass without it, and a G2 pass with neither).
2. **Cause and attribution**, each labelled confirmed or probable with its evidence, approved on the go-ahead or handoff sheet (the gate's answer lines).
3. **P-AC**: every acceptance criterion of the ticket, comments included (AC-1 its expected behaviour, and each `AC-n` of the intake), maps through `verification/ac-matrix.md` to a test `verify.mjs` stamped green at the shipping SHA, or to the owner's recorded manual check; a row still pending is an item on the ship sheet and leaves this unmet. `checks.mjs ac`.
4. **P-DESIGN**: when the symptom or the fix shows in a user-facing UI, the touched screens, in the states and at the breakpoints the design draws or a criterion names, match the design source by values, through a parity spec the project's e2e runner executes at the shipping SHA (`shared/design-parity.md`). The source is the one the ticket links or the `design` binding names, else a known good commit for a visual regression; with none, the go-ahead says "no design source" and the owner decides. A bug with no user-facing UI has no design bar (`User-facing UI: no`). `checks.mjs design`.
5. **P-REGRESSION**: the regression test red at the base and N of N green at HEAD; the related tests, lint, types and build at that HEAD with every failure in the baseline; the touched flows' e2e green; the full suite once at the shipping HEAD against the baseline; an independent review of the diff that ships with no open Critical or High. `verify.mjs checks` and `verify.mjs suite` write the block, `checks.mjs g4` grades it (the ledger refuses a G4 pass otherwise), `checks.mjs review` checks the review read that HEAD. A check not run is a default the ship sheet names, never green.

G4 needs `checks.mjs g4 <run>` and `checks.mjs proof <run>` (the verify block, `ac`, `design` and `review` together) both clean, or the gate line's `repro_open` naming what the owner decides on the ship sheet. The ledger refuses a G4 pass while either fails, unless the line carries `repro_open` or `open` naming what stays unmet; they cover the reproduction, unmet criteria and design rows only, never another red check or a missing review.

## Hard limits

- No commit, tracked-file change or tracker write before the go-ahead answer ([R-SCOPE-01]): until then the reproduction is an untracked file of a detached tree. Prose; the main-checkout check of step 5 (`references/phases/p0-start.md`, read at P0) shows it at each hand-back. The Kit retro's commit to a Vault kit at Finish is the exception (`e2e-kit/references/retro.md`).
- No push, PR or ticket comment without that item's own answer, at the ship sheet or the handoff sheet ([R-OUT-01]): `checks.mjs outward` before each action and `ledger.mjs validate` on its `side_effect` line. Never transition the ticket, merge or deploy: prose only.
- Only the approved files, and no safety net without the owner's explicit yes ([R-SCOPE-03], [R-SAFE-01]): `checks.mjs files` before each commit; go-ahead item 5.
- No `stash`, `reset`, `checkout`, `restore` or amend in a shared tree, no kill by image name ([R-GIT-01], [R-OPS-01]): the `guard.mjs` hook (`tools/hooks/install-hooks.mjs`).
- Identities by env-var name only, no secret in a record or body ([R-ACCT-01]): `ledger.mjs` refuses credential-shaped values; `checks.mjs render` before a body is shown.
- A security defect's exploit detail (payload, working steps against a deployed environment, identities and records reached) stays in `work/diagnosis/` and `evidence/repro/`; bodies name the area, the fix and the test only. Prose; go-ahead item 6.

## Gotchas

- A red on a selector, a login the test cannot drive, a timeout before the symptom or the environment is a broken test, not a reproduction: read the failing assertion from the runner's own output, never a summary (`references/reproduction.md` §4; plan 056).
- A credential the app rejects is no broken test, since no attempt fixes it: stop at the first rejection and ask ([R-ASK-01]; 2026-11-09).
- An input copied from the ticket's own capture (its pasted payload, its screenshot of a null field) makes the red circular: it shows how the code reacts to that input, not that the base produces it, so the attribution stays probable until a check of this run discriminates (plan 056).
- A forced condition (interception, a mocked response, a fault switch) proves G1 only for a `PRE` item that reports it; elsewhere it serves the diagnosis. `checks.mjs g1` refuses it (plan 056).
- A guessed role, tenant or record hides the defect and reads as "cannot reproduce": confirm each default before saying so (`references/reproduction.md` §5, read at step 9).
- Specs written blind cost most of three audited runs' time: reach the screen live in the browser tool first, see the symptom, take locators from the code it prints, then write the spec (EFF-26).
- A git-ignored `repro` folder hides from `git status --porcelain`: clear it with `--ignored` before the baseline, or its red enters the baseline (step 16, `references/phases/p4-fix.md`, read at P4).
- Intercepting the response of the server the fix changes proves nothing about the fix: intercept only to prove how a screen handles a response (step 20, `references/phases/p6-verify.md`, read at P6).
- What a bug fix breaks is most often a caller outside the reproduced flow: list each caller of what the fix changes before choosing an option (step 15, `references/phases/p3-go-ahead.md`, read at P3).
- Every difference between a criterion and the design (copy, or a size, colour, spacing, state or layout a criterion names) is a go-ahead item 8 showing both sides (the criterion's value, the design's value, its frame link or capture path), "owner decides", no recommendation: "exactly like the design" never settles it and an "ok" does not take it (`shared/design-parity.md` §1, `shared/sheets.md` §5a). One found after the go-ahead stops the run and is asked at once, not left for the ship sheet (plan 061; plan 076's eval; plan 077).
- An intermittent bug, red k of N at the base: the default rerun count proves little against a low rate, so propose a higher one, or a test that forces the race, on the go-ahead with its reason (plan 076, decision 7).

## Stops

- **Go-ahead (G2):** the reproduction, the diagnosis, the fix map with callers and risks, each criterion's proof, the design source, the depth proposed, the estimate. An analysis-only request ends here; "don't change anything" forbids tracked changes, not the untracked reproduction.
- **Ship (G5):** the proof bars' verdict, review N/M, then each outward action on its own answer; a push and PR asked for in the go-ahead's answer run as `shared/sheets.md` §5a says, and `--hyper` as `shared/hyper.md` says (read at step 6 when asked).
- Ask at once ([R-ASK-01]) when an input only the owner can give is missing or rejected (an identity, a `PRE` the run's access cannot meet, an unclear `STEP`): the pre-flight question G-PRE, before any test is written, because a wrong role or base found after the work costs the whole run (plan 056); when a spec does not perform a ticket item as written (the fidelity question); when no reproduction runs (the reproduction sheet, G-REPRO), because a diagnosis without one is an inference; when another team owns the cause (the handoff sheet, G-HANDOFF).
- **Depth follows risk, never the proof.** The go-ahead proposes the ceremony with its reason (how wide the QA hunt goes past the touched flows, a research subagent for logs or repositories beyond the reproduced path, how many owner questions): layers, shared components, data and repositories the fix reaches raise it. The bars above hold for a two-line fix (plan 076, decision 2).
- **Exits:** the standard ones in `shared/exceptions.md` (X-INFO after the go-ahead, X-DEP, X-SCOPE, X-REPEAT, X-BUDGET, X-ENV, X-BLOCKED). A fix that changes a contract between repositories or a data model has no route here: report the diagnosis as a size-L delivery ([R-DEL-05]) and go to Finish. A second defect goes on the sheet's "Other findings", never into this fix ([R-DEL-03]).

## Phases

Step numbers are the ledger's IDs (`S<n>`), not an order: the order follows what each step's evidence needs (step 7 runs after step 8's pre-flight). `node "$EOS_CORE/tools/playbooks/phase.mjs" bug-resolution <P0 to P7 or Finish>` prints a phase's last column in one call, with its first command. "Contract §n" is a section of `shared/run-contract.md`; a bare path (`intake.md`, `evidence/`, `work/`) is under `<run>`.

| Phase | What it produces | Gate | Read on entry |
|---|---|---|---|
| P0 Start | project, run state, bindings, intake, read-only footing, scope line | none | read at entry: `references/phases/p0-start.md` (start), `shared/run-contract.md §intro`, `shared/run-contract.md §1`, `shared/run-contract.md §2`, `shared/run-contract.md §4`, `shared/run-contract.md §6`, `shared/run-contract.md §Before the first sheet`, `shared/estimating.md`; `shared/run-contract.md §1a` only when the request names several subjects, `shared/run-contract.md §2d` only when a binding is missing, `shared/run-contract.md §4e` only when the run folder, its name or its recorded actor is in question |
| P1 Reproduce first | the pre-flight of owner inputs; the red reproduction test | G-PRE human, only when an input is missing; G1 evidence, or G-REPRO human when it cannot run | read at entry: `references/phases/p1-reproduce.md` (its first section; the reproducer reads steps 7 and 9), `shared/knowledge.md`, `assets/investigate-brief.md`, `shared/subagents.md`; the sheet files of P3 only when G-PRE or G-REPRO fires |
| P2 Diagnose | the cause from discriminating checks, attribution, the design reference, the fix options with their callers | G-HANDOFF human, only when another team owns the cause | read at entry: `references/phases/p2-diagnose.md`, `assets/diagnose-brief.md` |
| P3 Map the fixes | the go-ahead sheet | G2 human (hyper mode: the standing answer, unless a stop of step 15 holds) | read at entry: `references/phases/p3-go-ahead.md`, `shared/sheets.md`, `shared/run-contract.md §6a`, `references/messages.md`, `assets/go-ahead.md`, `shared/ac-verify.md §1`, `shared/design-parity.md §5` |
| P4 Fix | the regression test red then green; the smallest change; related checks | none | read at entry: `references/phases/p4-fix.md` (its first section; the subagent reads the steps), `assets/fix-brief.md`; `shared/workspace.md` only when the main thread makes the fix tree |
| P5 Review | [R-REV-01] over the fix diff, with the reproduction evidence | review N/5 | read at entry: `references/phases/p5-review.md`, `shared/review-brief.md` |
| P6 Final verification | every proof bar at the HEAD that ships | G4 evidence | read at entry: `references/phases/p6-verify.md` (the subagent reads `shared/ac-verify.md` and `shared/design-parity.md`) |
| P7 Ship | the ship sheet and the outward items the owner answers | G5 human | read at entry: `references/phases/p7-ship.md`, `assets/ship.md`, `assets/ticket-comment.md`, `shared/outward.md` |
| Finish | cleanup, report, closed state | G-DOD, G-LEARN | read at entry: `references/phases/finish.md`, `shared/dod.md §1`, `shared/dod.md §2`, `shared/dod.md §4`, `shared/dod.md §5`, `shared/closer-brief.md` (the closer reads `shared/dod.md §3`, `assets/closing.md` and `shared/final-message.md`); `shared/dod.md §3` only when no closer ran, `assets/closing.md` only when no closer ran |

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
