# Standards — index

> Load this when you need a standard and want to open only its entry file. Standards are change class C0: canonical, owner-approved, referenced by everything else and never restated. Each one opens with "v0 — target checks": the checks `eos lint` will run once it is built (rows of [evaluation/eval-types.md §1](evaluation/eval-types.md#1-static-checks-layer-1-eos-lint)) and the items judged at review. Which checks run today is stated once, in [rules/index.md](../../rules/index.md); everything else is reference or a *candidate*, promoted only on evidence.

| Standard | Load when you… |
|---|---|
| [skill-authoring/README.md](skill-authoring/README.md) | create, review, split, merge or retire a skill. Part: [best-practices](skill-authoring/best-practices.md), the review checklist for the text of any skill or playbook |
| [playbook-authoring/README.md](playbook-authoring/README.md) | design, write, review or evolve a playbook. Parts: [efficiency](playbook-authoring/efficiency.md) (what each cost lesson paid, and the debt list), [writing-steps](playbook-authoring/writing-steps.md), [gates-and-evidence](playbook-authoring/gates-and-evidence.md), [branching-and-exceptions](playbook-authoring/branching-and-exceptions.md), [definition-of-done](playbook-authoring/definition-of-done.md). Its testing part was merged into [formats-and-runner §3](evaluation/formats-and-runner.md#3-the-minimal-eos-eval-runner) |
| [playbook-prd.md](playbook-prd.md) | write, review or change a playbook PRD under `docs/prd/`, or change a playbook and decide what its PRD says |
| [evaluation.md](evaluation.md) | set or check maturity. Parts: [eval-types](evaluation/eval-types.md) (matrix and the lint check table), [formats-and-runner](evaluation/formats-and-runner.md) (layout, records, runner, replay and field runs, cost caps), [field-metrics-and-reviews](evaluation/field-metrics-and-reviews.md) (collected fields, bounds, deprecation) |
| [knowledge-entry.md](knowledge-entry.md) | write, update, supersede or index a knowledge entry or learning |

Rules (`rules/*.md`), agent profiles and adapters follow the formats in [../architecture/taxonomy.md](../architecture/taxonomy.md), [../architecture/agents-and-orchestration.md §4](../architecture/agents-and-orchestration.md#4-agent-profile-format-harness-neutral-agentsnamemd) and [../architecture/adapters.md](../architecture/adapters.md); they are small enough not to need a separate standard.
