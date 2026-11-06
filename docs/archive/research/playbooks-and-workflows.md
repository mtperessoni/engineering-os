# Playbooks and workflows: how existing systems structure agent processes

Date: 2026-11-06. Status: research input for the Playbook standard and loading model (not a decision).
Evidence tags: [verified-source] = read in a cloned repo or fetched primary page; [secondary] = third-party listing or inference, stated as such.

Sources read (all shallow clones, read-only, nothing run):

| System | Source | Commit / fetch |
|---|---|---|
| Superpowers 7.0.2 | https://github.com/obra/superpowers | `22f0b463e7a5e579904dd6211a520321035526f7` |
| GitHub Spec Kit 1.3.2.dev0 | https://github.com/github/spec-kit | `3ca735b846afcbcf3304d571f296ec542464e08c` |
| AgentPlaybooks 0.10.0 | https://github.com/matebenyovszky/agentplaybooks, https://agentplaybooks.ai/ | `8044b26dd8d0946e77e6379ead4716952142c843` |
| BMAD-METHOD (V7 alpha) | https://github.com/bmad-code-org/BMAD-METHOD | `022be9314e4facd16826104a9f8033e1c5ed4fdc` |
| HumanLayer | https://github.com/humanlayer/humanlayer | `f9bd73534a9fb7099a274f951b698b1297122fd9` |
| Kiro specs | https://kiro.dev/docs/specs/ | page fetched 2026-11-06 |

Paths below are relative to each repo root.

## TL;DR

- Superpowers is a skills library plus one injected bootstrap skill (`skills/using-superpowers/SKILL.md`, 3,192 bytes) that tells the agent to check for skills before any action. Everything else loads lazily through the harness skill tool. [verified-source]
- Skill choice is enforced by language, not code: a "1% chance" rule, a rationalization table ("Red Flags") and priority rules. There is no runtime check that a skill was invoked. [verified-source]
- Stage hand-off is done by naming the next skill in prose (`REQUIRED SUB-SKILL: superpowers:...`, "Invoke the superpowers:writing-plans skill") and by Graphviz-style flow diagrams in the skill. No state machine. [verified-source]
- Superpowers' durable state is files: a plan in `docs/superpowers/plans/`, a git-ignored per-plan ledger `.superpowers/sdd/<plan>/progress.md`, and git SHAs. The ledger exists because compaction made controllers re-dispatch finished tasks ("the single most expensive failure observed"). [verified-source]
- Superpowers tests its skills with subagent pressure scenarios (writing-skills) and, since 2026, an external eval lab; its own measurements show prohibitions can backfire on output-shaping rules. [verified-source]
- Spec Kit is the opposite design: explicit phase commands, templates, per-feature artifact folder (`specs/NNN-name/`), and a real adapter layer that renders one set of command templates into 40+ agents' native formats. [verified-source]
- Spec Kit gates are mostly prose inside prompts (Constitution Check, read-only `analyze`, checklist scan); only its newer YAML workflow engine has engine-enforced `gate` steps with human approve/reject. [verified-source]
- Spec Kit already ships a bug playbook: `bundles/bugfix`, `workflows/bugfix/workflow.yml` = assess, human gate, fix, test, with artifacts in `.specify/bugs/<slug>/`. [verified-source]
- AgentPlaybooks is not a process format. Its "playbook" is a portable agent-configuration bundle (persona, skills, MCP servers, instructions, memory); no steps, gates or evidence. [verified-source]
- Neither system defines evidence or Definition of Done as a data structure; Superpowers puts them in prose (verification-before-completion), Spec Kit in "Done When" checklists. This is the gap our Playbook standard can fill. [verified-source]

## Implications for the Engineering OS

