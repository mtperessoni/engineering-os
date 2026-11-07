# Governance and versioning

> Load this when you are about to change a rule, standard, skill, playbook or agent, when you want to propose a change, or when you must decide whether an agent may edit something. Mechanics of SSOT (IDs, generation, precedence) are in [ssot.md](ssot.md).

## Roles
| Role | Who | May |
|---|---|---|
| Owner | You | Approve anything; the only role that can approve C0 changes. |
| Authoring agent | Any harness session working on the OS | Draft any change on a branch; write C2/C3 content directly. |
| Reviewer agent | An independent session or subagent (ideally a different model) | Evaluate proposals and components; never merges. |
| Tooling | The `eos` CLI and hooks | Generate derived artifacts, lint, run evals, record metrics. |
| Project team | Owners of a project repo | Govern their repo; the OS follows their process (PRs). |

## Change classes
| Class | Covers | Who may change | Required |
|---|---|---|---|
| **C0 — Constitution** | `docs/architecture/**`, `rules/**`, `docs/standards/**`, safety nets (guardrail hooks, permission denies, budgets in `eos.yaml`, and the safety fields of each Vault `project.yaml`: `remote`, `sensitivity`, `confidential_terms`, `egress`, `related`, `overrides`), `docs/decisions/**` | Owner approval | Change note in *today vs proposed* form (R-DEL-06), lint green, owner merge; an ADR only when the change adds a type or store, fires a trigger or makes an exception to a principle |
| **C1 — Production components** | Skills, playbooks and agents at `validated`/`production` maturity, `profiles/`, `adapters/`, Core `knowledge/`, `docs/roadmap/**`, `docs/designs/**` | Agent drafts; owner approves | Branch, lint green, component evals green with no regression against baseline, owner merge, version bump. The PR description is the change note; no separate proposal file |
| **C2 — Working content** | `draft`/`experimental` components, Vault knowledge, project overlays and `bindings`, learnings | Agent writes directly | Lint green; owner curates in the weekly triage |
| **C3 — Ephemeral** | Vault `inbox/`, `runs/`, `promotions/` proposals, `projects/<id>/promotions/` drafts, `projects/<id>/candidates/` scan cards, `metrics/` | Agent and tooling | Nothing beyond the schema |

