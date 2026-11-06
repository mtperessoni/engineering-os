# Component taxonomy — where does this go?

> Load this when you must decide where a new piece of information or capability belongs, or when reviewing whether a component has the right type. Start with the decision tree. The review of the proposed categories is in [ADR-0003](../decisions/ADR-0003-six-component-types.md).

Six content types (Rule, Skill, Playbook, Agent, Knowledge, Eval) and a set of supporting artifacts. Workflows fold into Playbooks, and memory folds into Knowledge plus Run state.

## Decision tree

Ask in order; stop at the first "yes".

1. Is it only useful until the current delivery ends (plan, progress, handoff, evidence)? → **Run state**
2. Must it hold every time its scope applies, and can it be said in one or two sentences? → **Rule**
3. Is it an end-to-end process toward an outcome, with decisions, gates and a done condition? → **Playbook**
4. Is it a reusable method, technique or tool usage that makes one kind of activity go well? → **Skill**
5. Does the work need its own context window, permissions, model tier or independence from the author? → **Agent**
6. Is it a fact, reference, decision, research note or lesson someone may need to look up? → **Knowledge**
7. Does it verify that a component behaves as intended? → **Eval**

Then choose the **store** (see [stores-and-layout.md](stores-and-layout.md)):
- true for any project and contains no client information → **Core**
- a team-shared truth about one project → that **Project repo**
- personal, confidential, or your own working knowledge of a project → **Vault**

## Type cards

| Type | Location | Versioning | Must not contain |
|---|---|---|---|
| Skill | Core `skills/`; team skill folders; Vault `projects/<id>/skills/` (personal). Agent Skills format, authored by [the skill standard](../standards/skill-authoring/README.md) | Semver in `metadata`; maturity level; C1 once `validated` | Orchestration across capabilities, project facts in a global skill, re-teaching of what models know, copies of rules |
| Agent | Core `agents/<name>.md` (harness-neutral), generated into each harness's format. Only a role profile; see [agents-and-orchestration.md](agents-and-orchestration.md) | C1 | Domain knowledge or methods (skills hold them), copies of rules |
| Knowledge | Core `knowledge/`; Vault `knowledge/` and `projects/<id>/`; project repo `docs/`. Entry format in [../standards/knowledge-entry.md](../standards/knowledge-entry.md), body ≤ 150 lines | Git history; `status` and `review_by`; superseded entries point to their replacement | Imperatives that should be rules, secrets, client data in Core |
| Eval | Definitions colocated in `<component>/evals/`; cross-cutting suites in Core `evals/`. **Results have one home:** Vault `metrics/evals/` (append-only); Core keeps aggregates without project or case IDs. See [../standards/evaluation.md](../standards/evaluation.md) | Case changes logged in `evals/CHANGELOG.md`, never silently regenerated | Client data in Core (client-derived cases live in Vault `projects/<id>/evals/`) |

A skill is worth building when the activity recurs (≥ 3 times) or is high-stakes and evals show the model's default is measurably worse without it. An agent is worth it only for independence, isolation of heavy reading, parallel independent work, restricted permissions or a different model. Agents never run a playbook that dispatches (R1-D6).

### Rule
A short imperative constraint that holds whenever its scope applies. Use it only when violating it causes damage or rework and the model would not do it by default.

- **Fields:** ID (`R-<TOPIC>-NN`; the file each rule lives in is listed in [../roadmap/rules-seed.md](../roadmap/rules-seed.md)), one imperative sentence, `why` (≤ 1 line), scope (`global`, `project:<id>`, path glob, or task kind), override class (`never` = invariant, `project` = a default a project may replace; [project-isolation.md §5](project-isolation.md#5-when-projects-differ--the-variance-model)), enforcement (`prompt`, `hook`, `lint`, `ci`), origin (incident or decision link).
- **Must not contain:** procedures, background essays, examples longer than two lines, restatements of another rule.
- **Examples:** `R-GIT-01` never `git stash/reset/checkout` in a shared tree (global, hook-enforced). A project rule such as "every `t()` call uses `namespace:key`" is path-scoped and team-owned.
- **Location:** Core `rules/`; project repo rule files. A personal per-project difference is an `overrides:` entry or a method delta, never a separate rule file.
- **Versioning:** Core rules are change class **C0** (owner approval of a *today vs proposed* note). Project rules follow the team's review. Rules are exempt from the maturity ladder; adherence cases check the hook-enforced ones.
- **Budget:** the always-loaded core set stays **≤ 15 rules**. Quarterly: a rule never triggered and never violated in field data is a removal candidate.

### Playbook
A gated process that orchestrates skills, rules, agents and human checkpoints to a defined outcome with evidence and a Definition of Done. It is packaged as an Agent Skill with `metadata.eos-kind: playbook`, so harnesses discover it natively. Authored by [the playbook standard](../standards/playbook-authoring/README.md).

- **Must not contain:** a skill's method details, project facts, harness-specific tool names in the core text (capability names only).
- **Examples:** `bug-resolution`, `feature-development`, `code-review`, `security-audit`.
- **Location:** Core `playbooks/`. A project variant extends a core playbook through bindings and extension points, never by copying it ([project-isolation.md §5](project-isolation.md#5-when-projects-differ--the-variance-model)).
- **Versioning:** as Skill; maturity gated by scenario evals and field runs.

## Supporting artifacts (not canonical content)

| Artifact | What it is | Rule |
|---|---|---|
| Adapter | Generated harness entrypoints and config (CLAUDE.md, AGENTS.md, agent files, skill copies) | Never edited by hand; carries a `GENERATED` header with source and hash |
| Index / catalog | Generated lists of components and knowledge with descriptions | Rebuilt by `eos index`; never a source |
| Run state | Plan, progress, handoffs and evidence of one delivery | Lives in the Vault `runs/` (only a size-L plan lives in the project's `changes/`); archived after the delivery once learnings are extracted |
| Template | A fill-in skeleton used by a component | Lives inside the component that owns it (`assets/`) |
| Executable workflow | A harness-specific script that drives a validated playbook deterministically | In the playbook's `workflows/` folder; holds no knowledge; added only after the playbook is `validated` |
| Tool script | Deterministic code (the `eos` CLI, scanner wrappers) | Core `tools/`; tested like code |
| CI gate contract | A deterministic check a project's CI runs: inputs, thresholds, outputs, failure policy. No model runs inside it | Documented in the design of the playbook it backs; built in the project's CI by the team |
