# Methodology: the ideas behind how work gets done

> Load this when you want to know the working method the playbooks follow and why: the principles, the order of a delivery, the proof a change must carry, and where a person stays in control.

## Table of contents

- [Ten principles](#ten-principles)
- [The order of a delivery](#the-order-of-a-delivery)
- [Proof before "done"](#proof-before-done)
- [Defects: the failing test comes first](#defects-the-failing-test-comes-first)
- [Control stays with the person](#control-stays-with-the-person)
- [Autonomy, when asked for](#autonomy-when-asked-for)
- [Measured, not assumed](#measured-not-assumed)
- [Where the method came from](#where-the-method-came-from)

## Ten principles

Every design choice derives from [the ten principles](../architecture/principles.md); a document that contradicts one is a defect. In short:

| | Principle | In practice |
|---|---|---|
| P1 | Own the context, rent the intelligence | Plain Markdown in git, never a vendor format as the source of truth |
| P2 | One owner, one source | Each fact has one canonical file; copies are generated |
| P3 | Discover everything, load almost nothing | Short descriptions always; full content only when a step needs it |
| P4 | Separate constraint, capability, process and fact | Rules, skills, playbooks, knowledge, agents and evals are distinct types ([taxonomy](../architecture/taxonomy.md)) |
| P5 | Project-local by default, global by promotion | A lesson stays where it was learned until a person approves it wider |
| P6 | Evidence over assertion | "Fixed" means a recorded proof, not a confident sentence |
| P7 | Humans own the constitution | Agents propose; rules, standards and safety nets change on approval |
| P8 | Smallest mechanism that works | No database, vector store or orchestrator until a measured trigger fires |
| P9 | Harness-native first | Use the harness's own skills, hooks and subagents before polyfills |
| P10 | The system measures itself | Evals and field metrics decide what stays, moves up or is retired |

## The order of a delivery

The size of the work decides how much process it gets ([working defaults §1](../standards/working-defaults.md)). Size scales the process, never the proof.

1. **Scope first.** Before the first edit, the owner approves the outcome: a one-line goal for a small change, a numbered decision sheet for a larger one ([R-SCOPE-01](../../rules/core.md)). The sheet ends with checkable "Done when" items.
2. **Slice.** A delivery is one vertical slice, about 30 files or two hours, so that each stop shows working software. Larger work is cut into slices before any code, and an L-size change gets a design review and a short plan.
3. **Test first.** The failing test comes before the fix ([working defaults §8](../standards/working-defaults.md)). Tests are offline, use fakes and have timeouts. Weakening a safety assertion or regenerating a snapshot to get green is not allowed ([R-TEST-03](../../rules/delivery.md)).
4. **No invented fixes, no side quests.** The change is the smallest that solves the stated problem. An unrelated issue is reported, not folded in ([R-SCOPE-03](../../rules/core.md)).
5. **Independent review.** One reviewer, who did not write the code, reads the combined diff ([R-REV-01](../../rules/delivery.md)). Critical and High findings are fixed and rechecked, within a round cap, and the review stops if a round comes out worse than the last ([working defaults §2](../standards/working-defaults.md)).
6. **Hand back with proof.** The report repeats each "Done when" item as met or not met, with its evidence ([artifacts](artifacts.md#evidence-and-labels)).

## Proof before "done"

A change ships only when three bars hold at the commit that ships ([R-PROOF-01](../../rules/core.md)):

- **Acceptance criteria.** Each criterion, including those changed in the ticket's comments, maps to a test that ran green at that commit or to the owner's recorded manual check.
- **Design.** On a user-facing change, the built interface matches its design source by values (spacing, size, colour, radius, type) and structure, at the states and widths the design shows. A screenshot alone shows only structure.
- **Regression.** A regression test fails at the base and passes with the change, the full suite fails nothing the baseline did not, and an independent review leaves no Critical or High finding open.

A bar that is not met is reported as not met. The outcome contract, which explains why these are the right bars, is [outcome-contract](../standards/playbook-authoring/outcome-contract.md).

## Defects: the failing test comes first

For a reported bug, [`/bug-resolution`](../../playbooks/bug-resolution/SKILL.md) reproduces it with a failing test before anything else (an end-to-end test or a forced API failure), diagnoses from that reproduction, and stops for a go-ahead before the fix and again before any push, pull request or ticket comment. A reproduction that cannot be made is reported as such rather than worked around ([R-ASK-01](../../rules/core.md)).

## Control stays with the person

- **Outward actions need an explicit request.** A push, a pull request, a ticket comment or an approval reaches other people and cannot be taken back ([R-OUT-01](../../rules/core.md)). Each playbook stops before them.
- **Ask when only the person can unblock.** A missing credential, an access decision or a loop that keeps failing is a short numbered question with a recommendation, never a guess ([R-ASK-01](../../rules/core.md)).
- **Safety nets and the constitution** change only with explicit approval ([R-SAFE-01](../../rules/core.md), [governance](../architecture/governance.md)).
- **Identity and project boundaries.** Each work context uses its own accounts, and a session works only inside its project's scope ([R-ACCT-01](../../rules/core.md), [R-PROJ-01](../../rules/core.md)).

## Autonomy, when asked for

Autonomy is opt-in per run, never the default. `--hyper` is a standing approval for one run: sheets pass on their recommended option, every assumed decision is recorded, and a push and pull request are allowed for that run's delivery. It still stops for a credential or access only the owner can give, for an item the project maps cannot answer, for other outward actions, and at the end of each slice or its time budget; it never starts the next slice by itself. The full list is in [ADR-0015](../decisions/ADR-0015-hyper-mode.md) and [hyper](../../playbooks/_shared/hyper.md).

## Measured, not assumed

A rule, playbook or standard earns its place by a measured gap and keeps it by field results ([self-improvement](self-improvement.md#what-an-improvement-must-prove)). Cost is treated as a result too: context budgets are tested ([harness](harness.md#load-almost-nothing-find-everything)), and the audits report tokens, time and owner turns per phase.

## Where the method came from

The evaluation method draws on published eval practice, with its sources listed in [eval-driven development sources](../standards/evaluation/eval-driven-development-sources.md). The use of agents follows the findings gathered in [research](../research/INDEX.md), including the dated practice digests. Decisions that changed the method, and the alternatives rejected, are in [decisions](../decisions/INDEX.md).

Back to [the concepts index](INDEX.md).
