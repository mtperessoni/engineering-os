---
name: feature-development
description: >-
  Use when the owner wants a ticket's new or changed behaviour planned or built: "implementa a ABC-123", "crie o plano de implementação"; yields a reviewed, proved change. Do not use when it is a defect, a ticket test or a PR; use bug-resolution, ticket-tester, pr-review or pr-feedback.
compatibility: "Needs shell, git and a tracker connector; an e2e runner for a flow with a user interface; a design source when the ticket or the design binding names one."
metadata:
  eos-kind: "skill"
  eos-version: "1.0.0"
  eos-main-tier: "balanced"
  eos-maturity: "draft"
  eos-origin: "Plans 031 (light skill), 061 (design by values), 099 (lean contract: boundaries, final proof, agent-led)."
  eos-owner: "owner"
  eos-requires: ""
  eos-bindings: "tracker, design, workspace, pr_base, test_cmd, lint_cmd, typecheck_cmd, build_cmd, e2e, e2e_kit, pr_host, pr_api, pr"
  eos-review-by: "2027-06-17"
---

# feature-development

**Goal.** One ticket's new or changed behaviour becomes a change the owner can ship, from a plan the owner approved. The owner reads the plan and the ship sheet, not the work between them, so the ship sheet shows the proof item by item.

Read `shared/delivery-contract.md` when the run starts. The contract's boundaries, proof, loop brake and freedoms (§1 to §4) bind this run; this file adds only what building a feature needs.

## Done when

1. **Planned:** the owner approved a plan with the criteria, the modules it touches, the open questions with their defaults, and the estimate.
2. **Built:** each acceptance criterion of the ticket, those its comments and subtasks add or change included, maps to a test green at HEAD, a test that fails without the change, or to the owner's recorded manual check.
3. **Proof:** `shared/delivery-contract.md` §2 at the commit that ships.
4. **Closed:** nothing outward without its answer; processes you started are stopped; trees stay (`shared/workspace.md` §2a); the final message says met or not met per item.

## Specific boundaries

Beside `shared/delivery-contract.md` §1:

- No tracked edit, commit or branch before the plan's answer; mapping reads only.
- No worktree removed, no other subject's tree touched, and no machine-wide service (a container, the main checkout's installed dependencies) stopped, restarted or reinstalled, because other sessions use them.

## Gotchas

- A criterion paraphrased at intake proves something the ticket did not ask: copy each word for word, from the ticket, its parent, its subtasks and every comment in date order, since comments are where criteria change.
- A design source you cannot read on the work account gets built from captures by eye: ask at once when one cannot be read, and read the design by values (size, spacing, colour, radius, type), not by screenshot.
- An owner's statement about an environment the plan rests on ("the backend is deployed", "the flag is on in staging") is checked with one read-only command before building; a mismatch is asked at once.
- An e2e kept only for the final check finds real gaps after the review rounds: run it while building whenever it can tell you something.
- Two repositories: build the producer first, so the consumer builds against a contract that exists.
- A branch the host moved before the push is merged from the base, and the checks that merge reaches run again before the push.

## Default flow

1. **Read:** the ticket, its criteria word for word, its design links; open the run (`node "$EOS_CORE/tools/run-state/ledger.mjs" new feature-development <key>`).
2. **Map:** the code the change reaches, read-only at `origin/<pr_base>`; the design by values when one is bound. Inline for a small change, a subagent for a large one.
3. **Plan:** the plan sheet (`shared/delivery-contract.md` §5, go-ahead), at most three open questions, each with a recommended default. Stop and wait, unless `--hyper`.
4. **Build:** a tree per repository through the `workspace` binding, then the change and its tests, the e2e of each user-visible criterion included: write and run it while building, whenever it tells you something.
5. **Review:** a fresh `eos-reviewer` over the combined diff (`shared/review-brief.md`), within the contract's loop brake. A choice the plan did not answer (another module, repository or contract) goes to the owner before it is built.
6. **Final check:** the contract's §2 at the HEAD that ships: each user-visible criterion validated with an e2e test.
7. **Ship:** the ship sheet after the ticket is read again, then each outward item on its answer, in deploy order.

When the owner asks for more in the same session after the run closed, open a new run for it with its own one-item plan and its own review.

## Know-how

- `shared/workspace.md §2a` before the first tree.
- `shared/design-parity.md` when a design source is bound.
- `shared/review-brief.md` when the review starts.
- **E2e:** when a step tests in a browser: goal, limits and the project's e2e kit (the default when one is bound) for each user-visible criterion: `shared/browser-testing.md`.
- Before the first push, PR or comment: `shared/outward.md` and the `pr_host` file; after a push: `shared/watch.md`.
- `shared/hyper.md` §3 when the request asked for `--hyper` and the run reaches its push.

## Example

The review leaves two open items. A new `formatDate` helper beside the edited component, inside the plan's module, is listed on the ship sheet and the run goes on. A new endpoint the change needs in the API repository, which the plan did not cover, is a choice: ask the owner before building it, because it is another repository and a contract beyond the plan.
