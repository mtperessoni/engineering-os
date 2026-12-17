# Playbook authoring standard

> Load this when you decide whether something is a playbook, or when you start, review, change or retire one. This standard is change class C0 ([governance.md](../../architecture/governance.md)). Each part answers one question and loads only when it comes up ([Parts](#parts--load-when)). Evidence base (archived): [playbooks-and-workflows.md](../../archive/research/playbooks-and-workflows.md).

## v0 — target checks

What `eos lint` will check once it is built, through the rows of the one check table ([eval-types §1](../evaluation/eval-types.md#1-static-checks-layer-1-eos-lint)); until then each is checked at review, except the rows that [rules/index.md](../../../rules/index.md) lists as running today:
1. Declared reads (each know-how line's reference, and a "Read on entry" column where a playbook keeps one) and links resolve; references one level deep (LC-05).
2. No project facts or confidential terms in a Core playbook (LC-06).
3. No near-duplicate paragraph or restated rule (LC-08).
4. The profile's L1 cap fails; the token budgets of [context-loading §1](../../architecture/context-loading.md#1-loading-tiers-and-budgets) for the core and the S0 load warn (LC-03, LC-04).

*Candidate* until a slice builds the check (LC-11..LC-15), each described in words in [definition-of-done.md](definition-of-done.md): trigger-only description, capability names, standard start and finish, report slots, closed graph, typed gates, declared dependencies, declared loops.

Judged at review: the outcome contract ([outcome-contract.md](outcome-contract.md)): a description that says what the playbook produces, when to use it and when not; goal and why, Done when with the proof bars for code work, hard limits with their mechanism, gotchas with their reason and origin, two standing owner stops; know-how lines each with its condition; every applicable rule binding has its element ([§3 of the DoD file](definition-of-done.md#3-owner-rule-map)); claims worded by their evidence status.

A v0 playbook is one `SKILL.md` that holds the contract of [outcome-contract §1](outcome-contract.md#1-the-contract), well under about 5,000 tokens, with two human gates on the happy path, go-ahead and ship ([gates-and-evidence.md GP-06](gates-and-evidence.md#4-where-to-place-gates)), and its success measure in `evals/<name>/README.md`. No step list is required; a short ordered checklist appears only where its order carries a validation. Phases, when a playbook has stops or handoffs, are headings; numbered steps are not required. Every other check is reference or *candidate*, promoted into v0 only on evidence (an origin failure or an eval).

**Against rule accretion (plan 085, D6).** A new rule, hard limit or step enters a playbook only with a measured gain: an eval case red without it, or a field audit's finding. An incident becomes a gotcha only when it recurs. Changes ship in releases, each a git tag read as a cohort ([eval-driven-development §8](../evaluation/eval-driven-development.md#8-the-periodic-field-audit)).

**When `SKILL.md` outgrows its target** (LC-03 warns on the body or on the S0 load; targets, not limits, as [context-loading §1](../../architecture/context-loading.md#1-loading-tiers-and-budgets) says), move detail out before adding anything else:
1. Method detail (a recipe, a host, a route, a template) moves to `references/`, named in `SKILL.md` by one know-how line with its condition (BP-09). The contract, the gotchas and the know-how conditions stay in `SKILL.md`.
2. A shared file every run reads at S0 counts toward the S0 load. Split it the same way: a core every run needs, and parts read on their trigger.

## 1. Definition

A **playbook** is defined once, in the [taxonomy's Playbook card](../../architecture/taxonomy.md#playbook). It is packaged as an Agent Skill: `playbooks/<name>/SKILL.md` with `metadata.eos-kind: "playbook"`, know-how in `references/` read on its condition, templates in `assets/`, cases and the success measure in `evals/`, and, only from `validated`, an executable implementation in `workflows/`.

## 3. Playbook, skill or executable workflow

The three are defined in the [taxonomy](../../architecture/taxonomy.md#skill); this table compares how each is built.

| | Skill | Playbook | Executable workflow |
|---|---|---|---|
| Run contract | Signs none | Signs it | Runs inside its playbook's run |
| Answers | How to do one kind of activity well | How to reach one outcome end to end | How to run a validated playbook's steps deterministically |
| Unit | Method, technique or tool usage | The outcome contract and the gates that decide outcomes | Script or harness workflow file |
| Holds | Steps for one activity, references, scripts | Goal and why, Done when with the proof bars, hard limits, gotchas, owner stops; references read on demand | Only calls to playbook step IDs; no instructions of its own |
| Decides | Nothing outside its activity | What must be true at the end and where the owner decides; the path is the model's | Nothing: it executes decisions the playbook defines |
| Loaded | Body on activation (L2) | `SKILL.md` on activation (L2), each know-how reference when its condition fires (L3) | Not read into context; run by the harness |
| Lives | `skills/<name>/` | `playbooks/<name>/` | `playbooks/<name>/workflows/` |
| Exists from | `draft` | `draft` | Playbook `validated` **and** a measured trigger ([agents-and-orchestration.md §7](../../architecture/agents-and-orchestration.md)) |

A playbook never re-explains an existing skill's method; it names the skill (P4 in [principles.md](../../architecture/principles.md)). A skill never loads a playbook. A method stays inline until an on-evidence slice extracts it into a skill ([R2-D12](../../decisions/ADR-0012-plan-decisions.md)); `eos-requires` lists only components that exist when the run reads them.

## 6. The runtime protocol

Every playbook needs the same run-time mechanics: create or resume run state, record gate evidence and the owner's answers, apply the standard exceptions, write handoffs. The runtime is the run contract and its tools: [`playbooks/_shared/run-contract.md`](../../../playbooks/_shared/run-contract.md) with `tools/run-state/ledger.mjs` (records, canonical schema), `checks.mjs` (the record checks); the delivery playbooks' contract is [`delivery-contract.md`](../../../playbooks/_shared/delivery-contract.md), [`exceptions.md`](../../../playbooks/_shared/exceptions.md) and [`resume.md`](../../../playbooks/_shared/resume.md). A `skill:playbook-runtime` was planned and never built; the run contract replaces it. This standard says how to author against the runtime; the runtime's own files are canonical for its formats.

A playbook adds only what is specific to it: its contract, its own gates and exceptions (`X<n>`), and the references its runs read on demand.

## 7. Which artifact for which work

This section is the rule for this repository's own work. A **product** built with the OS follows [product-docs](../../../playbooks/product/references/product-docs.md). The unit of change is the diff of the rules and the skill text, written in the same commit as the code and tests; no separate requirements document is kept per playbook or per change, because it would compete with the skill text and the code as a second truth.

| Work | Artifact |
|---|---|
| Bug, or refactor (R-DEL-05 size S) | No document: a failing test and the commit body |
| Feature, size S or M | The decision sheet (R-SCOPE-01) with today / becomes rows |
| Size L, or a client must sign off | The sheet, a design review and `changes/NNN-<slug>/plan.md`; when a client signs off, a short pitch (problem, appetite, acceptance items, no-gos) that is frozen at close and never updated |
| New playbook | The only document written before code: its outcome contract ([outcome-contract §1](outcome-contract.md#1-the-contract)), confirmed by the owner |
| Irreversible technical choice | An ADR, dated and never edited |

**Brake.** A delivery whose docs exceed about 15 % of its changed lines stops and cuts something before it continues.

## Parts — load when

| Part | Load when |
|---|---|
| [outcome-contract.md](outcome-contract.md) | First, whenever you write, rewrite, review or audit a playbook or skill: the five pieces, the proof bars, what is left to the model, how a playbook is tested |
| [efficiency.md](efficiency.md) | You write, change or audit a playbook or skill, or one runs slow, spends too many tokens or stops the owner too often |
| [writing-steps.md](writing-steps.md) | You word know-how, a narrow-bridge action (outward, destructive, not repeatable), or what a run reads and when |
| [gates-and-evidence.md](gates-and-evidence.md) | You place a gate, define evidence or word a claim |
| [branching-and-exceptions.md](branching-and-exceptions.md) | You add an exception, route, resume path, handoff, escalation or loop limit, or a run left the happy path |
| [loops.md](loops.md) | You add or change a loop (retry, round, fix-to-green, watch after a push, scheduled job), or a run loops without converging |
| [definition-of-done.md](definition-of-done.md) | Before review, merge or promotion: owner-rule map and maturity criteria |
| [templates/](templates/) | You scaffold a playbook (`SKILL.md.tmpl`) or a report; a run state is made by `ledger.mjs new` from `playbooks/_shared/state.yaml` |

Change notes (today vs proposed): [governance.md](../../architecture/governance.md#change-note-format). Out of scope: maturity levels, eval formats and the runner ([../evaluation.md](../evaluation.md)); skill writing ([../skill-authoring/README.md](../skill-authoring/README.md)); the learning-gate decision table ([knowledge-lifecycle.md](../../architecture/knowledge-lifecycle.md)); the subagent handoff contract ([agents-and-orchestration.md §5](../../architecture/agents-and-orchestration.md)).
