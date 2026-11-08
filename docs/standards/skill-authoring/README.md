# Skill authoring standard

> Load this when you decide whether a skill should exist, or when you add, review or version one. How to word a good skill is not taught here, because models know it. Its review checklist, which maps Anthropic's authoring guide to our checks, is [best-practices.md](best-practices.md). This file holds only what is ours: the gate, where a skill lives, the keys lint checks, and versioning. Change class C0 ([governance.md](../../architecture/governance.md)).

## v0 — target checks
`eos lint` will check these through the rows of the one check table ([eval-types §1](../evaluation/eval-types.md#1-static-checks-layer-1-eos-lint)) once it is built; a row that does not run today, as listed in [rules/index.md](../../../rules/index.md), is checked at review. Each is a failure unless the row says it warns.
1. Frontmatter, name and `eos-*` keys (LC-01).
2. Description length (LC-02).
3. References one level deep; every link and `Load:` target resolves (LC-05).
4. No near-duplicate of a canonical file (LC-08); no project fact or confidential term in a Core skill (LC-06).
5. Sizes: the profile's L1 cap fails; the budgets of [context-loading §1](../../architecture/context-loading.md#1-loading-tiers-and-budgets), in tokens, warn (LC-03, LC-04).

*Candidate* checks (LC-11..LC-16) are described in their rows. One item is judged at review, the gate below.

## The gate: no skill without a measured gap
A skill exists only when a baseline run **without** it fails at least one assertion on ≥ 2 of 3 realistic cases. The failing cases are written before the body. The failed assertion becomes the skill's success criterion, and its source goes in `eos-origin`. If the baseline already passes, the draft is deleted, however good its text is. The rest of selection is cheaper:
- a sentence that must always hold is a rule ([rules/index.md](../../../rules/index.md));
- a mechanical check is lint, a hook or a script;
- a fact is a knowledge entry ([knowledge-entry.md](../knowledge-entry.md));
- an end-to-end process with gates is a playbook ([playbook standard](../playbook-authoring/README.md)).

A skill that runs for many calls also follows the [efficiency standard](../playbook-authoring/efficiency.md).

Evidence for gaps comes from the field: the session history and the use-case scan ([use-case-scan](../../research/use-case-scan.md)). Skills stay inline in their playbook until a second caller needs them (R2-D12).

## Where a skill lives
| Kind | Location |
|---|---|
| Canonical OS skill | Core `skills/<name>/` (playbooks: `playbooks/<name>/`) |
| Installed copy (generated, never edited) | The harness's user-level skills folder, written by `tools/install-skill.mjs` (0.6a) and later by `eos sync` (1.6) |
| A project's variant of a Core skill | An extension point in the Core skill plus the delta in Vault `projects/<id>/extensions/<skill>/` ([project-isolation §5](../../architecture/project-isolation.md#5-when-projects-differ--the-variance-model)). A copied and edited skill fails lint |
| A skill only one project needs | Vault `projects/<id>/skills/` (rare), or the team's repository |
| Team skills | The team repository (for example `.claude/skills/`); the OS reads them and never edits them |

A Core skill names project commands by role ("the project's unit-test command"). It reads project values through bindings (`eos-bindings`), never hard-coded.

## Versioning
- `eos-version` is semver. It stays `0.x` while the skill is `draft` or `experimental`, and becomes `1.0.0` at the first `validated` gate.
  - MAJOR: the output contract, an entry point or the name changes, or the trigger scope narrows.
  - MINOR: a new entry point, reference or script, or broader triggers.
  - PATCH: wording that changes no eval result.
- `eos-maturity` changes only through the gate in [../evaluation.md](../evaluation.md).
- At `draft` and `experimental` a skill is C2: an agent writes it. At `validated` and later it is C1: it needs the owner's approval and a version bump ([governance.md](../../architecture/governance.md)).
- `eos-review-by` is at most 6 months after the last substantive change; lint warns once it has passed.
- Deprecation follows [field-metrics §6](../evaluation/field-metrics-and-reviews.md#6-deprecation-policy). Change history lives in git, never in `SKILL.md`.

The frontmatter skeleton is [templates/SKILL.md.tmpl](templates/SKILL.md.tmpl).
