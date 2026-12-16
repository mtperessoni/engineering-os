---
name: bug-resolution
description: >-
  Use when the owner hands over a defect, failed QA check or regression to diagnose or fix: "reproduza e corrija", "faça o diagnóstico"; yields a reviewed fix or a diagnosis. Do not use when it is new behaviour, a PR or a ticket test; use feature-development, pr-review, pr-feedback or ticket-tester.
compatibility: "Needs shell and git; a tracker connector, end-to-end browser tooling and a design source when the project binds them."
metadata:
  eos-kind: "playbook"
  eos-version: "0.14.0"
  eos-main-tier: "balanced"
  eos-maturity: "draft"
  eos-origin: "Plans 004 (reproduction first), 020 (noisy phases in subagents), 056 (the ticket as oracle), 073 (proof by tools), 076 (outcome contract), 083 (forced conditions), 085 (target shape)."
  eos-owner: "owner"
  eos-requires: ""
  eos-bindings: "tracker, pr_host, pr_api, pr, pr_base, repro, e2e, design, workspace, tests, test_cmd, lint_cmd, typecheck_cmd, full_suite, ac_verify, review"
  eos-profiles: "core"
  eos-review-by: "2027-05-06"
---

# bug-resolution

**Goal.** One reported defect becomes a reviewed fix the owner can ship, or, when the owner asks only for analysis ("don't change anything yet") or another team owns the cause, a diagnosis the owner can act on. Reproduce before diagnosing: a test red at the base for the reported reason makes every later claim checkable and becomes the regression test, while a test written to confirm a suspected cause only tests the suspicion.

## Done when

1. **Reproduction:** a test red at `origin/<pr_base>` for the reported reason, performing each `PRE`, `STEP` and `OBS` item of `intake.md` as quoted, confirmed by a reader other than its author (the fidelity judge); or the owner's answer on why none runs. `checks.mjs g1` (the ledger refuses a G1 pass without it, and a G2 pass with neither).
2. **Cause and attribution**, each labelled confirmed or probable with its evidence, approved at the go-ahead or handed off.
3. **The proof bars** of [R-PROOF-01] at the shipping SHA, each graded by a tool:
   - **P-AC:** every acceptance criterion, those changed in the ticket's comments included (AC-1 is its expected behaviour), maps to a test green at the shipping SHA or to the owner's recorded manual check; a row without either stays open on the ship sheet, and the bar is unmet. `checks.mjs ac`.
   - **P-DESIGN:** when the symptom or the fix shows in a user-facing UI, the touched screens match the design source by values, on the bound frames, at the states and breakpoints they show, through a parity spec the project's e2e runner runs green at the shipping SHA (`shared/design-parity.md`); with no source the go-ahead says so and the owner decides; no user-facing UI, no design bar. `checks.mjs design`.
   - **P-REGRESSION:** the Done when of the tests contract (working-defaults §8): the regression test red at the base and green at HEAD (once when it was red on every run, T-B2); the touched modules' tests, the related tests, lint, types, build and the touched flows' e2e green or failing only as the baseline does, with no full suite for a change inside one module (T-B1); an independent review of the diff that ships with no Critical or High open. `checks.mjs g4` over the block `verify.mjs` writes, and `checks.mjs review`.
   A check not run is named on the ship sheet, never shown green.
4. **Outward:** each push, PR or ticket comment ran on its own answer, or on the standing answer given at the go-ahead.
5. **Closed:** processes and trees you started are gone, facts proved by execution are in the kit, and the report says met or not met per item (`shared/dod.md` §1).

A run that ends at a sheet (analysis only, handoff, no reproduction) holds 1 and 2, or says why not, and marks the rest not applicable.

**The gate.** `ledger.mjs append` refuses a G4 pass unless `checks.mjs g4` and `checks.mjs proof` are both clean, or the line's `repro_open` or `open` names what the owner decides on the ship sheet (the reproduction, unmet criteria and design rows only). A commit after the proof reruns what it reaches before the push.

## Hard limits

