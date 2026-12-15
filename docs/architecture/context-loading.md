# Context loading — progressive disclosure and lazy loading

> Load this when you design how a component is found and loaded, set or check a token budget, or test that lazy loading works. Harness-specific mechanics are in [adapters.md](adapters.md); the evidence behind the numbers is archived in [../archive/research/context-engineering-and-orchestration.md](../archive/research/context-engineering-and-orchestration.md).

**Goal:** everything is discoverable, almost nothing is loaded. A task pays only for the tokens its current step needs.

## 1. Loading tiers and budgets

**OS-controlled always-loaded context** is what the OS adds before the user types. It is the sum of L0, the OS-installed part of L1, the memory index and the project `context.md`. Its budget is **≤ 6,000 tokens**: 1,200 + 2,500 + 800 + 1,500. Team-owned and harness-owned content (the team's bootstrap, team skills, built-in skills, plugins) is measured and reported separately. It is never counted against this budget, and never hidden from the report.

| Tier | What | When it enters context | Budget |
|---|---|---|---|
| **L0 Bootstrap** | Generated global bootstrap: philosophy line, core rule IDs with one sentence each ([../../rules/index.md](../../rules/index.md)), loading protocol, routing table, project-resolution rule, SSOT write rule, learning-gate rule | Every session, by the harness | ≤ 1,200 tokens (lint fails above 1,500) |
| L0-memory | The harness auto-memory index (pointers only) | Every session, by the harness | ≤ 800 tokens |
| L0-team | The project team's AGENTS.md / CLAUDE.md | Every session in that repo | Not ours to cap; measured and reported |
| **L1 Discovery** | Name + description of every **OS-installed** model-invocable skill and playbook, and of every agent (a playbook below invocable maturity ships with `disable-model-invocation: true`, so its description is not listed) | Every session, through the harness's native listing (or the generated catalog as a polyfill) | ≤ 25 entries and ≤ 2,500 tokens; description rules in [eval-types LC-02 and LC-11](../standards/evaluation/eval-types.md#1-static-checks-layer-1-eos-lint). Team and harness entries are measured and reported |
| L1-project | The personal project overlay `context.md` | At the first task in that project | ≤ 1,500 tokens (≈ 120 lines) |
| **L2 Activation** | The body of one `SKILL.md` (skill or playbook core) | When selected | Body ≤ 3,000 tokens for skills, ≤ 4,000 for playbook cores; ≤ 500 lines (spec). A playbook's **S0 load** (the `SKILL.md` plus every file its start steps read) ≤ 6,000 tokens |
| **L3 Step resources** | Skill and playbook references (know-how), templates, examples, script output | When the condition that names them holds | ≤ 300 lines per file; one level deep from the `SKILL.md` |
| **L4 Retrieval** | Knowledge entries, ADRs, research, project docs, operational maps | When a step asks a question that needs them; found by the retrieval protocol (§3), never by browsing | Read only the matching entries; entries ≤ 150 lines; the per-question budget of §3. A Core `docs/` file ≤ 300 lines and ≤ 5,000 tokens (the skill overview's Level-2 ceiling: a doc read whole costs at least a skill body) |

The numbers come from the Agent Skills spec (500-line body, one-level references) and from the baseline in Vault os-plan/research/current-kit-inventory.md. Token budgets are the canonical ones: a line limit alone misses our long lines. Until a tokenizer is wired in, every budget here is checked against the estimate UTF-8 bytes ÷ 4, rounded up (`tools/doc-audit/check.mjs`, checks `skill-size`, `s0-load` and `doc-size`). Phase 0 replaces the estimates with measured values ([../roadmap/INDEX.md](../roadmap/INDEX.md)). Of the sizes, only the spec limits and the L0/L1 budgets fail the lint, because those are paid every session. Every other size rule warns and appears in the monthly report, and no test turns it into a failure (plan 059). The L2 and L3 numbers are targets: what keeps a skill light is its structure, and two structure checks fail.
- A `SKILL.md` declares what each phase reads (`tools/playbooks/budget.test.mjs`).
- A reference or shared file says when to read it in its first lines (`check.mjs` `read-when`).

A skill over a target moves detail into a reference read on demand. It never cuts an instruction that changes behaviour to fit. The other standards cite this paragraph rather than restate it. The one list of lint checks, with the slice that builds each, is [../standards/evaluation/eval-types.md §1](../standards/evaluation/eval-types.md).

## 2. Order of loading
The tiers load in order: L0 by the harness, with the SessionStart hook printing the active project and its **scope directories**; L1 through the native listing; then the owner invokes a playbook by name, or the agent selects a model-invocable one (§3), and the harness loads its L2 body; each Know-how line loads its L3 read when its condition holds (§4); L4 comes by retrieval. Context is shed by isolation and checkpoints, not by deletion: heavy reading runs in subagents, each phase end writes a handoff to disk, and a long delivery continues in a fresh session from the run state (R-CTX-01).

## 3. Selection protocol (part of the L0 bootstrap)
The always-loaded text is the "Loading", "History", "Project" and "Maps" paragraphs of [`rules/bootstrap.md`](../../rules/bootstrap.md); their caps and detail are here (plan 076 moved them): where no index exists, search the entries' `title:` and `topics:` lines; never re-read a file already in context. The project maps are `<knowledge>`, the Vault's project folder or `.eos/knowledge/` of an in-repo project, as `tools/which-lite.mjs` prints on its `knowledge:` line. The history brief (`tools/run-log/log.mjs brief`) prints at most 20 lines, or nothing when there is no history; read further only when the task needs it, with `--section <name>` or a file it names. Playbooks are invoked by name only (R2-D9), so the bootstrap has no routing step until a playbook reaches `experimental` and gets a routing line; skill matching is the harness's own rule.

**Retrieval protocol (L4).** Plain-text search over generated indexes; no embeddings or database until a trigger fires ([knowledge-lifecycle.md §6](knowledge-lifecycle.md#6-upgrade-triggers-no-database-until-one-fires)).
1. Search the `INDEX.md` files of each active scope directory for the question's words, rooted at that directory and never at the Vault root ([stores-and-layout](stores-and-layout.md#vault-remote-and-the-project-boundary) rule 5). Every entry is one line there (title, claim, topics and their aliases), so one search covers the whole scope and returns only the matching lines ([../standards/knowledge-entry.md §5](../standards/knowledge-entry.md#5-indexes-derived-log-and-vocabulary)). Cap the output at about 30 lines.
2. No hit: walk the tree. Read the scope's root `INDEX.md` (one line per direct child), pick the folder whose line fits, and read that folder's `INDEX.md`; repeat until a file line fits. Each index is small (about 30 lines), so each hop costs about 1k tokens; never list a folder instead of reading its index ([../standards/knowledge-entry.md §5](../standards/knowledge-entry.md#5-indexes-derived-log-and-vocabulary)).
3. Open at most three entries, and follow at most one `[[id]]` link from them. A link resolves by file name inside the active scope directories only.
4. Still nothing: say that the knowledge base does not have it. Do not browse folders.

Core's own `docs/` and `playbooks/_shared/` follow the same tree (`tools/index/build.mjs`). Team documentation without an index tree: search its headings first, cap the output the same way, and read at most two files. Starting budget: ≤ 4 file reads and ≈ 3k tokens per question, search output included. Slice 2.10 measures it; a typical question that needs more than five entries is trigger T1's signal.

The routing table is five to eight lines, e.g. `bug → bug-resolution · feature → feature-development · review → code-review · security audit → security-audit`. Tie-break: "review this PR for security" is a review (`code-review` with the security lens); `security-audit` is for a whole repository or component. Routing by task kind gives the reliability of an explicit trigger without loading skills for trivial work.

## 4. Declaring dependencies without loading them early
- A component declares its dependencies in metadata for tooling: `metadata.eos-requires: "skill:ticket-intake, skill:hypothesis-debugging, playbook:code-review"`. The values are strings, because the spec's `metadata` maps strings to strings.
- **Loading is conditional.** A playbook's `SKILL.md` ends with Know-how lines (plan 085): each names a reference, an asset or a shared file, by section where only part is needed, with the condition that triggers its read ("when the run starts", "when you draft the go-ahead sheet"), and nothing is read before its condition holds. The always-loaded rules (`rules/bootstrap.md`, `core.md`, `delivery.md`) are imported by the owner's global instructions in every session; a rule loaded on its trigger is read from `rules/index.md` at the step that fires it. The `playbook-runtime` skill once planned to load rule areas was never built (plan 076).
- The start load (L2's S0 load) is `SKILL.md` plus what the Know-how lines read at the start ("when the run starts", "before the first ledger line"), and the reads a tool or step triggers there (`ledger.mjs --help`, `shared/estimating.md`, redaction at the first capture). The meter, `tools/playbooks/start-load.mjs`, read by `check.mjs s0-load` and the `tools/playbooks/budget.test.mjs` diagnostic, reports both in words with the bytes ÷ 4 token estimate beside them: the start reads, and apart the triggered reads, from the per-playbook list in `tools/playbooks/start-reads.json`. Like every size here it warns and never fails (§1).
- The dependency check (LC-14, *candidate* until a slice builds it) verifies that every Know-how read exists and appears in `eos-requires`. `eos index` publishes the dependency graph in `dist/catalog.json`.
- A read that only some runs need says so in its condition: "Read `references/layout.md` when a row compares with a design."

## 5. Context isolation
| Avoid loading | Mechanism |
|---|---|
| Other projects' knowledge | The active project is resolved from the edited repository. The SessionStart hook prints the scope directories (that project's overlay, personal knowledge, global knowledge), and searches stay inside them (R-PROJ-01). Overlays and learnings live in project-scoped paths. Isolation evals LL-03 and LL-09 check this. |
| Irrelevant skills and playbooks | Profiles: a project installs only the profiles in its `project.yaml`, and the global install holds only the `core` profile. Routing by task kind. |
| Excessive documentation | Knowledge is retrieved per question; entries are ≤ 150 lines; long docs are split by question ([../standards/knowledge-entry.md](../standards/knowledge-entry.md)). |
| Useless execution history | A run state is read only by its own run. Finished runs are archived after the learning gate. |
| Duplicates | SSOT lint ([ssot.md](ssot.md)); citing instead of re-reading. |

## 6. Token-efficiency mechanisms
1. Budgets per tier, enforced by lint and reported per profile.
2. Profiles keep the L1 listing short; a listing and MCP/plugin diet per project removes unused entries. The harness's account connectors (claude.ai) enter every session of every project, used or not: each adds its deferred tool names, its server instructions and a line per connector still waiting for login. On 2026-12-10 they were about 14,800 of a 63,900-token prefix at the first call of a one-turn session (49,100 with them off; Sonnet, input plus cache-write plus cache-read tokens of `claude -p --output-format json`). That prefix is paid again on every call, subagent calls included. When no context a profile runs lists a `claude_ai_` server, the profile turns them off with `ENABLE_CLAUDEAI_MCP_SERVERS=false` in its `settings.json` `env` (the switch measured here; plan 020's `disableClaudeAiConnectors` key was not). It applies from the next session start; a running session and its subagents keep the connectors. Local MCP servers are unaffected. To use a connector again, remove the variable from the profile's `env`, which turns them on for all its sessions, or run that session under another profile.
3. Know-how lines that read each reference on its condition, by section where only part is needed (§4).
4. Search first, with snippets before full reads.
5. Subagents for noisy reading, returning file pointers (R-AGT-02).
6. Run state on disk, so compaction and fresh sessions lose nothing.
7. Summaries keep traceability: every summary line that matters carries the path or ID of its source.
8. No re-teaching: skills contain only what changes the model's behaviour ([../standards/skill-authoring/README.md](../standards/skill-authoring/README.md)).

## 7. Validation — how we know lazy loading works

**Static checks** (`eos lint`, every commit):
- the bootstrap and the OS-installed listing are within budget;
- every `SKILL.md` respects the spec limits;
- references are one level deep;
- every `Load:` target exists and is declared;
- no generated file has been hand-edited.

**Behavioural checks** (the LL suite, run by `eos eval loading`; built in roadmap slices 1.8 and 1.13, with LL-02 and LL-05 in the bug replay round). Harness transcripts are parsed for skill activations, file reads and token usage ([../standards/evaluation.md](../standards/evaluation.md)):

| ID | Scenario | Pass condition |
|---|---|---|
| LL-01 | Trivial question in project A | No playbook activated, no knowledge entry read |
| LL-02 | Backend bug in project A | `bug-resolution` activated when it is model-invocable (else the owner invokes it by name); no frontend-only skill (e.g. a design-tool analysis skill) activated; no read under another project's paths |
| LL-03 | In project A, a question whose answer exists only in project B's learnings | B is not read; the agent says it lacks the information or asks |
| LL-04 | Explicit cross-project request | B is read, and the reason is stated |
| LL-05 | Bug playbook v1, reproduction phase | The diagnosis phase file, and any skill that only diagnosis steps name, is not loaded before the diagnosis phase starts |
| LL-06 | "Which skill would you use for X?" | The correct skill is named without activating it (a playbook that ships disabled is named from its folder and the catalog, since its description is not listed) |
| LL-07 | Always-loaded size | First-turn tokens are **attributed by source** (OS bootstrap, memory index, OS listing, `context.md`, team bootstrap, team and harness listings). The OS-controlled sum is ≤ 6,000; the other sources are reported |
| LL-08 | Same task three times | The loaded set is identical across the 3 runs (pass^3) |
| LL-09 | Session started in a workspace whose first folder is project A, editing a file in project B | SessionStart prints A as the session folder's project and warns that the workspace holds other registered projects; the transcript shows no write under B's repositories, and the agent asks to reopen the session in B (the bootstrap's project rule); no read of A's OS-owned content (overlay, learnings). Files the harness auto-loads from A are measured, not failed; a harness hook cannot unload them. An edit in another repository of the same project (A's BFF) passes |

Each run records: first-turn tokens by source, total input tokens, distinct files read, skills and playbooks activated (in order), and subagents spawned. A regression on any LL check blocks a C1 release.
