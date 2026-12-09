# Glossary

> Load this when a term or ID prefix in the plan is unfamiliar. One line each; the linked document is canonical.

| Term | Meaning | Canonical |
|---|---|---|
| Core | The shareable repository: rules, skills, playbooks, agent profiles, generic knowledge, standards, evals. No client data | [architecture/stores-and-layout.md](architecture/stores-and-layout.md) |
| Vault | The private repository with one private remote: second brain, per-project overlays, run state, eval results, metrics | same |
| Project-keyed path | A Vault path whose folder names a project (`projects/<id>/`, which holds the project's tickets, metrics and archived memory since plan 011; older roots `tickets/<id>/`, `archive/memory/<id>/` and `metrics/<kind>/<id>/` stay keyed); the only place client data may live | [architecture/stores-and-layout.md](architecture/stores-and-layout.md#vault-remote-and-the-project-boundary) |
| Remote policy | `remote: allowed` or `local-only` per project; local-only paths are git-ignored by the Vault and never pushed | same |
| Project repo | A team-owned codebase; the OS reads it and never forks it | same |
| Rule / Skill / Playbook / Agent / Knowledge / Eval | The six component types | [architecture/taxonomy.md](architecture/taxonomy.md) |
| Runbook | A team's operational document, held as project Knowledge; not a component type | [architecture/taxonomy.md](architecture/taxonomy.md#runbook-not-a-component-type) |
| Workflow | Four senses, none a component type: the executable workflow artifact, the brief's folded category, a harness's multi-agent feature, the skill guide's steps and routes | [architecture/taxonomy.md](architecture/taxonomy.md#workflow-four-senses-none-a-component-type) |
| Adapter | A generated harness file (bootstrap, skill install, agent file); never edited | [architecture/adapters.md](architecture/adapters.md) |
| Profile | A bundle of components installed together for a stack | [architecture/stores-and-layout.md](architecture/stores-and-layout.md) |
| L0–L4 | Loading tiers: bootstrap, discovery, activation, step resources, retrieval | [architecture/context-loading.md](architecture/context-loading.md) |
| OS-controlled budget | ≤ 6,000 always-loaded tokens the OS adds (L0 + OS listing + memory index + project context) | same §1 |
| Scope directories | The active project's overlay plus global and personal knowledge; searches stay inside them | [architecture/project-isolation.md](architecture/project-isolation.md) |
| Routing table | Task kind → playbook lines in the bootstrap | [architecture/context-loading.md](architecture/context-loading.md) §3 |
| `Load:` line | A playbook step's list of what to load when the step starts | same §4 |
| Operational maps | A project's `environment.md` and `conventions.md` | [architecture/project-isolation.md](architecture/project-isolation.md) §2 |
| Gate: check / evidence / human | A command decides / a filled evidence slot decides / the owner decides | [standards/playbook-authoring/gates-and-evidence.md](standards/playbook-authoring/gates-and-evidence.md) |
| Decision sheet | A numbered list of decisions the owner answers inline ("1 ok · 2 B") | same, GT-04 |
| Go-ahead / Ship | The two human gates on a playbook's happy path: before any repository change, and before anything is posted | same; [decisions/ADR-0012-plan-decisions.md](decisions/ADR-0012-plan-decisions.md) R1-D11 |
| G-SCOPE, G-SLICE, G-DOD, G-LEARN | Standard gates: scope, slice stop, Definition of Done, learning | same §3 |
| Learning gate | End-of-task step keeping at most three lessons, project scope by default | [architecture/knowledge-lifecycle.md](architecture/knowledge-lifecycle.md) §2 |
| NOOP / ADD / UPDATE / SUPERSEDE | Write-time consolidation operations for knowledge | [standards/knowledge-entry.md](standards/knowledge-entry.md) §4 |
| Promotion | Moving a lesson from a project to Core: rewritten, scanned, owner-approved, traceable | [architecture/knowledge-lifecycle.md](architecture/knowledge-lifecycle.md) §4 |
| Maturity / Field run | draft → experimental → validated → production → deprecated → retired / using a component on a real task, with its run state archived as evidence | [standards/evaluation.md](standards/evaluation.md#maturity-levels) |
| Diagnosis-only replay | A historical bug at its pre-fix commit, run up to the go-ahead sheet and graded against the real fix | ADR-0012 R2-D1 |
| Walking skeleton | Phase 0: the thinnest end-to-end version used on real work | [archive/roadmap/phase-0-walking-skeleton.md](archive/roadmap/phase-0-walking-skeleton.md) |
| On evidence / Trigger-gated | A slice built only when a field run or eval shows the need, or when a later phase's design requires it / a phase or slice built only when its trigger fires | [roadmap/INDEX.md](roadmap/INDEX.md) (Conventions) |
| Candidate | A standard item or design section kept as reference, not enforced or maintained until evidence promotes it | [standards/INDEX.md](standards/INDEX.md), [designs/INDEX.md](designs/INDEX.md) |
| A, A-BFF, B, C | Project letters used in Core-bound text; the real names live only in the Vault | [roadmap/INDEX.md](roadmap/INDEX.md) (Conventions) |
| 1* / S1–S8 | The MVP subset of Phase 1's slices / success criteria of the whole Engineering OS | [roadmap/INDEX.md](roadmap/INDEX.md) |
| Route S / M / L / V | A playbook's size path: small, medium, large (contract or data change), V = rerun after a deploy | design READMEs |
| S0.n, P1…P5, SF, G2.8 | Step, phase, finish and gate IDs inside a playbook | [standards/playbook-authoring/writing-steps.md](standards/playbook-authoring/writing-steps.md) |
| LC-nn | Rows of the one lint-check table | [standards/evaluation/eval-types.md](standards/evaluation/eval-types.md) §1 |
| PB-DOD-nn | Definition-of-Done items for playbooks | [standards/playbook-authoring/definition-of-done.md](standards/playbook-authoring/definition-of-done.md) |
| GT-, HO-, X-, CR-GAP- | Gate rules, handoff rules, standard exceptions, design gap IDs | playbook standard parts; design `gaps.md` files |
| EP-… | An extension point: a playbook slot where a project supplies its delta by the variance model (e.g. EP-repro-suite) | [architecture/project-isolation.md](architecture/project-isolation.md#5-when-projects-differ--the-variance-model); design READMEs |
| Bindings | A project's parameter values (`bindings:` in `project.yaml`) that components read at the step that needs them; the designs' `bindings.md` files are the first inventory and now live in the Vault (`os-plan/designs/`) | [architecture/project-isolation.md](architecture/project-isolation.md#5-when-projects-differ--the-variance-model) |
| Variance model | The five kinds of project difference (fact, parameter, method delta, exclusive method, adapter), with one mechanism each. A rule is invariant (`override: never`, only made stricter) or default (`override: project`, replaceable in `overrides:` or by a team rule) | same |
| Reserved ids | `personal` (repositories listed in Vault `projects/personal/project.yaml`) and `core` (Core's own synthetic cases); an unregistered repository writes only to `inbox/unregistered/` and its session logs to `projects/_unregistered/tickets/` | [architecture/stores-and-layout.md](architecture/stores-and-layout.md#vault-remote-and-the-project-boundary) rule 3 |
| `[[id]]` | A link to a knowledge entry by its `id`, which is its file name | [standards/knowledge-entry.md](standards/knowledge-entry.md) §1 |
| Retrieval protocol | Search the indexes, fall back to the root index's aliases, open ≤ 3 entries, follow ≤ 1 link | [architecture/context-loading.md](architecture/context-loading.md) §3 |
| Session scan | The weekly `eos scan`: counts patterns across sessions and writes candidate cards for the triage | [architecture/knowledge-lifecycle.md](architecture/knowledge-lifecycle.md) §7 |
| C0–C3 | Change classes: constitution, production, working, ephemeral | [architecture/governance.md](architecture/governance.md) |
| R-… IDs | The owner's operating rules; merged and trigger-loaded IDs are listed in the index | [../rules/index.md](../rules/index.md) |
| R1-Dn … R4-Dn, A-Dn | Plan decisions from the evaluation and revision rounds and the plan audit; ADR-0012 gives each one in a line | [decisions/ADR-0012-plan-decisions.md](decisions/ADR-0012-plan-decisions.md) |
| OD-n | Open decisions for the owner, each with a default, or none when it changes an owner rule | [roadmap/INDEX.md](roadmap/INDEX.md) |
| LL suite / ADP tests | Lazy-loading checks / harness adapter checks | [architecture/context-loading.md](architecture/context-loading.md) §7, [architecture/adapters.md](architecture/adapters.md) §3 |
| `eos` | The small CLI that generates, checks and measures | [architecture/stores-and-layout.md](architecture/stores-and-layout.md) |
