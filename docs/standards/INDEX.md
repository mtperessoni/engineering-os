# Standards — index

> Load this when you need a standard and want to open only its entry file. Standards are change class C0: canonical, owner-approved, referenced by everything else and never restated. Each one opens with "v0 — target checks": the checks `eos lint` will run once it is built (rows of [evaluation/eval-types.md §1](evaluation/eval-types.md#1-static-checks-layer-1-eos-lint)) and the items judged at review. Today only the commit and push hooks run checks (LC-06 client terms, LC-07 gitleaks, LC-23 the Vault project boundary), plus `tools/doc-audit/check.mjs` for documents, which the Core pre-commit runs on the staged ones ([rules/index.md](../../rules/index.md)); everything else is reference or a *candidate*, promoted only on evidence.

| Standard | Load when you… |
|---|---|
| [skill-authoring/README.md](skill-authoring/README.md) | create, review, split, merge or retire a skill. Part: [best-practices](skill-authoring/best-practices.md), the review checklist for the text of any skill or playbook |
| [playbook-authoring/README.md](playbook-authoring/README.md) | design, write, review or evolve a playbook. Parts: [writing-steps](playbook-authoring/writing-steps.md), [gates-and-evidence](playbook-authoring/gates-and-evidence.md), [branching-and-exceptions](playbook-authoring/branching-and-exceptions.md), [definition-of-done](playbook-authoring/definition-of-done.md). Its testing part was merged into [formats-and-runner §3](evaluation/formats-and-runner.md#3-the-minimal-eos-eval-runner) |
| [evaluation.md](evaluation.md) | set or check maturity. Parts: [eval-types](evaluation/eval-types.md) (matrix and the lint check table), [formats-and-runner](evaluation/formats-and-runner.md) (layout, records, runner, replay and field runs, cost caps), [field-metrics-and-reviews](evaluation/field-metrics-and-reviews.md) (collected fields, bounds, deprecation) |
| [knowledge-entry.md](knowledge-entry.md) | write, update, supersede or index a knowledge entry or learning |

Rules (`rules/*.md`), agent profiles and adapters follow the formats in [../architecture/taxonomy.md](../architecture/taxonomy.md), [../architecture/agents-and-orchestration.md §4](../architecture/agents-and-orchestration.md#4-agent-profile-format-harness-neutral-agentsnamemd) and [../architecture/adapters.md](../architecture/adapters.md); they are small enough not to need a separate standard.