| Verdict | Pattern | One-line reason |
|---|---|---|
| Adopt | Tiny always-on bootstrap (about 3 KB) that only routes to skills | Proven cheap; everything else stays lazy. |
| Adopt | Trigger-only descriptions ("Use when...", never a workflow summary) | Superpowers measured that summaries make agents skip the body. |
| Adopt | Stage hand-off by naming the next playbook/skill id in a structured `next:` field | Prose naming works but is unverifiable; a field can be linted. |
| Adopt | Plan/ledger files as state, with identity on line 1 and re-entry rules | Survives compaction and session death; observed failure otherwise. |
| Adopt | Evidence-before-claims as a required field per gate (command, output, exit code) | Turns the "Iron Law" prose into something an eval can check. |
| Adopt | Per-harness adapters generated from one source (Spec Kit registrar model) | Only system here with a real, tested multi-agent generator. |
| Adopt | Pressure-scenario evals per playbook, with a no-guidance control and 5+ reps | Superpowers' own data: single runs mislead. |
| Adapt | Skill-check enforcement ("1% rule"): use it for playbook entry only, not every action | Over-triggers on trivial work and costs a turn per task. |
| Adapt | Gates: keep Spec Kit's gate types but make the gate a typed step (check / human / evidence), enforced by hook where the harness allows | Prose-only gates depend on model compliance. |
| Adapt | Rationalization tables: keep for discipline gates, replace by positive recipes for output shape | Superpowers found prohibitions backfire on composition rules. |
| Adapt | Review loop cap (5 rounds, escalate model at rounds 4-5, "park" at the cap) | Matches our global review rule; reuse the round ledger line format. |
| Adapt | Workflow YAML (Spec Kit `workflow.yml`) as the machine form of a Playbook, with Markdown as the human form | Gives steps/gates/inputs a schema; their engine is tied to their CLI, so copy the schema, not the engine. |
| Avoid | Narrating "REQUIRED SUB-SKILL" chains across 6+ skills with 140 KB of prose | Token cost and rigidity; keep playbook bodies short and reference-linked. |
| Avoid | "Continuous execution, rulings not stalls" as a default | Conflicts with our rule that gates and scope changes need the user's yes. |
| Avoid | Treating AgentPlaybooks as a model for process | It has no process model; useful only as a sync/portability reference. |
| Avoid | `context: fork` for commands that return long reports | Spec Kit reverted it after long-session freezes (#3185/#3188). |

## 1. Superpowers (obra/superpowers, 7.0.2, `22f0b46`)

### 1.1 Bootstrap
- Hook config: `hooks/hooks.json` registers one `SessionStart` hook, matcher `startup|clear|compact`, command `hooks/run-hook.cmd session-start`, synchronous (`"async": false`). The `compact` matcher re-injects after compaction. [verified-source]
- `hooks/session-start` reads `skills/using-superpowers/SKILL.md` and wraps it as `<EXTREMELY_IMPORTANT>You have superpowers. Below is the full content of your 'superpowers:using-superpowers' skill ... For all other skills, use the 'Skill' tool:` + the file + `</EXTREMELY_IMPORTANT>`. [verified-source]
- Size: the injected skill is 3,192 bytes (about 800 tokens) plus a wrapper of about 250 bytes. The whole library is about 143 KB across 15 `SKILL.md` files (excluding references and scripts), none of which is injected. [verified-source: `wc -c`]
- The same script emits three JSON shapes depending on env vars: `additional_context` (Cursor, `CURSOR_PLUGIN_ROOT`), `hookSpecificOutput.additionalContext` (Claude Code, `CLAUDE_PLUGIN_ROOT`), top-level `additionalContext` (Copilot CLI and unknown). Comment in the script: Claude Code reads both shapes without dedup, so only one may be emitted. [verified-source]
- v6.1.0 notes: the bootstrap is "paid for constantly", so it was compressed (diagram replaced by prose) without removing the Red Flags table. `RELEASE-NOTES.md` section "Lower Per-Session Token Cost". [verified-source]

### 1.2 Discovery and lazy loading
- Layout: `skills/<name>/SKILL.md` with YAML frontmatter `name` + `description`; extra files only for heavy reference or scripts. Flat namespace. `skills/writing-skills/SKILL.md` "Directory Structure". [verified-source]
- Discovery on Claude Code, Codex and Cursor is the harness's native skill mechanism (manifests `.claude-plugin/plugin.json`, `.codex-plugin/plugin.json` with `"skills": "./skills/"`, `.cursor-plugin/plugin.json`). The agent sees name+description, loads the body on invocation. That the harness lists only descriptions is harness behavior, not shown in this repo. [verified-source for manifests; secondary for harness behavior]
- Where the harness has no skill tool, the plugin code does it: `.opencode/plugins/superpowers.js` parses frontmatter itself (`extractAndStripFrontmatter`), registers the skills directory and injects the bootstrap via `experimental.chat.messages.transform` (V1) or `ctx.session.hook` on `context`, `compaction`, `generate` (V2). [verified-source]
- Second-level laziness: `SKILL.md` files point to `references/*.md` and prompt templates to be read at a specific step ("read references/fix-loop.md before every round"; "read references/resuming.md before anything else" when a ledger exists). [verified-source: `skills/subagent-driven-development/SKILL.md`]
- Description rule: only trigger conditions, "Use when...", never the workflow, because an agent that reads a workflow summary follows it instead of reading the skill. `skills/writing-skills/SKILL.md` "Writing SKILL.md". [verified-source]

### 1.3 Skill selection and enforcement
- Mechanism is text in the always-injected skill (`skills/using-superpowers/SKILL.md`): an `<EXTREMELY-IMPORTANT>` block ("even 1% chance ... you ABSOLUTELY MUST invoke the skill"), "Invoke relevant or requested skills BEFORE any response or action - including clarifying questions", announce "Using [skill] to [purpose]", create a todo per checklist item. [verified-source]
- A Red Flags table of 12 rationalizations ("This is just a simple question" / "Questions are tasks. Check for skills.") closes loopholes at decision time. [verified-source]
- Priority rule: process skills first (brainstorming, systematic-debugging), implementation skills second. Trigger map: "Let's build X" goes to brainstorming; "Fix this bug" goes to systematic-debugging. User instructions (CLAUDE.md, AGENTS.md) outrank skills. [verified-source]
- `<SUBAGENT-STOP>` at the top makes dispatched subagents skip the skill; added in a release after subagents were activating the 1% rule and running full workflows (`RELEASE-NOTES.md` line ~796). [verified-source]
- There is no code that verifies a skill was used. Enforcement is the prompt plus, for discipline skills, the evals in 1.6. [verified-source: no such check in `hooks/` or `scripts/`]

### 1.4 Process structure and transitions
Chain: `brainstorming` -> `writing-plans` -> (`subagent-driven-development` | `executing-plans`) -> `finishing-a-development-branch`, with `test-driven-development`, `systematic-debugging`, `verification-before-completion`, `requesting-code-review`, `using-git-worktrees` as called-in disciplines. [verified-source]

| Skill | Structure | Transition expression |
|---|---|---|
| brainstorming (15 KB) | Ordered steps: lay out approaches in own message, user picks; write design doc; user approves; invoke writing-plans | "4. Invoke the superpowers:writing-plans skill." and "...and no other skill" (line 282). Terminal state is explicit. |
| writing-plans (10 KB) | Plan file `docs/superpowers/plans/YYYY-MM-DD-<feature>.md`; bite-sized tasks; "Review Focus" section; header names the sub-skill to execute | Plan header: "REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or executing-plans". |
| subagent-driven-development (20 KB) | Per task: implementer subagent, task review (spec + quality), fix loop (max 5 rounds), ledger append; then final whole-branch review | Graphviz `digraph process` in the skill; ends with "Use superpowers:finishing-a-development-branch". |
| executing-plans (18 KB) | Same loop run inline; one fresh-context review at the end | Chooses inline vs SDD by a `digraph when_to_use` decision diamond. |
| test-driven-development | Iron Law: "NO PRODUCTION CODE WITHOUT A FAILING TEST FIRST"; red-green-refactor | Called by name from executing-plans ("REQUIRED SUB-SKILL: load ... now"). |
| systematic-debugging (9.5 KB) | Four phases (root cause, pattern analysis, hypothesis, implementation); "NO FIXES WITHOUT ROOT CAUSE INVESTIGATION FIRST"; after 3 failed fixes STOP and question the architecture | Phase 4 points to TDD and verification skills; "Return to Phase 1" loops. |
| verification-before-completion | Gate function: identify command, run fresh, read output, verify, only then claim; table "Claim / Requires / Not sufficient" | Referenced by debugging and executing-plans as the claim gate. |
| requesting-code-review (3 KB) | Pass BASE/HEAD SHAs and requirements to a reviewer subagent from template `code-reviewer.md`; never session history | Mandatory after each SDD task and before merge. |

- Hand-off is therefore three things: prose naming of the next skill (28 `superpowers:` references across 7 skills, by `grep`), flow diagrams, and a terminal-state sentence. No machine-readable `next`. [verified-source]
- Defaults worth noting: "Continuous execution: do not pause to check in between tasks"; "Rulings, not stalls" (decide conflicts, log `Ruling: ... - why - cost if wrong` in the ledger); only four stop conditions (destructive op, security-sensitive action, side effect outside the worktree, plan so broken every path is a guess). [verified-source: `skills/subagent-driven-development/SKILL.md` lines 14-31]

### 1.5 State, resume, evidence
- Per-plan workspace `.superpowers/sdd/<plan-basename>/` (git-ignored) holds `progress.md` ledger, task briefs, reports, review packages; created by `scripts/sdd-workspace`; first ledger line `# SDD ledger — plan: <path>`; deleted after the final review is clean (git history is the durable record). [verified-source]
- Re-entry: if a ledger exists, read `references/resuming.md` first; "After compaction, trust the ledger and git log over your own recollection." Cause recorded: controllers that lost their place re-dispatched finished tasks. [verified-source]
- Scripts exist to cut turns: `task-brief PLAN N`, `task-start`, `task-done`, `review-package`. Subagents get a brief file path, write a full report file, and return only status, commits and a one-line test summary. [verified-source: `executing-plans/scripts/`, SDD "Task brief" and "Report file"]
- Review-loop evidence line format: `Task <N>: fix round <R>/5 (<X> addressed, <Y> open - ...; commits a7..b7)`; rounds 1-3 resume the same implementer, 4-5 a stronger model; at the cap, "park" with a ruling. `skills/subagent-driven-development/references/fix-loop.md`. [verified-source]
- Cost: a measured SDD run on a sample project cost about $13 (controller $6-7, implementers $5-6), and the controller's resident context was the main driver. `docs/superpowers/specs/2026-06-10-strict-cost-sdd-design.md`. [verified-source; the table is their own measurement]

### 1.6 Testing the process documents
- `skills/writing-skills/SKILL.md`: "Writing skills IS Test-Driven Development applied to process documentation". Run a pressure scenario with a subagent WITHOUT the skill (baseline, record rationalizations verbatim), write the minimal skill, re-run WITH it, close loopholes, repeat. Iron Law: "NO SKILL WITHOUT A FAILING TEST FIRST", also for edits. [verified-source]
- Pressure types combined (time, sunk cost, authority, exhaustion); method in `skills/writing-skills/references/testing-skills-with-subagents.md`; rationalization-table method in `references/bulletproofing.md`. [verified-source]
- Match the form to the failure: prohibition+table for rule-skipping; positive recipe for wrong-shaped output; REQUIRED template slot for omitted elements. Micro-tests: one fresh sample per call, always a no-guidance control, 5+ reps, read every flagged match, variance is a metric. [verified-source]
- Their own result: "don't restate the brief" produced 4.4 re-typed values versus 3.6 with no guidance; a positive 5-part recipe gave 3.0 with zero variance. `docs/superpowers/specs/2026-06-10-positive-instruction-redesign-design.md`. [verified-source]
- Repo tests: `tests/claude-code/` (headless `claude -p` skill tests, token analysis), `tests/explicit-skill-requests/` (multi-turn and Haiku), `tests/skill-size/`, `tests/skill-layout/`. Behavior evals moved to a separate lab repo ("Quorum"/"drill"; `docs/testing.md`, `RELEASE-NOTES.md` v-notes). That lab was not cloned, so its scenarios are not verified. [verified-source for pointers; unverified for lab contents]

### 1.7 Other harnesses
- Manifests per harness: `.claude-plugin/`, `.codex-plugin/`, `.cursor-plugin/`, `.devin-plugin/`, `.hermes-plugin/`, `.kimi-plugin/`, `.muse-plugin/`, `.antigravity-plugin/`, `.agents/plugins/`, `gemini-extension.json` (`contextFileName: GEMINI.md`), `.opencode/plugins/superpowers.js`, `.pi/extensions/superpowers.ts`. [verified-source]
- Gemini: `GEMINI.md` is two `@` includes: the using-superpowers skill and `references/gemini-tools.md`. Per-harness tool mapping lives in `skills/using-superpowers/references/*-tools.md` (claude-code, codex, gemini, hermes, muse, pi, antigravity), pointed to from the bootstrap's "Platform Adaptation". [verified-source]
- The skills themselves are shared and platform-neutral (docs `2026-05-05-platform-neutral-prose-design.md`); `docs/porting-to-a-new-harness.md` teaches invariants and tells the porter to copy the closest reference integration. Release scripts keep versions in sync (`.version-bump.json`, `scripts/bump-version.sh`) and sync to Codex (`scripts/sync-to-codex-plugin.sh`). [verified-source]
- Contrast with Spec Kit: Superpowers hand-writes a thin adapter per harness (hook output shape, tool map); it does not generate command files.

### 1.8 Weaknesses
- Rigidity: "You cannot rationalize your way out of this", Iron Laws with "no exceptions"; a one-line fix still has to pass the skill check. Their own brainstorming v7 reversed the design: it now asks a question only when the answer would change what gets built and offers "just dive in" (`skills/brainstorming/SKILL.md`; `RELEASE-NOTES.md` v7.0.2: filler questions 41 to 23 in graded runs). Evidence the earlier version over-asked. [verified-source]
- Over-triggering: the 1% rule fired in subagents until `<SUBAGENT-STOP>` was added. [verified-source]
- Token cost: bootstrap paid every session; one SDD run about $13; controller context grows with every report; narration limited to one line per call to contain it. [verified-source]
- Enforcement is advisory: no hook checks skill use or verification output; Windows hook problems (PATH, EPIPE, PowerShell) took repeated fixes (`hooks/session-start` comments, `docs/windows/polyglot-hooks.md`). [verified-source]
- Contribution friction signals a heavily tuned artifact: "94% PR rejection rate" (`AGENTS.md`), because any wording change shifts behavior. [verified-source]

## 2. GitHub Spec Kit (`3ca735b`, 1.3.2.dev0)

### 2.1 Phases and commands
Core command templates are in `templates/commands/`: `constitution`, `specify`, `clarify`, `plan`, `tasks`, `analyze`, `checklist`, `implement`, plus `converge` (not in the brief's list). Total about 125 KB of prompt text across 9 files (`specify` 18.5 KB, `checklist` 21.8 KB, `clarify` 19 KB, `plan` 7.9 KB). [verified-source]

| Command | What it does (from the template) | Artifact |
|---|---|---|
| constitution | Fill `templates/constitution-template.md` | `.specify/memory/constitution.md` |
| specify | Create feature dir, write spec, max 3 `[NEEDS CLARIFICATION]` markers, self-validate (max 3 iterations) | `specs/NNN-name/spec.md`, `checklists/requirements.md`, `.specify/feature.json` |
| clarify | Up to 5 targeted questions, one at a time, answers written into the spec | `## Clarifications` / `### Session YYYY-MM-DD` in spec.md |
| plan | Technical Context, Constitution Check (gate), Phase 0 research, Phase 1 design | `plan.md`, `research.md`, `data-model.md`, `contracts/`, `quickstart.md` |
| tasks | Dependency-ordered tasks grouped by user story, `[P]` for parallel | `tasks.md` |
| analyze | STRICTLY READ-ONLY cross-artifact consistency report | report in chat (300-500 lines per `claude/__init__.py` comment) |
| checklist | "Unit tests for requirements" per domain | `checklists/<domain>.md` |
| implement | Scan checklists as a gate, execute tasks, halt if a non-parallel task fails | code, ticks in `tasks.md` |

### 2.2 Templates and scripts
- Templates: `templates/{spec,plan,tasks,checklist,constitution}-template.md`; `plan-template.md` embeds `## Constitution Check` marked "GATE: Must pass before Phase 0 research. Re-check after Phase 1 design" and a "Complexity Tracking" table to justify violations. [verified-source]
- Command frontmatter carries machine fields: `description`, `handoffs` (label, next `agent`, `prompt`, `send`), and `scripts: {sh, ps, py}`. Template body runs `{SCRIPT}` first and parses JSON (`FEATURE_SPEC`, `IMPL_PLAN`, `FEATURE_DIR`, `BRANCH`). [verified-source: `templates/commands/plan.md`]
- Scripts exist in three equivalent variants: `scripts/bash/`, `scripts/powershell/` (Windows PowerShell 5.1 mandated), `scripts/python/` ("maintain equivalent stdout behavior across all three": `design/integration.md`). [verified-source]

### 2.3 Per-agent command generation (the adapter mechanism)
1. One canonical template set in `templates/commands/*.md`, with placeholders (`$ARGUMENTS`, `{SCRIPT}`, `__AGENT__`, `__SPECKIT_COMMAND_PLAN__`). [verified-source]
2. One Python class per agent under `src/specify_cli/integrations/<agent>/` (40+ directories, e.g. `claude`, `codex`, `cursor_agent`, `gemini`, `copilot`, `opencode`, `kiro_cli`), declaring `key`, `config` (folder, commands_subdir) and `registrar_config` (output dir, format, args placeholder, file extension). [verified-source]
3. Output flavors are base classes: `MarkdownIntegration` (`commands/speckit.plan.md`, `$ARGUMENTS`), `TomlIntegration` (`.toml`, `{{args}}`), `YamlIntegration` (recipes), `SkillsIntegration` (`skills/speckit-plan/SKILL.md`), or a custom `IntegrationBase`. Rendering swaps the argument syntax, command-reference spelling and script variant. `design/integration.md`. [verified-source]
4. Agent quirks are overrides: Claude's integration (`src/specify_cli/integrations/claude/__init__.py`) writes skills to `.claude/skills`, adds an `argument-hint` per command, and maps canonical hook events (`session_start` to `SessionStart`, `pre_tool_use` to `PreToolUse`). [verified-source]
5. Install tracking: `IntegrationManifest` records every written file so uninstall/upgrade/switch are safe; a `generic` integration takes `--commands-dir`; external adapters are ZIPs with `integration.yml` + `__init__.py` behind a trust prompt and optional sha256. `design/integration.md`. [verified-source]
- Lesson: author once with placeholders; each harness differs only in directory, file format, argument token and a few frontmatter keys.

### 2.4 State and artifacts
- Per feature: `specs/NNN-name/` (spec, plan, research, data-model, contracts, quickstart, tasks, checklists). Pointer to the active feature: `.specify/feature.json` (`feature_directory`). Project memory: `.specify/memory/constitution.md`. Hook registry: `.specify/extensions.yml`. Bug runs: `.specify/bugs/<slug>/assessment.md`. [verified-source]
- Resume is implicit: commands re-read artifacts from the feature directory; `implement` assumes `tasks.md` exists and says to rerun `tasks` if not. No ledger or compaction handling. [verified-source]

### 2.5 Quality gates
- Constitution: `analyze` treats the constitution as "non-negotiable"; conflicts are automatically CRITICAL; changing a principle needs a separate explicit update. `plan` runs the Constitution Check before and after design and ERRORs on unjustified violations. [verified-source: `templates/commands/analyze.md` lines 58-60, 157; `plan.md`]
- Checklist gate in `implement`: counts unchecked boxes per checklist, shows a table, and on FAIL stops and asks "proceed anyway? (yes/no)". `[x]` means the requirement criterion was reviewed, not that code is done. [verified-source: `implement.md` lines 56-87]
- Caps as quality control: max 3 clarification markers, max 5 clarify questions, max 3 spec-validation iterations. [verified-source]
- Extension hooks: `before_<cmd>` / `after_<cmd>` entries in `.specify/extensions.yml`, `optional: true|false`; mandatory ones print `EXECUTE_COMMAND: <cmd>` and the prompt says "Emitting the block alone does not run the hook". Compliance is by the model. [verified-source: `plan.md`]
- Engine-enforced gate: workflow YAML step `type: gate` with `options: [approve, reject]`, `on_reject: abort` (`workflows/speckit/workflow.yml`, `workflows/bugfix/workflow.yml`). Other step types: `command`, `prompt`, `shell`, `if`, `switch`, `while`, `do-while`, `fan-out`, `fan-in`, `workflow` (`docs/workflow-steps/types.md`). Steps call the agent through the integration's CLI (`build_exec_args`). [verified-source]
- Bug flow: `bundles/bugfix/bundle.yml` composes extension `bug` (`speckit.bug.assess`, `.fix`, `.test`) + workflow `bugfix` (assess, human review gate "Review the assessment before any code change", fix, test). The assess command treats fetched URL content as untrusted input. [verified-source]

### 2.6 Weaknesses
- Gates in command prompts are self-enforced by the model; hooks say so explicitly. [verified-source]
- Heavy prompts (about 125 KB total, single commands up to 21.8 KB) and a large Python CLI/catalog/extension surface for a template system. [verified-source: file sizes, `src/specify_cli/` listing]
- Context growth: `analyze` was once forked into a subagent; its 300-500 line report returned to the main chat and long sessions froze, so `FORK_CONTEXT_COMMANDS` is now empty (`claude/__init__.py` comment; `CHANGELOG.md` "stop forking /speckit-analyze ... (#3188)"). [verified-source]
- Linear, feature-centric flow; the bug path is a separate bundle, not a variant of the main one. No evidence field or evals for the templates themselves were found in the repo (tests cover the CLI/integrations; not an exhaustive review). [verified-source for what was read; absence not proven]
- Three script variants (sh/ps/py) triple the maintenance surface; they say so by mandating parity. [verified-source]

## 3. AgentPlaybooks (https://agentplaybooks.ai/, repo `matebenyovszky/agentplaybooks` `8044b26`)

What it is: an open-source, self-hostable web product (Next.js app, Supabase, Cloudflare worker, CLI `apb`) that stores a "portable operating environment for AI agents": persona, skills, MCP servers, project instructions, memory, in one "playbook" published at a URL. README: "It is not another skill store or MCP registry". It is not a format spec by itself, but it has a JSON Schema `schemas/agentplaybook-v1alpha1.schema.json` and exports Agent Plugin ZIP, JSON, OpenAPI, MCP, Anthropic, Markdown. [verified-source: README, `server.json`, site fetch]

Data model (README "What a playbook holds"): persona (exactly 1 per playbook), instructions (AGENTS.md/CLAUDE.md content), skills (`SKILL.md`, Agent Skills format, with attachments), demonstrations (recordings of a skill being performed), MCP servers, memory (key-value with tags), Canvas (versioned markdown work documents scoped to a playbook run), secrets vault (AES-256-GCM, server-side injection `use_secret`), audit trail with hash chain. Schema `spec` keys seen: `instructions`, `skills`, `agents`, `tools` (items carry `source`, `platform`, `digest`). [verified-source]

Consumption: (a) URL/well-known skills served as markdown at `/.well-known/skills/`; (b) hosted MCP server `https://agentplaybooks.ai/api/mcp/manage` (streamable HTTP, OAuth 2.1 or `apb_live_` API key, `server.json`); (c) CLI `apb doctor|push|pull|sync` to write config for Claude Code, Cursor, Codex, Antigravity, Grok, Hermes; (d) one Claude plugin that brings all playbooks in. [verified-source]

Relevance: "playbook" here means a bundle of agent configuration, not a structured process. grep of the schema for `step|gate|workflow` found nothing relevant except a platform enum. Useful only as a portability/sync/secret-handling reference, plus the idea of an audit-friendly "doctor" and digests per skill. [verified-source for the schema grep]

Not verified: tool count of the hosted MCP server (third-party directories disagree: about 50 vs 17; Glama and mcpbundles listings, [secondary]); pricing (the site states none); behavior of the hosted service (not tested); `docs/` pages on the website beyond the main page.

## 4. Other systems (brief)

- BMAD-METHOD (`022be93`, V7 alpha). Skills-based. `skills/bmad-build/` is a stepwise workflow (`step-01-clarify-and-route.md` to `step-05-present.md`, `step-oneshot.md`) rendered by `render_skill.py` with Jinja conditions on route (`oneshot|full`) and review level (`none|quick|thorough`). Plan file frontmatter holds status (`in-review`), `baseline_revision`, `review`, `lenses_ran`. Personas are skills (`bmad-agent-dev` = "Amelia") with a `customize.toml` merged base, team, user. Trigger evals live in `skills/<name>/evals/triggers.json` (`query`, `should_trigger`) and `cases.json`. Relevant: size-adaptive route, frontmatter state, persona layering, trigger evals. [verified-source]
- Kiro specs (https://kiro.dev/docs/specs/). Files `requirements.md` (or `bugfix.md` for bug specs: current, expected and unchanged behavior), `design.md`, `tasks.md`; phases requirements, design, tasks; Requirements-First or Design-First variants; per-phase review with comments; tasks can run in dependency "waves". The page does not describe EARS, `.kiro/specs` paths or steering, so those are not verified here. Relevant: a separate bugfix document shape with "unchanged behavior" (regression guard). [verified-source: one page]
- HumanLayer (`f9bd735`). `apps/riptide-rpi-claude-plugin/skills/` has research/plan/implement skills (`create-research-questions`, `create-research`, `create-design-discussion`, `create-structure-outline`, `create-plan`, `implement-plan`, `iterate-*`, `review-artifact-comments`). Artifacts live in `.humanlayer/tasks/<task-slug>/NN-<kind>-*.md`. `implement-plan` is an orchestrator that dispatches one implementer subagent per phase with a deliberately short prompt ("do not duplicate details already in the plan"), then runs automated checks itself. Description is "Only use when the user explicitly invokes this skill by name". The older `.claude/commands` research/plan/implement files were not found in this checkout, so that lineage is not verified. [verified-source]
- Claude Code plugins/skills (host feature, used by Superpowers and BMAD above): marketplace + `plugin.json` + `skills/`, hooks in `hooks/hooks.json`. Not studied separately. [secondary]

## 5. Pattern table

| Pattern | Where seen | How it works | Verdict | Reason |
|---|---|---|---|---|
| Bootstrap injection | Superpowers `hooks/hooks.json`, `hooks/session-start`; OpenCode plugin | SessionStart (startup, clear, compact) injects one 3 KB skill wrapped in `<EXTREMELY_IMPORTANT>`; JSON shape varies by harness | Adopt | Cheap, re-injected on compaction. Keep it to routing + entry rule. |
| Skill-check enforcement | Superpowers `using-superpowers` | "1% chance" rule, announce skill, Red Flags table, `<SUBAGENT-STOP>` | Adapt | Good recall, but over-triggers; scope it to "starting a bug, feature or review" and exempt trivial edits and subagents. |
| Trigger-only description | Superpowers writing-skills; BMAD `bmad-build` description has explicit skip clauses | Description states when to use (and when not), not the steps | Adopt | Prevents the agent from following the summary; skip clauses reduce over-triggering. |
| Lazy loading by references | Superpowers `references/*.md`, SDD "read X before every round"; Spec Kit one command per phase | Body loads on invoke; sub-files only at the step that needs them | Adopt | Our loading model; make the load point a typed field of the step. |
| Hand-off by naming next skill | Superpowers (prose, diagrams); Spec Kit `handoffs:` frontmatter; BMAD step files | Next stage named in text or a frontmatter list | Adapt | Use a structured `next` with conditions; Spec Kit's `handoffs` is the closest existing shape. |
| Gates / checklists | Spec Kit Constitution Check, checklist gate, workflow `gate` step; Superpowers verification gate function | Prose checks in the prompt; typed human gate in the YAML engine | Adapt | Make each gate typed (automated check, evidence, human approval) and enforce with hooks where available; prose-only is advisory. |
| Evidence before claims | Superpowers `verification-before-completion` ("Claim / Requires / Not sufficient") | Fresh command, full output, exit code, then claim; agent reports verified by VCS diff | Adopt | Encode as a required `evidence:` slot per gate and make evals check it. |
| Plan files as state | Superpowers plan + ledger; Spec Kit `specs/NNN/`; HumanLayer `.humanlayer/tasks/<slug>`; BMAD plan frontmatter | Markdown artifacts with identity and status; git SHAs as anchors | Adopt | Survives compaction; cost of not having it was observed. |
| Re-entry / resume | Superpowers ledger + `resuming.md`; BMAD frontmatter status; Spec Kit `feature.json` | Check for existing state first; trust ledger and git over memory | Adopt | Make "on start, look for state" a standard first step of every playbook. |
| Per-harness command generation | Spec Kit integrations registry + format base classes + manifest; Superpowers hand-written adapters | One template, class per agent, render args/paths/frontmatter | Adopt | Generate thin adapters from one source; add a manifest of written files. |
| Testing process docs with subagents | Superpowers writing-skills, `tests/`, external eval lab; BMAD `evals/triggers.json` | Baseline without skill, then with; pressure scenarios; no-guidance control, 5+ reps; trigger should/shouldn't cases | Adopt | Needed for our evals folder; start with trigger cases plus 3 pressure scenarios per discipline gate. |
| Rationalization tables | Superpowers using-superpowers, verification, TDD | Excuse/reality tables at decision points | Adapt | Works for rule-skipping; do not use for output shape (measured backfire). |
| Bounded review loop | Superpowers `fix-loop.md` (5 rounds, escalate, park) | Round counter in the ledger, scoped re-review | Adapt | Matches our "review: N/5" rule; add our stop-and-ask conditions. |
| Engine-run workflow YAML | Spec Kit `workflows/*.yml`, `docs/workflow-steps/types.md` | Typed steps (command, gate, if, fan-out) calling agents via CLI | Adapt | Borrow the schema vocabulary for the machine form of a Playbook; do not depend on their engine. |
| Size-adaptive routing | BMAD `bmad-build` route/review options; Superpowers brainstorming "quick, clear task" branch | Small tasks skip depth | Adapt | Fits our S/M/L sizing; define which playbook steps are skipped per size. |
| Persona layering | BMAD `customize.toml` base/team/user merge; AgentPlaybooks persona | Role definitions merged from layered files | Adapt | Useful for agent role definitions; keep roles separate from playbooks. |
| Bug-specific shape | Spec Kit bugfix workflow; Kiro `bugfix.md` | Assess then human gate then fix then test; current/expected/unchanged behavior | Adapt | Direct input to Bug Discovery & Resolution; add Superpowers' root-cause-first Iron Law and the "3 failed fixes" stop. |

## 6. Gaps and unreachable items

- Superpowers eval lab repo (named in `docs/testing.md`) not cloned; its scenario content is unverified. Harness-side behavior that only descriptions are listed (Claude Code, Codex, Cursor) is not shown in this repo.
- AgentPlaybooks: hosted service and website docs beyond the landing page not read; MCP tool count and pricing unverified.
- Kiro: only `https://kiro.dev/docs/specs/` read; EARS, `.kiro/specs`, steering unverified.
- HumanLayer: earlier `research_codebase`/`create_plan`/`implement_plan` commands were not in this checkout (only the newer `riptide-rpi` skills).
- Claude Code plugin workflows: not studied from primary docs.
- Cost figures ($13/run) are Superpowers' own measurement on one sample project, not independent.
- Clones are in the scratchpad `research-src/` (superpowers, spec-kit, agentplaybooks, bmad, humanlayer); nothing was executed.
