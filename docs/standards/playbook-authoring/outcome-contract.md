# Outcome contract: what a playbook states and what it leaves to the model

> Load this when you write, rewrite, review or audit a playbook or a skill, before any other part of the playbook standard: it decides what the text says at all, and the other parts say how to word what remains. Origin: plan 076, from the 2025-2026 practice of Anthropic, its engineers and practitioners ([Sources](#sources)) and the audits in `changes/076-outcome-contracts/audit/`. Change class C0 ([governance.md](../../architecture/governance.md)).

## Contents
1. [The contract](#1-the-contract)
2. [The proof bars](#2-the-proof-bars)
3. [Freedom follows fragility](#3-freedom-follows-fragility)
4. [Depth follows risk; proof never follows size](#4-depth-follows-risk-proof-never-follows-size)
5. [Wording](#5-wording)
6. [How a playbook is tested](#6-how-a-playbook-is-tested)
7. [Build to delete](#7-build-to-delete)
8. [Sources](#sources)

## 1. The contract

The frontmatter `description` opens with "Use when" and the key trigger terms, folds what the skill produces into the same sentences in a few words, and ends with one "Do not use when …; use <neighbour>." sentence naming the nearest neighbour that takes the ask instead. It describes no workflow and stays at or under about 300 characters (`docs/standards/skill-authoring/best-practices.md` BP-02, BP-03; LC-02, LC-11). It carries the whole trigger, so it is tested with near-miss asks (§6). These trigger rules bind a model-invoked skill: a playbook below invocable maturity ships with `disable-model-invocation: true` (`tools/install-skill.mjs`), the harness keeps its description out of the model's context and the owner starts it by name, so until it is promoted its description is one "Use when" line for people.

A playbook's `SKILL.md` body then opens with five pieces, in this order. They are what the model cannot infer; everything else is the model's call.

| Piece | Answers | Held by |
|---|---|---|
| **Goal and why** | Where the run arrives, and why the owner wants it that way | One or two sentences |
| **Done when** | The checks the run passes itself, and the evidence each leaves | Tools that refuse a gate whose evidence is missing (`tools/run-state/checks.mjs`, `verify.mjs`); the proof bars of §2 |
| **Hard limits** | What must not happen, each with its reason | A hook, a permission, a tool that asks, or a check; prose only when no mechanism exists yet, and then the line says so |
| **Gotchas** | Facts the model cannot know and mistakes already paid for, each with its reason and origin | A short list; detail in a reference read on its condition |
| **Stops** | Where the owner decides | The plan (go-ahead) and the ship. Anything else that needs the owner is a trigger, "ask at once when …" ([R-ASK-01]), not a standing stop; a third standing stop names the failure that paid for it |

After the contract come two optional pieces:
- **Know-how**: one line per reference, each with its condition ("read `references/reproduction.md` when the first attempt is not red"), never a bare list of topics, because a reference loads only when the model recognises its trigger.
- **Example**: one concrete worked example where the hardest judgment of the run is easy to get wrong (a failing assertion that counts as a reproduction beside one that does not), inline or in a reference, because one example steers better than a paragraph that describes it.

The rest of the playbook is reference: recipes, templates, host and tool formats. A run reads them when it needs them. They describe how work can be done well; they do not order the model to do it one way. No step list is required. A short ordered checklist belongs only where the order itself carries a validation (a gate that must pass before an irreversible step).

**What stays in `SKILL.md`.** The contract, the gotchas and the know-how conditions stay in `SKILL.md`, never behind a reference, because a run may not recognise the trigger to load them. The body stays well under about 5,000 tokens, because after a compaction the harness re-attaches only the first 5,000 tokens of each invoked skill and none of the references read mid-run. These sizes are targets the budget report shows, never a failing check.

**Where the skill's success is measured.** Each playbook states, in `evals/<name>/README.md` and never in the text a run loads, one measurable sentence of what success means (for example: pass rate on its cases against the run without the skill, cost and minutes per run, owner turns), its targets, and which eval cases and field metrics read them ([field metrics](../evaluation/field-metrics-and-reviews.md)).

**What the contract leaves to the model:** the order of work beyond what evidence requires (a red test exists before a fix because the fix is judged against it; a map need not precede a plan), how to investigate, how many subagents to use and which, how to word messages, and what to record beyond gate evidence. A playbook may give a default for any of these, with its reason, and the run may depart from it, saying why in its report.

## 2. The proof bars

Every playbook that changes or tests code holds these three in its Done when. They are owner invariants: a rewrite keeps or strengthens them and never lowers them ([R-TEST-03], [R-EVID-01]). Only the owner's recorded decision changes a bar, with the plan that records it (plan 096 replaced P-REGRESSION's full suite with the touched modules' tests).

| Bar | What it means | Evidence |
|---|---|---|
| **P-AC** | Every acceptance criterion of the ticket, including those changed in its comments, is satisfied by the code at the commit that ships | Each criterion maps to a test (unit, integration, e2e) that the verification tool ran green at the shipping SHA, or to the owner's recorded manual check; a criterion with neither is named on the ship sheet and leaves the bar unmet |
| **P-DESIGN** | For user-facing changes, the built UI matches the design source the ticket or project binds (a design tool through its connector or export, the design system's tokens, a spec in the ticket, or an image the owner supplies): layout, spacing, size, colour, radius, type, on the touched screens, on the bound frames, at the states and widths those frames show (plan 079, decision 4) | A parity check the project's own e2e runner executes, asserting the values read from the design source against the rendered values (measured through the e2e kit's adapter, whatever the platform), rerun by the verification tool at the shipping SHA; an image comparison covers structure and order only. A state no frame shows has no parity row: one a criterion names is proven by that criterion's end-to-end test, and the touched areas' regression specs guard the rest (plan 079, decision 4). With no design source the run says so at the plan, and the ship sheet and verdict show it; the owner decides whether that is acceptable. Work with no user interface has no design bar; its touched-flow proof is an API or job-level e2e |
| **P-REGRESSION** | The change introduces no new failure | A regression or acceptance test red at the base for the stated reason, green at the shipping HEAD; the touched modules' tests, the related tests, lint, types and build green at that HEAD, every failure present in the base (no full suite for a change inside one module unless the owner asks: `working-defaults.md` §8, T-B1); e2e of the touched flows green; an independent review of the diff that ships with no open Critical or High |

The proof runs at the commit that ships. A commit that moves after the proof (a merge from the base, a review fix) reruns every proof its change can affect, and the review covers it; a proof that cannot be rerun is named on the ship sheet and leaves its bar unmet.

The playbook names capabilities by role (the project's e2e runner, its design source, its test command) and reads them from the project's bindings; it names no framework, runner, platform or design vendor ([skill-authoring](../skill-authoring/README.md#where-a-skill-lives)).

**What a tool may refuse.** A check refuses a gate only when an outcome is unmet (a proof bar without its evidence at the shipping SHA) or a hard limit would be crossed. It never refuses for method: which steps ran, in what order, in what words. Its message says what is missing and how to proceed.

## 3. Freedom follows fragility

Prescribe exactly only on the narrow bridge: steps that are fragile, irreversible, outward or strictly ordered. Give intent and reason everywhere else.

| Narrow bridge: exact, held by a tool | Open field: intent, reason, a default |
|---|---|
| Push, PR, tracker or chat writes, merges, deploys ([R-OUT-01]) | How to reproduce, investigate and diagnose |
| Git in a shared tree, process kills, worktree removal ([R-GIT-01], [R-OPS-01]) | Which files to read and in what order |
| Credentials, accounts, tenants, production ([R-ACCT-01]) | How many subagents, of which type, on which tier |
| Safety nets ([R-SAFE-01]) | How to word sheets, replies and reports |
| Tool formats a command refuses (ledger lines, host payloads) | What to record beyond the gate evidence |

A rule with no exception belongs in a hook, a permission or a tool that refuses; prose alone is a guideline the model may judge inapplicable.

## 4. Depth follows risk; proof never follows size

The proof bars hold for every change, a two-line fix included (plan 073, principle 6). What scales with risk is the ceremony around them: whether a map or a separate plan draft is worth a subagent, how long the go-ahead sheet is, how wide the QA hunt goes, how many owner questions the plan carries. The run proposes the depth on the go-ahead sheet with its reason; the owner's answer settles it.

## 5. Wording

- State the intent and the reason: "Run the e2e of the touched flows at the shipping HEAD, because a review fix can break a flow the first run proved." The reason lets the model handle the case nobody listed.
- No capitals, no "CRITICAL", no stacked "never". Current models over-apply emphatic rules; a hard limit is held by its mechanism, and its sentence only names it.
- One default with its escape hatch, not a menu of options and not a fixed count. A number (a ceiling, a timeout) belongs where a loop must end or a tool needs it, and it is the default, not a law.
- Each fact once ([R-SSOT-01]): a playbook cites a rule or a shared file and never restates it.
- A Gotchas entry reads: what goes wrong, why, and what works instead, with its origin as a short tag, `(plan 061)` or `(run 2026-12-08)`. It replaces the step that the incident would otherwise have added. The tag is the only history a run loads: the narrative of the incident (minutes lost, who found it, which review) stays in the plan it cites.
- Say what to do rather than what to avoid, except in Hard limits, and use one term per concept across the skill, its references and the shared files.

## 6. How a playbook is tested

- **Outcomes first.** An eval case gives the playbook a realistic task and grades what it produced: the criteria met, the design rows within tolerance, the regression caught, the owner's stops respected. It does not grade which steps ran ([evaluation](../evaluation.md); pass^k where consistency matters).
- **Tools are tested as code.** A check that refuses a gate has unit tests over fixtures.
- **Text tests check structure and guards only:** links resolve, a file a tool loads exists, the headings the cockpit parses exist, each proof bar and hard limit is named in the contract. A test that pins a sentence of method fixes today's wording in place and turns every improvement into a test change; it is not written.
- **Error analysis before rules.** A new rule or gotcha comes from a failure seen in a run's transcript, and its effect is replayed before it is kept ([efficiency EFF-29](efficiency.md#how-it-is-built)).
- **Against no skill, and on the models that run it.** A case runs with the playbook and without it (or with its previous version), three trials per arm, on the models the playbook runs on (the main thread's tier and the subagents' tiers). A playbook that does not beat the run without it, at its cost, is cut back to what does.
- **Triggering.** A model-invoked skill has a set of asks that should start it and near-miss asks that should not; its description is tuned on them.
- **Read what runs read.** Error analysis also looks at which references a run opened, ignored or read twice: know-how that is never read on its trigger moves into `SKILL.md` or goes.

## 7. Build to delete

Every rule, step and default encodes an assumption about what the model cannot do on its own. Each carries its origin (the plan or run that paid for it). When the model changes, or at the playbook's `eos-review-by`, the playbook's eval runs with its method blocks removed one at a time; a block whose removal does not lower the outcome is deleted. Proof bars and hard limits are not candidates: they encode what the owner requires, not what the model lacks, and change only by the owner's recorded decision (§2).

## Sources

The full synthesis, with one claim per source, is `changes/076-outcome-contracts/audit/research.md`; its 2026-12-11 refresh, a checklist against this standard with 27 sources read, is `changes/085-lean-skills/research.md`. The main sources:
- Anthropic: [Building effective agents](https://www.anthropic.com/engineering/building-effective-agents); [Effective context engineering](https://www.anthropic.com/engineering/effective-context-engineering-for-ai-agents); [Skill authoring best practices](https://platform.claude.com/docs/en/agents-and-tools/agent-skills/best-practices); [Claude Code best practices](https://code.claude.com/docs/en/best-practices); [Prompting best practices](https://platform.claude.com/docs/en/build-with-claude/prompt-engineering/claude-prompting-best-practices); [Harness design for long-running apps](https://www.anthropic.com/engineering/harness-design-long-running-apps); [Demystifying evals for AI agents](https://www.anthropic.com/engineering/demystifying-evals-for-ai-agents); [Harnessing Claude's intelligence](https://claude.com/resources/articles/harnessing-claudes-intelligence).
- Anthropic engineers: Thariq Shihipar, [How we use skills](https://claude.dev/blog/lessons-from-building-claude-code-how-we-use-skills/) (goal and constraints, not every step; Gotchas; verification skills); Boris Cherny on giving Claude a way to verify its work and starting from a plan; Cat Wu and Thariq Shihipar on fewer hard constraints and fewer instructions ([notes](https://simonwillison.net/2026/Jul/21/cat-and-thariq/)).
- Practitioners: Simon Willison, [Designing agentic loops](https://simonwillison.net/2025/Sep/30/designing-agentic-loops/); Mitchell Hashimoto, [My AI adoption journey](https://mitchellh.com/writing/my-ai-adoption-journey); Birgitta Böckeler, [Harness engineering](https://martinfowler.com/articles/harness-engineering.html); OpenAI, [Harness engineering](https://openai.com/index/harness-engineering/); HumanLayer, [Writing a good CLAUDE.md](https://www.humanlayer.dev/blog/writing-a-good-claude-md); Hamel Husain, [Evals FAQ](https://hamel.dev/blog/posts/evals-faq/); Thoughtworks Technology Radar 2026, "Agent instruction bloat".

[R-ASK-01]: ../../../rules/core.md
[R-TEST-03]: ../../../rules/delivery.md
[R-EVID-01]: ../../../rules/core.md
[R-OUT-01]: ../../../rules/core.md
[R-GIT-01]: ../../../rules/core.md
[R-OPS-01]: ../../../rules/core.md
[R-ACCT-01]: ../../../rules/core.md
[R-SAFE-01]: ../../../rules/core.md
[R-SSOT-01]: ../../../rules/core.md
