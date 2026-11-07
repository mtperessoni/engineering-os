# Skill best practices: the review checklist

> Load this when you write, review or revise the text of a skill or a playbook (both are defined in the [taxonomy](../../architecture/taxonomy.md#skill)). It is the checklist form of Anthropic's [Skill authoring best practices](https://platform.claude.com/docs/en/agents-and-tools/agent-skills/best-practices): one line per recommendation, the check that enforces it here, and where we deliberately differ. The guide itself is the source; open the linked section for the reasoning and examples, which are not restated here. Change class C0 ([governance.md](../../architecture/governance.md)).

## How to use it

- **At review:** walk the items in order and record each as pass, finding or n.a., citing `file:line`. A finding names the smallest fix and a severity: High when it causes wrong behaviour or wastes tokens on every run, Medium, Low.
- **M items** are mechanical. Each names its lint row in [eval-types §1](../evaluation/eval-types.md#1-static-checks-layer-1-eos-lint). Rows that [rules/index.md](../../../rules/index.md) does not list as running are checked at review.
- **R items** are judged at review. Where our own standards already decide the question, the "Here" column says so, and that standard wins.
- **Audit record:** the first full pass over the five playbooks and the project is in [changes/005-skill-best-practices/audit/](../../../changes/005-skill-best-practices/audit/).

## Discovery

| ID | Kind | Check | Here | Guide section |
|---|---|---|---|---|
| BP-01 | M, R | Name: lowercase letters, digits and hyphens, at most 64 characters, no XML tag, no reserved word (`anthropic`, `claude`) anywhere in it. Judged at review: not vague (`helper`, `utils`), one naming pattern across the collection | LC-01 checks the characters and the reserved *prefixes* only; a reserved word inside the name (`my-claude-tools`) is not caught yet. We use noun phrases (`bug-resolution`), which the guide accepts as an alternative to gerunds | [Naming conventions](https://platform.claude.com/docs/en/agents-and-tools/agent-skills/best-practices#naming-conventions) |
| BP-02 | M | Description: non-empty, at most 1,024 characters, no XML-like tags (no `<placeholder>`), third person | LC-02 (length; warns above 300), LC-24 (tags and person). The 300 warning stays on purpose (owner, 2026-11-07): every installed description is paid in every session, so trigger phrasings are kept to the few that route, not a list of examples | [Writing effective descriptions](https://platform.claude.com/docs/en/agents-and-tools/agent-skills/best-practices#writing-effective-descriptions) |
| BP-03 | R | The description says what the skill does and when to use it, with the key terms a request would contain | **Deliberate difference:** the guide's examples open with the "what" in the third person ("Extracts text…"). Our form is fixed by LC-02 and LC-11: it opens with "Use when", has one "Do not use when" sentence naming the alternative, and describes no workflow. The "what" goes in the same sentences as the triggers | [Writing effective descriptions](https://platform.claude.com/docs/en/agents-and-tools/agent-skills/best-practices#writing-effective-descriptions) |

## Concision and freedom

| ID | Kind | Check | Here | Guide section |
|---|---|---|---|---|
| BP-04 | R | Only what Claude does not already know. Flag paragraphs that explain general concepts or justify themselves | The same test as the opening line of the [README](README.md) ("models know it") | [Concise is key](https://platform.claude.com/docs/en/agents-and-tools/agent-skills/best-practices#concise-is-key) |
| BP-05 | R | Degrees of freedom match fragility: prose heuristics where many approaches are valid; an exact command or script, with "do not modify", where the step is fragile, destructive, outward or ordered | Outward actions are always low freedom ([R-OUT-01], the playbooks' `outward.md`) | [Set appropriate degrees of freedom](https://platform.claude.com/docs/en/agents-and-tools/agent-skills/best-practices#set-appropriate-degrees-of-freedom) |
| BP-06 | R | One default with an escape hatch, never a menu of equivalent options | — | [Avoid offering too many options](https://platform.claude.com/docs/en/agents-and-tools/agent-skills/best-practices#avoid-offering-too-many-options) |
| BP-07 | R | One term per concept across the skill and its references; IDs follow one scheme | Step, gate and evidence IDs follow the playbook standard | [Use consistent terminology](https://platform.claude.com/docs/en/agents-and-tools/agent-skills/best-practices#use-consistent-terminology) |

## Structure and progressive disclosure

| ID | Kind | Check | Here | Guide section |
|---|---|---|---|---|
| BP-08 | M | SKILL.md body at most 500 lines; the [overview](https://platform.claude.com/docs/en/agents-and-tools/agent-skills/overview#how-skills-work) puts the Level-2 body under 5,000 tokens | LC-03 is stricter and counts tokens, because our lines are long: the budgets of [context-loading §1](../../architecture/context-loading.md#1-loading-tiers-and-budgets), the S0 load included. `check.mjs` warns on them (`skill-size`, `s0-load`) | [Token budgets](https://platform.claude.com/docs/en/agents-and-tools/agent-skills/best-practices#token-budgets) |
| BP-09 | R | SKILL.md is an overview. Detail that only some tasks need lives in a reference read on its condition | LC-14 (each reference linked from a step with its condition). Ours: a shared file every run reads at step 0 counts as part of the body | [Progressive disclosure patterns](https://platform.claude.com/docs/en/agents-and-tools/agent-skills/best-practices#progressive-disclosure-patterns) |
| BP-10 | M | References one level deep from SKILL.md | LC-05 | [Avoid deeply nested references](https://platform.claude.com/docs/en/agents-and-tools/agent-skills/best-practices#avoid-deeply-nested-references) |
| BP-11 | M | A reference file over 100 lines starts with a table of contents | LC-25, which also covers `docs/` and `rules/`, since agents read them whole too | [Structure longer reference files with a table of contents](https://platform.claude.com/docs/en/agents-and-tools/agent-skills/best-practices#structure-longer-reference-files-with-a-table-of-contents) |
| BP-12 | M | Descriptive file names; forward slashes in every path | LC-26 (separators); absolute machine paths are LC-18; names are judged at review | [Avoid Windows-style paths](https://platform.claude.com/docs/en/agents-and-tools/agent-skills/best-practices#avoid-windows-style-paths) |
| BP-13 | M | No date-bound instruction (`before <date> use …`); legacy behaviour goes in an "Old patterns" section | LC-27. Metadata dates (`eos-review-by`) and dated examples are exempt | [Avoid time-sensitive information](https://platform.claude.com/docs/en/agents-and-tools/agent-skills/best-practices#avoid-time-sensitive-information) |

## Workflows and feedback loops

| ID | Kind | Check | Here | Guide section |
|---|---|---|---|---|
| BP-14 | R | Complex work is a clear sequence of steps; a long one offers a checklist the model copies and ticks | Playbooks: numbered steps ([playbook standard](../playbook-authoring/README.md)); none offers a copyable checklist yet | [Use workflows for complex tasks](https://platform.claude.com/docs/en/agents-and-tools/agent-skills/best-practices#use-workflows-for-complex-tasks) |
| BP-15 | R | Quality-critical steps loop: run the check, fix, repeat; proceed only when it passes | Playbooks: gates with a predicate over evidence ([gates-and-evidence](../playbook-authoring/gates-and-evidence.md)) | [Implement feedback loops](https://platform.claude.com/docs/en/agents-and-tools/agent-skills/best-practices#implement-feedback-loops) |
| BP-16 | R | Decision points route to sub-workflows; large branches live in their own files | Playbooks: routes and exceptions ([branching-and-exceptions](../playbook-authoring/branching-and-exceptions.md)) | [Conditional workflow pattern](https://platform.claude.com/docs/en/agents-and-tools/agent-skills/best-practices#conditional-workflow-pattern) |
| BP-17 | R | Batch, destructive or high-stakes work is plan, validate, execute: a structured plan file is checked, ideally by a script, before it is applied | Approved-file lists are checked by `checks.mjs files` | [Create verifiable intermediate outputs](https://platform.claude.com/docs/en/agents-and-tools/agent-skills/best-practices#create-verifiable-intermediate-outputs) |
| BP-18 | R | Templates for strict output formats, with their strictness stated; input and output examples where style matters | Playbooks keep sheets in `assets/` and worked examples in `references/` | [Template pattern](https://platform.claude.com/docs/en/agents-and-tools/agent-skills/best-practices#template-pattern), [Examples pattern](https://platform.claude.com/docs/en/agents-and-tools/agent-skills/best-practices#examples-pattern) |
| BP-28 | R | Examples are concrete, not abstract: a filled input and output, not a description of one | A worked example is a filled `example-*.md`; a template with only `{slots}` is not an example | [Checklist for effective Skills](https://platform.claude.com/docs/en/agents-and-tools/agent-skills/best-practices#checklist-for-effective-skills) |

## Scripts

| ID | Kind | Check | Here | Guide section |
|---|---|---|---|---|
| BP-19 | R | A deterministic, fragile or repeated operation is a utility script, not prose the model re-derives on every run | A mechanical check is a script, hook or lint ([README](README.md#the-gate-no-skill-without-a-measured-gap)) | [Provide utility scripts](https://platform.claude.com/docs/en/agents-and-tools/agent-skills/best-practices#provide-utility-scripts) |
| BP-20 | R | Each script use states the intent: run it, or read it as reference | — | [Provide utility scripts](https://platform.claude.com/docs/en/agents-and-tools/agent-skills/best-practices#provide-utility-scripts) |
| BP-21 | R | Scripts handle their errors instead of punting to the model, justify every constant, print specific error messages and state their dependencies | Tools are Node with no dependencies, and their tests run offline ([R-TEST-01]) | [Solve, don't defer](https://platform.claude.com/docs/en/agents-and-tools/agent-skills/best-practices#solve-dont-defer) |
| BP-27 | R | Required packages are listed in SKILL.md and verified available; nothing assumes a tool is installed | Tools are Node with no dependencies; a playbook's `compatibility` field names what it needs | [Package dependencies](https://platform.claude.com/docs/en/agents-and-tools/agent-skills/best-practices#package-dependencies) |
| BP-29 | R | Each script is documented where it lives: what it does, its inputs, its outputs and exit codes, in its header or `--help` | Our tools open with a usage header (for example `tools/doc-audit/check.mjs`) | [Checklist for effective Skills](https://platform.claude.com/docs/en/agents-and-tools/agent-skills/best-practices#checklist-for-effective-skills) |
| BP-30 | R | When an input can be rendered as an image (a PDF page, a UI), the skill renders it and has the model look at it | n.a. today: no skill or playbook reads visual input; review it when one does | [Use visual analysis](https://platform.claude.com/docs/en/agents-and-tools/agent-skills/best-practices#use-visual-analysis) |
| BP-22 | R | MCP tools are named fully qualified (`Server:tool`) | **Deliberate difference:** canonical files name capabilities by role and never name a product tool (LC-13), so the rule can only apply to generated installs. Planned, not built: `tools/install-skill.mjs` does not write tool names today | [MCP tool references](https://platform.claude.com/docs/en/agents-and-tools/agent-skills/best-practices#mcp-tool-references) |

## Evaluation and iteration

| ID | Kind | Check | Here | Guide section |
|---|---|---|---|---|
| BP-23 | R | Evaluations come before extensive text: at least 3 scenarios, a baseline measured without the skill, expected behaviours listed | For skills, stricter here: no skill without a measured gap ([README](README.md#the-gate-no-skill-without-a-measured-gap)). For playbooks, [evaluation.md](../evaluation.md) accepts "no component, or previous version" as the baseline, so a playbook can pass with no run without it: a difference from the guide, open in plan 005 slice 5 | [Build evaluations first](https://platform.claude.com/docs/en/agents-and-tools/agent-skills/best-practices#build-evaluations-first) |
| BP-24 | R | Tested on every model tier it will run on: enough guidance for the smallest, no over-explaining for the largest | Record the tier in each eval result ([formats-and-runner](../evaluation/formats-and-runner.md)) | [Test with all models you plan to use](https://platform.claude.com/docs/en/agents-and-tools/agent-skills/best-practices#test-with-all-models-you-plan-to-use) |
| BP-25 | R | Iterate from observed use: watch the read order, missed links, sections read on every run and files never read | Field metrics and reviews ([field-metrics-and-reviews](../evaluation/field-metrics-and-reviews.md)) | [Observe how Claude navigates Skills](https://platform.claude.com/docs/en/agents-and-tools/agent-skills/best-practices#observe-how-claude-navigates-skills) |
| BP-26 | R | Develop with two instances: one helps write and refine the skill, a fresh one with the skill loaded runs real tasks; bring what it missed back to the first, and gather teammates' use | Our evals run the skill in a fresh session; the final review goes to a separate agent ([R-AGT-01]) | [Develop Skills iteratively with Claude](https://platform.claude.com/docs/en/agents-and-tools/agent-skills/best-practices#develop-skills-iteratively-with-claude) |

[R-OUT-01]: ../../../rules/core.md
[R-TEST-01]: ../../../rules/core.md
[R-AGT-01]: ../../../rules/delivery.md