## How a change flows
1. **Propose.** For C0, the agent writes a change note in `changes/NNN-<slug>/` (for C1 the PR description carries the same content): problem with evidence (run IDs, eval results, incidents), *today vs proposed* text, affected components, eval results, risk, rollback. For knowledge promotions the draft starts in the project's `projects/<id>/promotions/` and reaches the Vault `promotions/` queue once `eos promote --check` passes ([knowledge-lifecycle.md §4](knowledge-lifecycle.md#4-promotion-project--global)).
2. **Evaluate.** The checks that run today (the commit hooks; `/doc-audit` for documents) and the affected evals run; for C0 and new playbooks a reviewer agent writes an independent assessment.
3. **Decide.** The owner approves, edits or rejects, as the C0 or C1 row requires. An ADR is written only for the cases listed under "Decision records". A rejected note gets `Status: rejected <date>` with the owner's reason and stays in `changes/`; nothing it proposed is merged.
4. **Release.** Commit (the change note's table is the commit body), version bump, reinstall of the changed components. Done when the commit exists and the note's status line says `applied <date> <commit>`.
5. **Observe.** Field metrics for the changed component are compared over the next runs; a regression reopens the proposal.

## Change note format
One format for every class ([R-DEL-06](../../rules/index.md#rules-loaded-on-their-trigger)): the C0 note is a file in `changes/NNN-<slug>/`, the C1 note is the PR description.

```markdown
# Change: <component or file> <old version> → <new version> (PATCH | MINOR | MAJOR)
Class: C0 | C1 | C2 (ADR-NNNN only where "Decision records" requires one)
Problem: <what went wrong or is missing, with run IDs, case IDs or field signals>
Decision: <create | extend | split | combine | deprecate | cut>, because <one line>

## Today vs proposed
| Element | Today | Proposed |
|---|---|---|
| <ID or section> | <current text or behaviour, one line> | <new text or behaviour, one line> |

## Affected
Elements (step, gate, exception IDs) · dependents (playbooks with `Calls:`, routing line, profiles) · open runs and their plan (finish on tag | migration note)

## Evidence, risk and rollback
Evals summary line · sizes · review record line · risk (one line) · rollback (reinstall the previous tag, or move the files back)
```

Versioning of a playbook or skill: a semver string, `0.x` while `draft` or `experimental`, `1.0.0` at the first `validated` gate. MAJOR when an ID, the run-state format, a required input or output format, a gate or its pass condition, or the name changes or narrows; MINOR for a new route, decision row, exception, gate, optional step or extension point, or a tightened limit; PATCH for wording that keeps every ID, evidence slot and gate. A removed ID is never reused. A run resumes on its recorded version when the MAJOR differs ([branching-and-exceptions.md §5](../standards/playbook-authoring/branching-and-exceptions.md#5-re-execution-and-resume)).

Deprecate (change note names the replacement; routing line removed and `Calls:` steps migrated in the same change; open runs finish on their recorded version), then retire per [field-metrics §6](../standards/evaluation/field-metrics-and-reviews.md#6-deprecation-policy).

## Preventing silent changes to fundamental rules
Prompt instructions are not enough; enforcement is layered so a single failure does not pass unnoticed:
| Layer | Mechanism | Covers |
|---|---|---|
| Harness permissions | Deny rules for writes to C0 paths (Claude Code `permissions.deny`; target, not built) | Accidental edits during normal work |
| Hooks | A PreToolUse guard (where supported) blocks edits to C0 paths unless the session was started by the owner in "constitution mode" | Edits inside the Core repo |
| Git | Agents never commit to `main`; a `commit-msg` hook (built with the guard in roadmap slice 1.9) rejects C0 changes whose message lacks a reference to the approved change note | Bypasses of the first two |
| Audit | `eos audit`, a thin wrapper over `git log <last-reviewed-tag>..HEAD` on C0/C1 paths, runs in the weekly triage | Anything that slipped through |

Maturity lint (LC-16, *candidate*: does a component's recorded level match its evidence?) will read eval results from the Vault, so it can run only where the Vault is mounted.

This makes silent change *visible within a week* even in harnesses without hooks; it does not make a determined bypass impossible on a single-user machine, and the plan does not pretend otherwise.

## Decision records (ADRs)
Write an ADR for: a new component type or store, an upgrade trigger firing (search engine, orchestrator, database), a change to the adapter strategy, and any deliberate exception to a principle. Other C0 changes are recorded by their *today vs proposed* change note and the commit. Format: context, decision, alternatives considered, consequences, status. ADRs are append-only. A new ADR, or a dated "superseded in part" note, supersedes an old one. Link-only edits are the one exception: when a referenced file moves (for example the Vault move of slice 0.1b), the link is updated in place. The plan's decisions are in [../decisions/INDEX.md](../decisions/INDEX.md), and the evaluation-round decisions are in ADR-0012.

## Conflict resolution
A conflict is two canonical sources that a run cannot satisfy together. The run applies the precedence in [ssot.md §5](ssot.md#5-precedence-when-sources-disagree-at-runtime) and records the conflict. In the weekly triage the owner fixes the losing source (or both), following the C0 row when the fix is C0. When the losing source is a team file, the fix is an overlay note or a question to the owner, never a proposal against the team's files.

## Review cadence
| Cadence | Duration | What |
|---|---|---|
| Weekly | ~15 min | Inbox triage, session-scan cards ([knowledge-lifecycle §7](knowledge-lifecycle.md#7-session-scan--counting-patterns-across-sessions), step 6), promotion queue, conflicts, `eos audit`. |
| Monthly | ~30 min | One generated report from archived run states and eval results: usage, gate bypasses, tokens, AC completion, stale knowledge, deprecation candidates ([../standards/evaluation/field-metrics-and-reviews.md](../standards/evaluation/field-metrics-and-reviews.md)). Every third report adds the constitution check: rule budget, principles, standards, upgrade triggers. |
