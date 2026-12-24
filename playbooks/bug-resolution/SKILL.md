---
name: bug-resolution
description: >-
  Use when the owner hands over a defect, failed QA check or regression to diagnose or fix: "reproduza e corrija", "faça o diagnóstico"; yields a reviewed fix or a diagnosis. Do not use when it is new behaviour, a PR or a ticket test; use feature-development, pr-review, pr-feedback or ticket-tester.
compatibility: "Needs shell and git; a tracker connector and end-to-end browser tooling when the project binds them."
metadata:
  eos-kind: "playbook"
  eos-version: "1.0.0"
  eos-main-tier: "balanced"
  eos-maturity: "draft"
  eos-origin: "Plans 004 (reproduction first), 056 (the ticket as oracle), 099 (lean contract: boundaries, final proof, agent-led)."
  eos-owner: "owner"
  eos-requires: ""
  eos-bindings: "tracker, pr_host, pr_api, pr, pr_base, repro, e2e, e2e_kit, design, workspace, test_cmd, lint_cmd, typecheck_cmd, build_cmd"
  eos-profiles: "core"
  eos-review-by: "2027-06-17"
---

# bug-resolution

**Goal.** One reported defect becomes a reviewed fix the owner can ship, or, when the owner asks only for analysis or another team owns the cause, a diagnosis the owner can act on. Reproduce before diagnosing: a test red at the base for the reported reason (an e2e test of the real flow when the defect shows in a UI) makes every later claim checkable and becomes the regression test.

Read `shared/delivery-contract.md` when the run starts. Its boundaries (§1), proof (§2), loop brake (§3) and freedoms (§4) are the contract of this run; this file adds only what is specific to a bug.

## Done when

1. **Reproduced:** a test red at `origin/<pr_base>` for the reported reason (it fails on the ticket's expected behaviour, with the ticket's actual), or the owner's answer on why none runs.
2. **Cause:** stated with its evidence, labelled confirmed or probable, approved at the go-ahead or handed off to the team that owns it.
3. **Proof:** `shared/delivery-contract.md` §2 at the commit that ships, the reproduction promoted to the regression test.
4. **Closed:** nothing outward without its answer; processes and trees you started are gone; the final message says met or not met per item.

An analysis-only run ends at the go-ahead with 1 and 2, or says why not.

## Specific boundaries

Beside `shared/delivery-contract.md` §1:

- Whoever writes the reproduction works from the symptom only, never a suspected cause, because a test written from a theory reproduces the theory.
- The reproduction stays untracked until the go-ahead, and never in the owner's checkout.

## Gotchas

- A red on a selector, a login the test cannot drive, a timeout or the environment is a broken test, not a reproduction: read the failing assertion in the runner's own output.
- A guessed role, tenant or record hides the defect and reads as "cannot reproduce": confirm each default before saying so, and check the environment's health before a deployed run.
- A shortcut to the reported screen (a URL, another build, a local app instead of the reported environment) can skip where the defect sits: the test must fail for the reported reason, and the go-ahead names any shortcut taken.
- An input copied from the ticket's own capture makes the red circular: the cause stays probable until an independent check discriminates.
- A rare or timing defect is never hunted by reloading: after a few non-red runs, offer the owner more runs or a test that forces the condition.
- When the cause sits in a surface with no fixed end (every analytics tracker, every query parameter, every endpoint), put the list of what is in scope on the go-ahead and offer the structural option (remove or switch off the dependency) beside the narrow fix. Otherwise each review finds one more channel.
- Before starting, check for other open runs on the same files or the same defect (the cockpit, or the active runs under the project's Vault `tickets/` folder): two runs on one surface rediscover the same findings.
- An e2e reproduction kept only for the end finds real gaps late: in one field run the leak a unit test missed showed after four review rounds.

## Default flow

1. **Start:** read the ticket and its comments, open the run (`node "$EOS_CORE/tools/run-state/ledger.mjs" new bug-resolution <key>`), and ask at once for any input only the owner can give (an identity, an environment, an unclear step).
2. **Reproduce:** an e2e test that fails at the base for the reported reason (how is yours; `shared/browser-testing.md` holds the limits). Delegate it when it is noisy.
3. **Diagnose:** the cause, the evidence that discriminates it, and the fix options with their cost; the structural option when the surface is open. Another team's cause goes to a handoff sheet instead of a fix.
4. **Go-ahead:** the sheet of `shared/delivery-contract.md` §5. Stop and wait, unless `--hyper`.
5. **Fix:** a branch from `origin/<pr_base>` through the `workspace` binding, the reproduction promoted to the regression test, the smallest change, the regression test green.
6. **Review:** a fresh `eos-reviewer` over the fix diff (`shared/review-brief.md`), within the contract's loop brake.
7. **Final check:** the contract's §2 at the HEAD that ships.
8. **Ship:** the ship sheet, then each outward item on its answer (`shared/outward.md`, the `pr_host` file).

## Know-how

- `shared/workspace.md §2a` before the first tree.
- `shared/review-brief.md` when the review starts; `shared/review-standards.md` is the reviewer's.
- **E2e:** when a step tests in a browser, `shared/browser-testing.md` holds the reproduction's goal, its limits and the project's e2e kit, the default when one is bound; how you test is yours.
- `shared/outward.md` and `shared/host-<pr_host>.md` before the first push, PR or comment; `shared/watch.md` after a push.
- `shared/hyper.md` §3 when the request asks for `--hyper` and the run reaches a push.

## Example

A reproduction red at the base with `expected "Paid" but received "Pending"` on the status the ticket names counts. A red with `locator('#status') not found` or `Timeout 30000ms exceeded waiting for login` does not: the test is broken, and the next attempt fixes the test, not the product.

[R-OUT-01]: ../../rules/core.md