- No tracked change, commit or tracker write before the go-ahead answer, because the owner approves the fix before its cost is spent: until then the reproduction is untracked, in a detached tree at the base. Prose; `ledger.mjs snapshot` shows each main checkout unchanged at every hand-back, and `checks.mjs files` runs before each commit. The Kit retro's commit to a Vault kit at Finish is the exception.
- The reproducer's brief carries the symptom only, never a suspected cause, an assertion or a ban, because a brief with a theory reproduces the theory. `ledger.mjs` refuses the dispatch line of such a brief (`checks.mjs brief`).
- No push, PR or ticket comment without that item's answer ([R-OUT-01]): `checks.mjs outward` before each, `ledger.mjs validate` on its `side_effect` line. Merging, transitioning the ticket and deploying are the owner's: the [R-OUT-01] `ask` rules prompt for a shell merge and tracker writes; a deploy and a host call from a Node script are prose only.
- Only the approved files, and no safety net without the owner's explicit yes ([R-SCOPE-03], [R-SAFE-01]): `checks.mjs files` before each commit; go-ahead item 5.
- Identities by env-var name only, no secret in a record or body ([R-ACCT-01]): `ledger.mjs` refuses credential-shaped values; `checks.mjs render` runs before a body is shown.
- Browsers and runner configs run headless ([R-OPS-03]). Prose only.
- A security defect's exploit detail (payload, working steps, identities and records reached) stays in `work/diagnosis/` and `evidence/repro/`; bodies name the area, the fix and the test, because a PR or ticket is read by more people than the run. Prose; go-ahead item 6.

## Gotchas

- A red on a selector, a login the test cannot drive, a timeout before the symptom or the environment is a broken test, not a reproduction: read the failing assertion in the runner's own output, never a summary. (plan 056)
- A guessed role, tenant or record hides the defect and reads as "cannot reproduce": confirm each default before saying so, and probe the environment's health before a deployed run, since a broken environment fakes both outcomes. (plan 056, EFF-14)
- A credential the app rejects is no broken test, since no attempt fixes it: stop at the first rejection and ask. (run 2026-11-09)
- A shortcut to the reported screen (a URL, another build, a local app in place of the reported environment) skips the steps where the defect may sit: perform the reporter's steps unless the owner accepts the shortcut. (plan 083)
- An input copied from the ticket's own capture makes the red circular: the attribution stays probable until an independent check discriminates. (plan 056)
- A forced condition (interception, mock, fault switch) proves the reproduction only for a `PRE` item that states it; elsewhere it serves the diagnosis. `checks.mjs g1` refuses it. (plan 056)
- A rare, timing or intermittent condition is never hunted by reloading, and the default rerun count proves little against a low rate: once the default runs are not red, stop at the no-reproduction sheet offering more runs (count and minutes) or a test that forces the condition; red k of N, propose a higher N or a forcing test on the go-ahead. The owner picks; the same failure twice after a named change also goes to the owner, with the cheapest next check. (plans 076, 083)
- The reproducer grades its own spec leniently: a read-only judge reads the spec against the ticket before G1 passes. (plan 056)
- The reproduction loop and the test runs are the noisiest output of the run: keep them in subagents and read their reports; start the diagnosis from a fresh agent, not the reproducer, and continue one fix agent through review and verification. (plan 020, EFF-22)
- A review fix moves HEAD: the QA layer waits for the last review round, and a commit after it reruns what it reaches; a Low finding does not move HEAD by default (working-defaults §8, T-B4). (EFF-09)
- A second defect goes to "Other findings", never into this fix. ([R-SCOPE-03])

## Stops

- **Go-ahead (G2):** the sheet of `assets/go-ahead.md`, its depth line included, with the PR offered as a standing answer (`shared/sheets.md` §5a). A criterion that differs from the design is item 8 (`shared/design-parity.md` §1). It ends an analysis-only run; "don't change anything" forbids tracked changes, not the untracked reproduction. **Without a reproduction** the go-ahead takes its no-reproduction form (`assets/repro-sheet.md`, gate G-REPRO): the owner picks unblock, a static diagnosis (every cause stays probable) or stop.
- **Ship (G5):** the proof verdict and `review: N/M`, then each outward action not already answered; `--hyper` as `shared/hyper.md` says.
- **Ask at once** ([R-ASK-01]):
  - when an input only the owner can give is missing or rejected (an identity, a `PRE` your access cannot meet, an unclear `STEP`, the data to create), before any test is written: the pre-flight (G-PRE) asks only then, because a wrong role or base found after the work costs the whole run (plan 056);
  - when the judge finds a ticket item the spec does not perform as written (the fidelity question);
  - when another team owns the cause: the handoff variant of the go-ahead (`assets/handoff-sheet.md`, G-HANDOFF);
  - when the fix would change a contract between repositories or a data model: recommend the diagnosis as a size-L delivery and Finish;
  - when an exit of `shared/exceptions.md` fires.

## S0 Start

The run state, the bindings' defaults, `intake.md` with its Items table and attachments, the read-only footing of each main checkout, and the scope line with its estimate.

## P1 Reproduce first (G-PRE, G1, or G-REPRO)

