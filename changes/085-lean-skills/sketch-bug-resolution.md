---
name: bug-resolution
description: >-
  Turns a reported defect, failed QA check, production error or regression into a reproduction-backed, reviewed fix ready to ship, or into a diagnosis the owner can act on. Use when the owner hands over a defect to diagnose or fix: "faça o diagnóstico", "reproduza e corrija". Not for new behaviour (feature-development), a teammate's PR (pr-review) or comments on the owner's PR (pr-feedback).
---
# bug-resolution

**Goal.** One reported defect becomes a reviewed fix the owner can ship, or, when the owner asks only for analysis or another team owns the cause, a diagnosis the owner can act on. Reproduce before diagnosing: a test red at the base for the reported reason makes every later claim checkable and becomes the regression test, while a test written to confirm a suspected cause only tests the suspicion.

## Done when
1. **Reproduction:** a test red at `origin/<pr_base>` for the reported reason, performing each precondition, step and observation of the ticket as written, confirmed by a reader other than its author; or the owner's answer on why none runs. `checks.mjs g1`.
2. **Cause and attribution**, each labelled confirmed or probable with its evidence, approved at the go-ahead or handed off.
3. **The proof bars** of R-PROOF-01 at the shipping SHA: every criterion (AC-1 is the expected behaviour) maps to a green test or the owner's manual check; the design matched by values when the bug shows in a user-facing UI; the reproduction test green N of N at HEAD; an independent review with no Critical or High open. A check not run is named on the ship sheet, never shown green. `checks.mjs proof`.
4. **Outward:** each push, PR or ticket comment ran on its own answer, or on the standing answer given at the go-ahead.
5. **Closed:** processes and trees you started are gone, facts proved by execution are in the kit, and the report says met or not met per item.

A run that ends at a sheet (analysis only, handoff, no reproduction) holds 1 and 2, or says why not, and marks the rest not applicable.

## Hard limits
- No tracked change, commit or tracker write before the go-ahead answer; until then the reproduction is untracked, in a detached tree at the base, because the owner approves the fix before its cost is spent. Prose; `checks.mjs files` before each commit.
- The reproducer's brief carries the symptom only, never a suspected cause, an assertion or a ban, because a brief with a theory reproduces the theory. `ledger.mjs` checks the brief.
- A security defect's exploit detail (payload, working steps, identities and records reached) stays in the run's local evidence; bodies name the area, the fix and the test, because a PR or ticket is read by more people than the run. Prose.
- Merging, transitioning the ticket and deploying are the owner's. The `ask` permission rules.

## Gotchas
- A red on a selector, a login the test cannot drive, a timeout or the environment is a broken test, not a reproduction: read the failing assertion in the runner's own output. (plan 056)
- A guessed role, tenant or record hides the defect and reads as "cannot reproduce": confirm each default first, and probe the environment's health before a deployed run, since a broken environment fakes both outcomes. (plan 056)
- A credential the app rejects is no broken test: stop at the first rejection and ask. (run 2026-11-09)
- An input copied from the ticket's own capture makes the red circular: the attribution stays probable. (plan 056)
- A forced condition (interception, mock, fault switch) proves the reproduction only for a precondition that states it; elsewhere it serves the diagnosis. (plan 056)
- A rare or timing condition is forced after the first attempt that is not red, never hunted by reloading; the same failure twice after a named change goes to the owner with the cheapest next check. (plan 083)
- The reproduction loop and test runs are the noisiest output of the run: keep them in a subagent and read its report; start the diagnosis from a fresh agent, not the reproducer. (plan 020)
- A second defect goes to "Other findings", never into this fix. (R-DEL-03)

## Stops
- **Go-ahead:** reproduction, cause, the fix with its callers and risks, each criterion's proof, the design source (or "none"), the depth with its reason, and the PR offered as a standing answer. It ends an analysis-only run. Without a reproduction, the owner picks unblock, a static diagnosis (every cause stays probable) or stop.
- **Ship:** the proof verdict and `review: N/M`, then each outward action not already answered.
- **Ask at once** when only the owner can supply an input (an identity, a precondition your access cannot meet, an unclear step), before any test is written; when another team owns the cause (handoff); when the fix changes a contract between repositories or a data model (recommend the diagnosis as a size-L delivery).

## Know-how
- Read `references/reproduction.md` when you plan the first attempt, and again when an attempt is not red.
- Read `references/diagnosis.md` when the reproduction is red and the cause is not yet confirmed.
- Read `shared/ac-verify.md` and `shared/design-parity.md` when you map criteria to tests, or the bug shows in a UI with a bound design.
- Read `assets/go-ahead.md` or `assets/ship.md` when you draft that sheet, and `shared/outward.md` before the first push, PR or comment.
- Run `ledger.mjs --help` before the first ledger line; read `shared/exceptions.md` when the environment is down, the budget is spent or a failure repeats.

## Example
A reproduction red at the base with `expected "Paid" but received "Pending"` on the status the ticket names counts. A red with `locator('#status') not found` or `Timeout 30000ms exceeded waiting for login` does not count: the test is broken, and the next attempt fixes the test, not the product.
