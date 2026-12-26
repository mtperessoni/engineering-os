# Component taxonomy — where does this go?

> Load this when you must decide where a new piece of information or capability belongs, or when reviewing whether a component has the right type. Start with the decision tree. The review of the proposed categories is in [ADR-0003](../decisions/ADR-0003-six-component-types.md).

Six content types (Rule, Skill, Playbook, Agent, Knowledge, Eval) and a set of supporting artifacts. Workflows fold into Playbooks, and memory folds into Knowledge plus Run state.

## Decision tree

Ask in order; stop at the first "yes".

1. Is it only useful until the current delivery ends (plan, progress, handoff, evidence)? → **Run state**
2. Must it hold every time its scope applies, and can it be said in one or two sentences? → **Rule**
3. Is it an end-to-end process toward an outcome that needs a run of its own, with run state, gates, evidence and a done condition (a run's contract)? → **Playbook**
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
| Eval | Definitions colocated in `<component>/evals/`; cross-cutting suites in Core `evals/`. **Results have one home:** Vault `projects/<id>/metrics/evals/`, or `metrics/evals/core/` for Core's synthetic cases (append-only); Core keeps aggregates without project or case IDs. See [../standards/evaluation.md](../standards/evaluation.md) | Case changes logged in `evals/CHANGELOG.md`, never silently regenerated | Client data in Core (client-derived cases live in Vault `projects/<id>/evals/`) |

### Skill
The method for one kind of activity (tree item 4), in the Agent Skills format ([ADR-0004](../decisions/ADR-0004-playbooks-as-agent-skills.md)). It signs no contract of a run: it opens no run folder, records no gates and decides nothing outside its activity. One exception, `feature-development`, keeps a small run record of gates and answers because its work can span sessions, and still signs no contract. Its location, versioning and limits are in the table above.

A skill is worth building when the activity recurs (≥ 3 times) or is high-stakes and evals show the model's default is measurably worse without it. An agent is worth it only for independence, isolation of heavy reading, parallel independent work, restricted permissions or a different model. Agents never run a playbook that dispatches (R1-D6).

### Rule
A short imperative constraint that holds whenever its scope applies. Use it only when violating it causes damage or rework and the model would not do it by default.

- **Fields:** ID (`R-<TOPIC>-NN`; the file each rule lives in is listed in [../../rules/index.md](../../rules/index.md)), one imperative sentence, `why` (≤ 1 line), scope (`global`, `project:<id>`, path glob, or task kind), override class (`never` = invariant, `project` = a default a project may replace; [project-isolation.md §5](project-isolation.md#5-when-projects-differ--the-variance-model)), enforcement (`prompt`, `hook`, `lint`, `ci`), origin (incident or decision link).
- **Must not contain:** procedures, background essays, examples longer than two lines, restatements of another rule.
- **Examples:** `R-GIT-01` never `git stash/reset/checkout` in a shared tree (global, hook-enforced). A project rule such as "every `t()` call uses `namespace:key`" is path-scoped and team-owned.
- **Location:** Core `rules/`; project repo rule files. A personal per-project difference is an `overrides:` entry or a method delta, never a separate rule file.
- **Versioning:** Core rules are change class **C0** (owner approval of a *today vs proposed* note). Project rules follow the team's review. Rules are exempt from the maturity ladder; adherence cases check the hook-enforced ones.
- **Budget:** the always-loaded core set stays **≤ 15 rules**. Quarterly: a rule never triggered and never violated in field data is a removal candidate.

### Playbook
A skill that signs a contract of the run ([delivery](../../playbooks/_shared/delivery-contract.md) or [review](../../playbooks/_shared/review-contract.md)), or states its own. It opens or resumes a run folder, records its steps, gates, evidence and the owner's answers in the run's ledger, stops at human checkpoints, and ends at a Definition of Done. Between those points it orchestrates skills, rules and agents toward one kind of verifiable outcome. It is packaged as an Agent Skill with `metadata.eos-kind: playbook`, so harnesses discover it natively. Authored by [the playbook standard](../standards/playbook-authoring/README.md).

- **In SRE terms:** it works at the task level, the level SRE calls a runbook, and adds human decision gates; it is not a response-level incident playbook. In this OS, "runbook" keeps the narrower meaning of the card below.
- **Must not contain:** a skill's method details, project facts, harness-specific tool names in the core text (capability names only).
- **Examples:** `bug-resolution`, `code-review`, `security-audit`.
- **Location:** Core `playbooks/`. A project variant extends a core playbook through bindings and extension points, never by copying it ([project-isolation.md §5](project-isolation.md#5-when-projects-differ--the-variance-model)).
- **Versioning:** as Skill; maturity gated by scenario evals and field runs.

### Runbook (not a component type)
A team's operational document, for example how to deploy, restore or rotate a key. It is project Knowledge, kept in the project repo's `docs/` ([project-isolation.md](project-isolation.md)). A playbook that needs one links to it and never copies it.

### Workflow (four senses, none a component type)
- **Executable workflow:** the supporting artifact of that name ([Supporting artifacts](#supporting-artifacts-not-canonical-content)).
- **The brief's "Workflow" category:** folded into Playbook ([ADR-0003](../decisions/ADR-0003-six-component-types.md)); the decision tree decides whether such a process is a playbook or a skill.
- **A harness's multi-agent workflow feature:** orchestration a harness offers, used to build the OS (for example plans 001, 002 and 004) and not one of its components. Placed inside a playbook's `workflows/` folder, it is the first sense.
- **"Workflow" in Anthropic's skill guide:** the steps and routes inside one skill or playbook (BP-03, BP-14 and BP-16 in [best-practices.md](../standards/skill-authoring/best-practices.md)).

## Supporting artifacts (not canonical content)

| Artifact | What it is | Rule |
|---|---|---|
| Adapter | Generated harness entrypoints and config (CLAUDE.md, AGENTS.md, agent files, skill copies) | Never edited by hand; carries a `GENERATED` header with source and hash |
| Index / catalog | Generated lists of components and knowledge with descriptions | Rebuilt by `eos index`; never a source |
| Run state | Plan, progress, handoffs and evidence of one delivery | Lives in the Vault `projects/<id>/tickets/<subject>/runs/` (only a size-L plan lives in the project's `changes/`); archived after the delivery once learnings are extracted |
| Template | A fill-in skeleton used by a component | Lives inside the component that owns it (`assets/`) |
| Executable workflow | A harness-specific script that drives a validated playbook deterministically | In the playbook's `workflows/` folder; holds no knowledge; added only after the playbook is `validated` |
| Tool script | Deterministic code (the `eos` CLI, scanner wrappers) | Core `tools/`; tested like code |
| CI gate contract | A deterministic check a project's CI runs: inputs, thresholds, outputs, failure policy. No model runs inside it | Documented in the design of the playbook it backs; built in the project's CI by the team |