The pre-flight of the owner's inputs, then one reproduction subagent: the context map, the test red at the base for the reported reason, `evidence/G1.md`; the judge reads it before G1. No cause is named here.

## P2 Diagnose (G-HANDOFF)

A fresh investigator: candidate causes, discriminating checks, the attribution, the design reference, and the fix options with their callers in `work/diagnosis/options.md`; another team's cause goes to the handoff sheet.

## P3 Go-ahead (G2)

`sheets/go-ahead.md`, printed from the investigator's records; the answer lines, the budget and `approved-files.txt`.

## P4 Fix

One fix subagent: the fix tree and the baseline, the reproduction promoted and red, the smallest change, green, the related checks.

## P5 Review

The review rounds over the fix diff, with the reproduction evidence; fixes go to the same fix subagent.

## P6 Final verification (G4)

Every proof bar at the HEAD that ships: the `verify.mjs` block in `evidence/final.md`, the QA layer, `verification/ac-matrix.md` and `verification/design-parity.md`.

## P7 Ship (G5)

`sheets/ship.md` after the ticket is read again, each body passing `checks.mjs render`, then each outward item on its answer.

## Finish

Processes and trees closed, no leftovers in a kept tree, the Kit retro when a bound kit ran a spec, `report.md` and the closed state.

## Know-how

- Read `shared/run-contract.md §intro`, `shared/run-contract.md §1`, `shared/run-contract.md §2`, `shared/run-contract.md §4`, `shared/run-contract.md §6`, `shared/run-contract.md §Before the first sheet` and `shared/run-contract.md §8` when the run starts, and `shared/resume.md` when a run is open for the subject; `ledger.mjs --help` prints every line format before the first ledger line.
- Read `shared/run-records.md §4b` when the run starts; `shared/run-records.md §4e` when the run folder, a file name or an append is in question; `shared/run-clock.md` before the first gate that waits and when you write the go-ahead's estimate, not the scope line's; `shared/run-setup.md §1a` when the request names more than one bug, and `shared/run-setup.md §2d` when a binding the run needs is missing.
- Read `shared/resume.md §6` when G4 passes on a large context, or a new session resumes at Ship or Finish, so those phases run from the run's records in a fresh session.
- Read `references/intake.md` when the run starts, for the intake, the footing and the pre-flight.
- Read `references/reproduction.md §0` when you plan the first attempt or dispatch the reproducer (the reproducer reads the whole file), `references/reproduction.md §5` when an attempt is not red, and `references/reproduction.md §7` when an identity, a credential or a media file has to be added.
- Read `references/diagnosis.md §0` when the reproduction is red (or the owner chose a static diagnosis) and the cause is not yet confirmed (the investigator reads the whole file), and `references/diagnosis.md §5` when another team may own the cause.
- Read `references/evidence-records.md` when you write `evidence/G1.md`, the promoted test's record or `evidence/final.md`, and `references/evidence-ids.md` when a sheet or brief cites an `E-S<n>` name you have not written yet.
- Read `references/go-ahead-to-finish.md` when you draft the go-ahead, and the section of each later phase when it starts.
- Read `shared/subagents.md` before the first dispatch, since it renders each brief in `assets/`.
- Read `references/messages.md` before the first sheet, stop or final message, and `shared/items.md` when you write a sheet's items and proofs; `references/example-go-ahead.md` when a go-ahead line leaves you unsure what it asks.
- Read `shared/ac-verify.md §1` when you map criteria to tests for the go-ahead, and `shared/ac-verify.md §4` when you write the AC matrix; `shared/design-parity.md §1` and `shared/design-parity.md §5` when the bug shows in a user-facing UI.
- Read `shared/outward.md` before the first push, PR or ticket comment, and the host file of `pr_host` by section: its intro, §1 to §3 and §5 before the first PR-host call, its §4 before the first PR-host write.
- Read `shared/exceptions.md` when the environment is down, the budget is spent or a failure repeats.

## Example

A reproduction red at the base with `expected "Paid" but received "Pending"` on the status the ticket names counts. A red with `locator('#status') not found` or `Timeout 30000ms exceeded waiting for login` does not count: the test is broken, and the next attempt fixes the test, not the product. A red with `expected "Paid"` after the spec opened the invoice by URL instead of the reported list counts only once the owner accepts that shortcut.

[R-PROOF-01]: ../../rules/core.md
[R-OUT-01]: ../../rules/core.md
[R-SCOPE-03]: ../../rules/core.md
[R-SAFE-01]: ../../rules/core.md
[R-ACCT-01]: ../../rules/core.md
[R-ASK-01]: ../../rules/core.md
