---
name: bug-resolution
description: >-
  Use when the owner hands over a reported defect, failed QA check, production error or regression to diagnose or fix. Not for new behaviour (feature-development), a teammate's PR (pr-review) or comments on the owner's PR (pr-feedback).
---
# bug-resolution

**Goal.** One reported defect becomes a reviewed fix the owner can ship, or, when the owner asks only for analysis or another team owns the cause, a diagnosis the owner can act on. Reproduce before diagnosing: a test red at the base for the reported reason makes every later claim checkable and becomes the regression test; a test written to confirm a suspected cause only tests the suspicion.

## Done when
1. **Reproduction:** a test red at `origin/<pr_base>` for the reported reason (the assertion of the expected behaviour, with the actual value the ticket reports), performing each precondition, step and observation of the ticket as written; a reader other than the one who wrote it confirms that. Or the owner's answer to why none runs.
2. **Cause and attribution**, each labelled confirmed or probable with its evidence, approved at the go-ahead (or handed off).
3. **The proof bars** of R-PROOF-01 at the shipping SHA, at the depth D1's risk rating sets: every criterion (AC-1 is the expected behaviour) maps to a green test or the owner's manual check; the design matched by values when the bug shows in a user-facing UI; the reproduction test green N of N at HEAD; an independent review with no Critical or High open. A check not run is named on the ship sheet, never shown green.
4. **Outward:** each push, PR or ticket comment ran on its own answer.
5. **Closed:** processes and trees you started are gone, facts proved by execution are in the kit, the report says met or not met per item.
A run that ends at a sheet (analysis only, handoff, no reproduction) holds 1 and 2, or says why not, and marks the rest not applicable.

## Never
- A tracked change, commit or tracker write before the go-ahead answer; until then the reproduction is untracked, in a detached tree at the base.
- A suspected cause, assertion or ban in the reproducer's brief: it reproduces the symptom, not a theory.
- A security defect's exploit detail (payload, working steps, identities and records reached) outside the run's local evidence; bodies name the area, the fix and the test.
- Merging, transitioning the ticket or deploying: they are the owner's.

## Stops
- **Go-ahead:** reproduction, cause, the fix and its callers and risks, each criterion's proof, the design source (or "none"), the risk rating with its reason. Ends an analysis-only run. Without a reproduction, the owner picks unblock, a static diagnosis (every cause stays probable) or stop.
- **Ship:** the proof verdict, `review: N/M`, then each outward action on its own answer.
- **Ask at once** when only the owner can supply an input (an identity, a precondition your access cannot meet, an unclear step), before any test is written, because a wrong role or base found late costs the whole run; when a credential is rejected; when another team owns the cause (handoff); when the fix changes a contract between repositories or a data model (recommend the diagnosis as a size-L delivery).

## Gotchas
- A red on a selector, a login the test cannot drive, a timeout or the environment is a broken test, not a reproduction: read the failing assertion in the runner's own output.
- A guessed role, tenant or record hides the defect and reads as "cannot reproduce"; confirm each default first. Run the environment's health probe before a deployed run: a broken environment fakes both outcomes.
- An input copied from the ticket's own capture makes the red circular: the attribution stays probable.
- A forced condition (interception, mock, fault switch) proves the reproduction only for a precondition that states it; elsewhere it only serves the diagnosis.
- Attempts are bounded: the same failure twice after a named change, or no progress, goes to the owner with the cheapest next check, not to another reproducer.
- An intermittent bug needs a higher rerun count or a test that forces the race; propose it at the go-ahead with its reason.
- The reproduction loop and test runs are the noisiest output of the run; keep them in a subagent and read its report, or every later turn pays for them. The diagnosis starts from a fresh agent, not the reproducer.
- A second defect goes to "Other findings", never into this fix.

## Know-how (read when the step needs it)
- Reproduction methods, attempts, UI exploration, test data: `references/reproduction.md`
- Discriminating checks and attribution: `references/diagnosis.md`
- Criteria matrix and design parity: `shared/ac-verify.md`, `shared/design-parity.md`
- Sheets and messages: `shared/sheets.md`, `assets/go-ahead.md`, `assets/ship.md`
- Outward actions and the host adapter: `shared/outward.md`; the e2e kit: `e2e-kit`
- Run folder, ledger and gate formats: `shared/run-contract.md` (core), `ledger.mjs --help`
- Exits (environment down, budget, repeat): `shared/exceptions.md`
