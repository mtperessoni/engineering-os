# Research: Agent Skills standard and harness behaviour

Date: 2026-11-06. Scope: input to adapter design for the Engineering OS. English only.
Tags: [verified-source] = official docs/code I fetched or read in this session (page text came through a fetch summarizer, so quote numbers before hard-coding them); [secondary] = third party; [gap] = not found.

## TL;DR

- Agent Skills (`SKILL.md` folder) is an open format, originated by Anthropic, now governed by the "Agent Skills" project (LF Projects series; governance adopted 2026-11-04). It is the only instruction format that all six harnesses read natively. [verified-source] https://agentskills.io/ , https://github.com/agentskills/agentskills (GOVERNANCE.md)
- Spec core is tiny: `name` + `description` required; optional `license`, `compatibility`, `metadata` (string->string map), `allowed-tools` (experimental). Body is free-form; <500 lines / <5000 tokens recommended. [verified-source] https://agentskills.io/specification
- Extra fields are not in the spec. Safest custom fields go in `metadata:` with unique key prefixes. Harness-specific top-level keys (Claude `paths`, `disable-model-invocation`; Cursor `paths`) are ignored by others but break Anthropic API/claude.ai uploads (hard error). [verified-source] https://code.claude.com/docs/en/skills
- The de-facto cross-client skill path is `.agents/skills/` (project) and `~/.agents/skills/` (user). Read natively by Codex, Cursor, Gemini CLI, OpenCode, VS Code Copilot; Claude Code reads only `.claude/skills/` (no `.agents`). [verified-source] per-harness links below
- No skill-to-skill dependency mechanism exists in the spec. Dependencies exist only at plugin level (Claude `dependencies`) and as Codex `agents/openai.yaml` tool deps. [verified-source]
- Entry-point instructions are fragmented: CLAUDE.md, AGENTS.md (Codex, Cursor, OpenCode, Copilot, Gemini via setting; Claude only when no CLAUDE.md), `.cursor/rules/*.mdc`, `GEMINI.md`, `.github/copilot-instructions.md`. AGENTS.md plus a thin per-harness stub is the portable core.
- Hooks (SessionStart-style context injection) exist natively in Claude Code, Codex and Cursor; OpenCode via JS plugins. Gemini CLI and Copilot hooks were not verified here. They are the best bootstrap/guardrail polyfill.
- Every harness has a non-interactive mode; machine-readable transcripts verified for Claude (`stream-json`), Codex (`--json` JSONL), Cursor (`stream-json`), Gemini (`stream-json`/`json`), OpenCode (`--format json`, schema undocumented). Copilot CLI: no JSON output documented.
- Skill evals: the standard prescribes with-skill vs without-skill runs, `evals/evals.json`, `grading.json`, `benchmark.json`; Anthropic's `skill-creator` implements it (grader/comparator/analyzer agents, description-trigger optimizer). We can reuse the file formats without the harness.
- Windows: symlinks to skill dirs are documented for Claude Code and Codex; junctions are not mentioned by any vendor [gap]. Plan for generate-copy as the fallback.

## Implications for the Engineering OS

| Decision | Item | One-line reason |
|---|---|---|
| Adopt | Canonical skills as spec-compliant `SKILL.md` folders (name, description, optional license/compatibility/metadata) | Only format read natively by all six harnesses |
| Adopt | `.agents/skills/` as the single generated/linked target, plus `.claude/skills/` for Claude | Cross-client convention; Claude is the only outlier |
| Adopt | AGENTS.md as canonical always-on instruction file, kept short (<32 KiB Codex limit; <200 lines Claude guidance) | Read by 5 of 6 harnesses; Codex hard-truncates at 32 KiB |
| Adopt | `skills-ref validate` in CI plus a lint for our own metadata keys | Official validator; catches name/dir mismatch |
| Adopt | Evals with with/without-skill baseline and `benchmark.json` shape from agentskills.io | Matches the standard; skill-creator proves it |
| Adopt | Hook-based bootstrap where available (SessionStart / sessionStart / plugin events) | Only way to load the OS catalog deterministically |
| Adapt | Custom fields live under `metadata:` as `eos.*`-style keys (e.g. `eos-version`, `eos-requires`); never new top-level keys in canonical files | Spec says metadata is for client/extra properties; top-level extras break API uploads |
| Adapt | Harness-specific frontmatter (Claude `disable-model-invocation`, `paths`, `context: fork`) added only by the generator into the Claude output, not canonical | Keeps canonical portable; other harnesses ignore or mis-handle |
| Adapt | Skill dependencies expressed as a canonical manifest (`requires:`) resolved by the generator (copies/links dependency skills together) | Spec has no dependency field |
| Adapt | Path-scoped rules: canonical glob metadata -> generate `.claude/rules/*.md` `paths:`, `.cursor/rules/*.mdc` `globs:`, `.github/instructions/*.instructions.md` `applyTo:`; AGENTS.md nested files for Codex | Each harness has its own conditional-rule syntax |
| Adapt | Subagent roles authored once, generated to `.claude/agents/*.md`, `.codex/agents/*.toml`, `.cursor/agents/*.md`, `.opencode/agents/*.md` | Four incompatible formats, same concept |
| Adapt | Catalog polyfill (generated `CATALOG.md` index referenced from AGENTS.md) for harnesses without native skills listing control | Description budgets differ (Codex 2% of context; Claude 1,536 chars/skill) |
| Avoid | Relying on symlinks/junctions as the only link mechanism on Windows | Not documented as supported; Cursor restricts; Claude gates out-of-tree rule symlinks |
| Avoid | Putting `allowed-tools` in canonical skills | Experimental; semantics differ (Claude grants for one turn only) |
| Avoid | Dynamic injection (`` !`cmd` ``), `$ARGUMENTS`, `context: fork` in portable skills | Claude-only (Copilot has experimental fork) |
| Avoid | Deep `references/` chains and monolithic SKILL.md | Spec: one level deep; <500 lines |
| Avoid | Name prefixes `anthropic-`, `claude-`, `cc-plugin-`, `synced` | Reserved by Claude Code |

## A. The Agent Skills standard

### A1. Sites, projects, governance
- agentskills.io is the official spec site. "Originally developed by Anthropic, released as an open standard"; contributions via https://github.com/agentskills/agentskills. [verified-source] https://agentskills.io/
- Governance (repo GOVERNANCE.md, adopted 2026-11-04): "Agent Skills a Series of LF Projects, LLC"; Lead Maintainers Mahesh Murag and David Soria Parra; Core Maintainers include Harald Kirschner; spec changes need Core Maintainer approval; code/spec Apache-2.0, docs CC-BY-4.0. [verified-source] cloned `agentskills/GOVERNANCE.md`, `MAINTAINERS.md`
- openagentskills.dev ("Open Agent Skills", (c) 2026) names no operator and never mentions agentskills.io; treat as an unaffiliated documentation site, not a source of truth. [verified-source] https://openagentskills.dev/docs/introduction [gap: operator unknown]
- github.com/anthropics/skills: Anthropic's example skills (`skills/`), `template/`, and `spec/` which now only says "The spec is now located at agentskills.io/specification". Apache-2.0 except docx/pdf/pptx/xlsx (source-available). Also a Claude Code plugin marketplace (`.claude-plugin/marketplace.json`). [verified-source] cloned repo, HEAD 2026-10-28
- Doc index of the standard (llms.txt): specification, client showcase, quickstart, best practices, optimizing descriptions, evaluating skills, using scripts, "adding skills support to your agent". [verified-source] https://agentskills.io/llms.txt

### A2. SKILL.md frontmatter
| Field | Req | Constraint |
|---|---|---|
| `name` | yes | 1-64 chars; unicode lowercase alnum + `-`; no leading/trailing/double hyphen; must equal parent directory name |
| `description` | yes | 1-1024 chars; what it does AND when to use it; include trigger keywords |
| `license` | no | short license name or bundled file name |
| `compatibility` | no | 1-500 chars; environment needs (product, packages, network) |
| `metadata` | no | map string -> string; "make key names reasonably unique" |
| `allowed-tools` | no | space-separated pre-approved tools, e.g. `Bash(git:*) Read`; experimental |
Source: https://agentskills.io/specification [verified-source]. The reference validator (`skills-ref`, Python, `skills-ref validate ./skill`) models exactly these six fields. [verified-source] cloned `agentskills/skills-ref/src/skills_ref/models.py`, `validator.py`
- Nothing newer than these six in the spec as of 2026-11-06. Vendor extensions are listed per harness below.
- Client lenience: the implementation guide tells clients to warn-but-load on name/dir mismatch or over-length, skip only on empty description or unparseable YAML; retry unquoted-colon descriptions. So strict compliance is for authors, not a runtime guarantee. [verified-source] https://agentskills.io/client-implementation/adding-skills-support

### A3. Directory conventions and sizes
- Required: `SKILL.md`. Optional `scripts/`, `references/` (e.g. REFERENCE.md, FORMS.md, domain files), `assets/` (templates, images, data). Any other files allowed. Relative paths from skill root, one level deep. [verified-source] https://agentskills.io/specification
- Size: SKILL.md < 500 lines; body < ~5000 tokens; keep reference files focused. [verified-source] same
- Progressive disclosure tiers: (1) catalog name+description ~50-100 tokens/skill at startup, (2) full body on activation, (3) resources on demand. [verified-source] https://agentskills.io/client-implementation/adding-skills-support
- Best practice highlights: add what the agent lacks, not what it knows; provide defaults not menus; procedures over declarations; a Gotchas section in SKILL.md; say WHEN to load each reference file; bundle scripts when agents keep re-inventing them; validation loops; plan-validate-execute. [verified-source] https://agentskills.io/skill-creation/best-practices

### A4. Discovery conventions (client side)
- Scan project `<project>/.<client>/skills/` and `<project>/.agents/skills/`, user `~/.<client>/skills/` and `~/.agents/skills/`; project overrides user on name collision; gate project skills on workspace trust; hide filtered skills from the catalog; protect activated skill content from compaction. [verified-source] https://agentskills.io/client-implementation/adding-skills-support
- The spec does not mandate locations; `.agents/skills/` is described as "a widely-adopted convention".

### A5. Custom fields, dependencies, versioning, distribution
- Custom fields: use `metadata` (string values only; quote numbers: `version: "1.0"`). Unknown top-level keys are silently ignored by Claude Code, Cursor, OpenCode; but Claude's API/claude.ai/`package_skill.py` path accepts only the six spec fields and errors on others. [verified-source] https://code.claude.com/docs/en/skills ; https://opencode.ai/docs/skills/
- Dependencies between skills: not in the spec, no `requires` field. Claude Code skills can preload others only into subagents (`skills:` list in agent frontmatter, up to 32). Codex `agents/openai.yaml` `dependencies.tools` declares MCP tool deps, not skills. Plugin-level deps: Claude `plugin.json` `dependencies` (name, marketplace, version). [verified-source] https://code.claude.com/docs/en/sub-agents ; https://learn.chatgpt.com/docs/build-skills ; https://code.claude.com/docs/en/plugins-reference
- Versioning: only convention is `metadata.version`. Claude plugin `version` pins updates; Git is the real version history. [verified-source] plugins-reference
- Distribution: no standard registry. Mechanisms: git repo copied/linked into skill paths; Claude Code plugin marketplaces (`.claude-plugin/marketplace.json`); Cursor plugin marketplaces (`.cursor-plugin/marketplace.json`); Codex plugin directory; Gemini `gemini skills install`; ChatGPT/Claude uploads. [verified-source] per-harness links

### A6. anthropics/skills and skill-creator (evaluation)
- Layout of skill-creator (read from clone): `SKILL.md` (~33 KB), `agents/{grader,comparator,analyzer}.md`, `scripts/{run_eval,run_loop,aggregate_benchmark,improve_description,generate_report,package_skill,quick_validate}.py`, `eval-viewer/{generate_review.py,viewer.html}`, `references/schemas.md`, `assets/eval_review.html`. [verified-source] cloned `anthropic-skills/skills/skill-creator`
- Method: draft skill -> 2-3 realistic test prompts -> run each with the skill and a baseline (no skill, or old-version snapshot) in clean-context subagents -> capture `timing.json` (tokens, duration) -> write assertions after seeing outputs -> grade to `grading.json` (fields `text`, `passed`, `evidence`) -> aggregate to `benchmark.json` (mean/stddev pass_rate, time, tokens, delta) -> human review in viewer -> iterate in `iteration-N/`. Blind comparator for version A/B. Separate loop optimises `description` for trigger accuracy. [verified-source] https://agentskills.io/skill-creation/evaluating-skills ; cloned skill-creator SKILL.md
- Rules of thumb from the guide: drop assertions that always pass in both configs; a skill that adds cost without pass-rate delta is not worth it. [verified-source] evaluating-skills page
- Note: skill-creator requires a harness able to spawn clean subagents; without subagents it degrades to sequential self-runs (its own SKILL.md says so).

### A7. Catalog organisation: open-agent-craft/awesome-agent-skills
- Data-driven: `data/skills.yml` (~780 lines), `categories.yml`, `tools.yml`; README generated by `scripts/generate-readme.ts`; `validate-data.ts` checks schema. Entries carry platform, category, tags, maturity (recommended/promising/experimental/archived), license, maintained, install, why_awesome. Categories by domain (AI Coding, DevOps, MCP, Evaluation, Safety) plus a "Skills by platform" index. Quality bar and security notes in `docs/`. [verified-source] cloned `awesome/` (README, docs/rating.md, docs/skill-format.md)
- Take-away for us: a single YAML registry as source, generated human index, maturity labels, explicit platform field. It is a link catalogue, not a distribution format.

## B. Harness behaviour

### B1. Claude Code
1. Entrypoints: `CLAUDE.md` (managed, user `~/.claude/CLAUDE.md`, project `./CLAUDE.md` or `./.claude/CLAUDE.md`, `CLAUDE.local.md`), `@path` imports, `.claude/rules/*.md` with `paths:` frontmatter (loads when matching file is read/edited), target <200 lines per CLAUDE.md. AGENTS.md is read only if no CLAUDE.md exists in cwd or above (v2.1.277+), or when imported; setting `claude-md-and-agents-md` loads both. `claudeMdExcludes` skips files. [verified-source] https://code.claude.com/docs/en/memory
2. Skills: `~/.claude/skills`, `.claude/skills` (walks parents to repo root; nested dirs on first file access), `--add-dir`, plugin `skills/` namespaced `/plugin:skill`, enterprise managed dir. Precedence enterprise > personal > project. Not `.agents/skills`. Catalog entry = `description`+`when_to_use` truncated at 1,536 chars. Model-invoked (Skill tool) or `/name`; `disable-model-invocation`, `user-invocable`, `paths`, `context: fork`+`agent`, `model`, `effort`, `hooks`, `allowed-tools` (grant for one turn), `skillOverrides` setting (`on|name-only|user-invocable-only|off`). Live reload. After compaction the latest invocation of each skill is re-attached, first 5,000 tokens each, 25,000 total. [verified-source] https://code.claude.com/docs/en/skills
3. Subagents: `.claude/agents/*.md`, `~/.claude/agents`, `--agents` JSON, plugin `agents/`. Fields: name, description, tools, disallowedTools, model (`sonnet|opus|haiku|fable|inherit`), permissionMode, maxTurns, skills (preload up to 32), mcpServers, hooks, memory, isolation: worktree, omitClaudeMd, effort, background. Fresh context, only summary returns; plugin agents ignore hooks/mcpServers/permissionMode. [verified-source] https://code.claude.com/docs/en/sub-agents
4. Hooks: ~35 events incl. SessionStart (matchers startup/resume/clear/compact/fork; `additionalContext` capped 10,000 chars), UserPromptSubmit, PreToolUse (allow/deny/ask, `updatedInput`), PostToolUse, SubagentStart, PreCompact, InstructionsLoaded. Types command/http/mcp_tool/prompt/agent. Exit 2 blocks. Config in settings, plugin `hooks/hooks.json`, skill/agent frontmatter. [verified-source] https://code.claude.com/docs/en/hooks
5. Plugins: `.claude-plugin/plugin.json` (name only required; skills, agents, hooks, mcpServers, lspServers, `dependencies`, `userConfig`, `version`), marketplaces via `marketplace.json` (`/plugin marketplace add`). Plugin CLAUDE.md is not loaded; ship instructions as a skill. `claude plugin validate`, `claude plugin eval` exist. [verified-source] https://code.claude.com/docs/en/plugins-reference ; https://github.com/anthropics/skills
6. Memory: CLAUDE.md (human) plus auto memory (Claude-written, first 200 lines or 25 KB loaded per session, per repo). [verified-source] memory page
7. Headless: `claude -p`, `--output-format text|json|stream-json` (+`--verbose --include-partial-messages`), `--json-schema`, `--bare` (skips hooks, skills, plugins, CLAUDE.md, auto memory; no skill list system reminder), `--resume`, `--append-system-prompt`, `--plugin-dir`. `system/init` event lists plugins/MCP servers; subagent messages carry `parent_tool_use_id`. Without `--bare`, `-p` loads everything incl. project hooks. In `-p` only `/skill` first stacked skill loads. [verified-source] https://code.claude.com/docs/en/headless
8. Symlinks: skill folders may be symlinks (loaded once if multiple point to same target); `.claude/rules` supports symlinks, but targets outside cwd need external-import approval and then only rules without `paths` load; UNC targets not followed. Junctions: [gap]. [verified-source] skills, memory pages
9. Limits: instructions are context not enforcement (use PreToolUse hooks); listing truncation 1,536 chars; AGENTS.md support depends on version; `-p` runs project hooks in untrusted folders.

### B2. OpenAI Codex (CLI / IDE)
Docs moved to https://learn.chatgpt.com/docs/ (developers.openai.com/codex/* returns 308 there).
1. Entrypoints: `~/.codex/AGENTS.override.md` or `AGENTS.md` (first non-empty), then per directory from project root to cwd: `AGENTS.override.md`, `AGENTS.md`, `project_doc_fallback_filenames`; one file per dir, concatenated root-first; `project_doc_max_bytes` default 32 KiB, stops adding when reached. `CODEX_HOME` relocates home. [verified-source] https://learn.chatgpt.com/docs/agent-configuration/agents-md
2. Skills: repo `.agents/skills` (cwd and parents to repo root), user `~/.agents/skills`, admin `/etc/codex/skills`, bundled system (skill-creator, skill-installer). Name+description+path list limited to 2% of context window (8,000 chars if unknown) or `skills.max_context_tokens` (max 10,000); descriptions shortened first, skills may be omitted with a warning. Invocation `$name`, `/skills`, or implicit. Optional `agents/openai.yaml` (`interface`, `policy.allow_implicit_invocation`, `dependencies.tools`). Disable via `[[skills.config]]` in config.toml. Symlinked skill folders followed. Same-name skills are not merged. [verified-source] https://learn.chatgpt.com/docs/build-skills
3. Subagents: `.codex/agents/*.toml` or `~/.codex/agents/` (required `name`, `description`, `developer_instructions`; optional model, reasoning effort, `skills.config`, `features.*`). Spawned on request in prompt/AGENTS.md/skill; inherit parent sandbox/approvals (cannot override in file); settings `agents.max_concurrent_threads_per_session`. [verified-source] https://learn.chatgpt.com/docs/agent-configuration/subagents
4. Hooks: `hooks.json` or `[hooks]` in config.toml at `~/.codex/` and `<repo>/.codex/` (project hooks need trusted `.codex/`; non-managed hooks must be reviewed with `/hooks`). Events: SessionStart/End, UserPromptSubmit, PreToolUse, PermissionRequest, PostToolUse, Stop, Pre/PostCompact, Pre/PostModelRequest, SubagentStart/Stop. SessionStart stdout or `additionalContext` becomes developer context and re-runs after compaction. `commandWindows` override exists. Enabled by default. [verified-source] https://learn.chatgpt.com/docs/hooks
5. Plugins: bundle skills, MCP servers, hooks, browser extensions; `/plugins` in CLI; Plugins Directory (OpenAI/workspace/personal). Manifest and local/git install not covered by the page I read (developer guide at developers.openai.com/plugins/build/plugins not fetched) [gap]. https://learn.chatgpt.com/docs/plugins
6. Memory: `features.memories` flag exists in agent config; dedicated memories page 404 [gap].
7. Headless: `codex exec`; stdout = final message only; `--json` JSONL events (`thread.started`, `turn.started/completed/failed`, `item.*`, `error`); `--output-schema`, `-o`, `--ephemeral`, `resume`, `--sandbox`, `--ignore-user-config`, `--ignore-rules`. Item type names vary by version [secondary: https://codex.danielvaughan.com/2026/04/08/codex-exec-jsonl-reference/]. Official: https://learn.chatgpt.com/docs/non-interactive-mode [verified-source]
8. Symlinks: skills yes (documented). Windows junction: [gap].
9. Limits: 32 KiB AGENTS.md cap; skills silently omitted when over budget; hooks need trust review.

### B3. Cursor
1. Entrypoints: `.cursor/rules/*.mdc` (only `.mdc`; plain `.md` ignored in rules dir) with `description`, `globs`, `alwaysApply`; types Always / Apply Intelligently / Specific Files / Manual; subfolders allowed; <500 lines advised. AGENTS.md at root and nested subdirs, no metadata. User Rules (UI, not files), Team Rules (dashboard, precedence Team > Project > User). [verified-source] https://cursor.com/docs/context/rules
2. Skills: project `.agents/skills`, `.cursor/skills`; user `~/.agents/skills`, `~/.cursor/skills`; compat `.claude/skills`, `.codex/skills` (project and user); nested scanned recursively and scoped. Fields: name, description, `paths`, `disable-model-invocation`, `icon`, `color`, `metadata`, legacy `globs`. Invoke by `/name`, automatically, or as Custom Mode. `/migrate-to-skills` (2.4+). No documented size/count limit. Cloud agents sync only `~/.cursor/skills`. [verified-source] https://cursor.com/docs/context/skills
3. Subagents: `.cursor/agents/*.md` (also `.claude/agents`, `.codex/agents`; `.cursor` wins). Fields name, description, model, `readonly`, `is_background`. Clean context; nesting limited to one level below main. [verified-source] https://cursor.com/docs/subagents
4. Hooks: `.cursor/hooks.json`, `~/.cursor/hooks.json` (`version: 1`); events sessionStart (can return `additional_context`, `env`; docs call it fire-and-forget), preToolUse, beforeShellExecution, stop, subagentStart, preCompact, etc.; loads Claude Code hooks for compatibility; exit 2 blocks. [verified-source] https://cursor.com/docs/hooks
5. Plugins: `.cursor-plugin/plugin.json` (rules, skills, agents, commands, hooks, `mcp.json`) or "Agent Plugin" root `plugin.json` (skills + MCP); team marketplaces via `.cursor-plugin/marketplace.json`; local `~/.cursor/plugins/local/`. Rules/skills cannot be imported alone from GitHub; must be packaged as plugin. [verified-source] https://cursor.com/docs/plugins
6. Memory: not researched [gap].
7. Headless: `cursor-agent`/`agent -p`, `--output-format text|json|stream-json`, `--stream-partial-output`, `--force`; events system/init, assistant, tool_call (started/completed), result. Whether rules/skills load headless: not documented on that page [gap]. https://cursor.com/docs/cli/headless [verified-source]
8. Symlinks: for local plugins only if target resolves inside the local folder. Skills dir symlinks: [gap].
9. Limits: `.md` rules silently ignored; user rules not file-based (cannot be generated); Windows PowerShell installer for CLI.

### B4. Gemini CLI (brief)
- Instructions: `~/.gemini/GEMINI.md`, workspace and parent `GEMINI.md`, JIT subdirectory discovery, `@file` imports, `context.fileName` list can include `AGENTS.md`; `/memory show|reload`. [verified-source] https://geminicli.com/docs/cli/gemini-md/
- Skills: `~/.gemini/skills` or `~/.agents/skills`; `.gemini/skills` or `.agents/skills`; extension and built-in tiers; `activate_skill` tool with user consent; `/skills list|enable|disable|reload`, `gemini skills install`. [verified-source] https://geminicli.com/docs/cli/skills/
- Headless: `-p`, `--output-format json` (`response`, `stats`) and streaming JSONL (init, message, tool_use, tool_result, error, result). [verified-source] https://geminicli.com/docs/cli/headless/
- Warning from the docs: Gemini CLI replaced by Antigravity CLI on 2026-06-18 for unpaid/Google One users; docs may be outdated. Hooks, subagents, extensions not verified [gap].

### B5. GitHub Copilot (VS Code / coding agent / CLI)
- Instructions: `.github/copilot-instructions.md`; `.github/instructions/*.instructions.md` with `applyTo` globs and `excludeAgent`; `AGENTS.md` anywhere (nearest wins); root `CLAUDE.md` or `GEMINI.md` accepted. Personal > repo > org priority, all provided. [verified-source] https://docs.github.com/en/copilot/how-tos/configure-custom-instructions/add-repository-instructions
- Skills (VS Code): `.github/skills`, `~/.copilot/skills`; local sessions also `.claude/skills`, `.agents/skills`, `~/.claude/skills`, `~/.agents/skills`. Frontmatter name (64), description (1024), `argument-hint`, `user-invocable`, `disable-model-invocation`, `context: fork` (experimental, needs `github.copilot.chat.skillTool.enabled`). [verified-source] https://code.visualstudio.com/docs/copilot/customization/agent-skills
- Copilot CLI: `-p`, `--allow-tool`, `--share` transcript (Markdown); no JSON/JSONL output documented. Custom agents (`.agent.md`) and hooks pages not read [gap]. https://docs.github.com/en/copilot/how-tos/copilot-cli/automate-copilot-cli/run-cli-programmatically [verified-source]

### B6. OpenCode (brief)
- Instructions: project `AGENTS.md` (fallback `CLAUDE.md`), global `~/.config/opencode/AGENTS.md` (fallback `~/.claude/CLAUDE.md`); `instructions` array in `opencode.json` takes paths, globs (e.g. `.cursor/rules/*.md`), URLs; does not auto-expand `@file`. `OPENCODE_DISABLE_CLAUDE_CODE=1` turns fallbacks off. [verified-source] https://opencode.ai/docs/rules/
- Skills: `.opencode/skills`, `.claude/skills`, `.agents/skills` (walk to worktree root); global `~/.config/opencode/skills`, `~/.claude/skills`, `~/.agents/skills`; spec frontmatter, unknown fields ignored; `skill` tool lists catalog in its description; `permission.skill` allow/deny/ask with patterns. [verified-source] https://opencode.ai/docs/skills/
- Agents: `.opencode/agents/*.md` or `~/.config/opencode/agents/`; fields description (req), mode `primary|subagent|all`, model `provider/id`, `permission`. [verified-source] https://opencode.ai/docs/agents/
- Plugins: JS/TS modules in `.opencode/plugins/`, `~/.config/opencode/plugins/`, or npm via config; events incl. `session.created`, `tool.execute.before/after`, `session.compacted`. [verified-source] https://opencode.ai/docs/plugins/
- Headless: `opencode run --format json` (schema undocumented), `opencode serve` HTTP. [verified-source] https://opencode.ai/docs/cli/

## C. Synthesis

### C1. Compatibility matrix
Legend: native / partial / polyfill / none / ? (not verified). Sources are in section B.

| Capability | Claude Code | Codex | Cursor | Gemini CLI | Copilot (VS Code/CLI) | OpenCode |
|---|---|---|---|---|---|---|
| Spec SKILL.md read | native | native | native | native | native (VS Code) | native |
| `.agents/skills/` (project+user) | none (use `.claude/skills`) | native | native | native | native (local sessions) | native |
| `.claude/skills/` | native | none | native (compat) | none | native (local) | native |
| Skill catalog budget control | partial (1,536 chars/skill, `skillOverrides`) | partial (2% ctx, `max_context_tokens`) | ? | ? | ? | partial (permission hides) |
| Model-invoked skills | native | native | native | native (consent prompt) | native | native |
| User slash invoke | `/name` | `$name` | `/name` | `/skills` mgmt | `/name` | none documented |
| Skill-to-skill deps | none | none (tool deps only) | none | none | none | none |
| AGENTS.md | partial (only if no CLAUDE.md; or import) | native (32 KiB cap) | native (root+nested) | partial (`context.fileName`) | native (nearest) | native |
| Own entry file | CLAUDE.md + `@imports` | AGENTS.override.md | `.cursor/rules/*.mdc` | GEMINI.md + `@imports` | copilot-instructions.md | AGENTS.md / `instructions[]` |
| Path-scoped rules | native (`paths:`) | polyfill (nested AGENTS.md) | native (`globs`) | polyfill (JIT subdir GEMINI.md) | native (`applyTo`) | partial (`instructions` globs = always on) |
| Subagents (files) | native `.claude/agents/*.md` | native `.codex/agents/*.toml` | native `.cursor/agents/*.md` (reads `.claude`,`.codex`) | ? | ? (`.agent.md` unverified) | native `.opencode/agents/*.md` |
| Skill preload into subagent | native (`skills:`) | native (`skills.config`) | ? | ? | ? | partial (permission) |
| Hooks: context at session start | native SessionStart | native SessionStart | native sessionStart | ? | ? | partial (plugin `session.created`) |
| Hooks: block tool call | native PreToolUse | native PreToolUse | native preToolUse | ? | ? | partial (`tool.execute.before`) |
| Plugin/marketplace | native (`.claude-plugin`) | native (plugins dir; manifest unverified) | native (`.cursor-plugin`) | native extensions (unverified) | ? | native (npm/JS) |
| Memory | native (CLAUDE.md + auto memory) | partial (`features.memories` unverified) | ? | native (`/memory`, GEMINI.md) | none documented | none documented |
| Headless run | native `-p` | native `exec` | native `-p` | native `-p` | native `-p` | native `run` |
| Machine-readable transcript | native stream-json | native `--json` JSONL | native stream-json | native stream-json | none documented (`--share` md) | partial (`--format json`, schema undocumented) |
| Headless loads project config | yes (`--bare` disables) | yes (`--ignore-user-config`, `--ignore-rules`) | ? | ? | ? | ? |
| Skill dir symlink | native | native | ? | ? | ? | ? |
| Windows junction | ? | ? | ? | ? | ? | ? |

### C2. Adapter implications (what is native vs polyfilled)
1. Skills: one canonical `skills/<name>/` tree. Generator emits (a) `.agents/skills/` for Codex, Cursor, Gemini, Copilot, OpenCode and (b) `.claude/skills/` for Claude. Prefer a real copy (or symlink where verified) over junctions. Project-scope isolation = generate per-project subset into the project; user-scope = global subset only.
2. Always-on instructions: generate AGENTS.md (canonical, small) and a 3-line `CLAUDE.md` containing `@AGENTS.md` (Claude then loads both without losing CLAUDE-specific rules); Gemini needs `context.fileName` including AGENTS.md; Cursor and Copilot read AGENTS.md natively; OpenCode natively.
3. Catalog polyfill: where native skills are absent or budget-limited, AGENTS.md carries a one-line pointer to a generated `CATALOG.md` (name, 1-line trigger, path) and tells the agent to Read the SKILL.md when a trigger matches (the standard's own "file-read activation" pattern). Keep descriptions short so Codex 2% budget and Claude 1,536-char cap are not hit.
4. Path-scoped rules: canonical rule file with glob metadata; generator outputs Claude `paths:` rule, Cursor `.mdc` (`globs`, `alwaysApply: false`), Copilot `.instructions.md` (`applyTo`); for Codex/Gemini/OpenCode fall back to nested AGENTS.md or a skill with a precise description.
5. Roles/subagents: canonical role definition (name, description, instructions, model class, tool class) -> four generated formats. Note Codex cannot override sandbox per agent; Claude plugin agents ignore hooks/permissionMode; Cursor limits nesting.
6. Bootstrap/guardrails: SessionStart-type hook (Claude, Codex, Cursor) running a script that prints the project's active skill set/versions as factual context (Claude warns that out-of-band "instructions" phrasing can trip injection defenses; keep it factual, <10,000 chars). Guardrails (deny destructive commands) must be PreToolUse hooks, not prose. Cursor can reuse Claude hooks.json semantics (exit 2).
7. Eval harness: run each skill in `claude -p --bare --output-format stream-json`, `codex exec --json --ephemeral --ignore-user-config`, `agent -p --output-format stream-json`, `gemini -p --output-format stream-json`; parse skill activation events from tool-call items; reuse agentskills.io `evals.json`/`grading.json`/`benchmark.json`. Bare/ignore flags are needed so user config does not leak into baselines. Copilot/OpenCode eval support is weak (no/undocumented schema).
8. Distribution: git repo is the source of truth; optional Claude plugin and Cursor plugin wrappers generated from it (Cursor cannot import loose skills/rules from GitHub). Add `skills-ref validate` and `claude plugin validate --strict` to CI.
9. Validation of custom metadata: canonical frontmatter limited to spec fields; custom data under `metadata` with string values; schema-check in CI; strip to spec fields for any API/claude.ai upload.

## Unavailable sources / gaps
- openagentskills.dev: operator and spec relationship not stated on the page fetched; other pages (About, Specification) not read.
- https://learn.chatgpt.com/docs/noninteractive and /memories returned 404 (correct non-interactive URL was /non-interactive-mode); Codex memories, plugin manifest/marketplace format (developers.openai.com/plugins/build/plugins) not read.
- Not verified: Cursor memory and whether headless loads rules/skills; Gemini hooks/subagents/extensions; Copilot custom agents (`.agent.md`) and hooks; Copilot CLI JSON output; OpenCode JSON schema; any vendor statement on Windows junctions or Windows-specific skill symlink behaviour.
- Fetched pages were summarized by a fetch model, not read verbatim; confirm exact numbers (1,536, 5,000/25,000, 32 KiB, 2%) against the live docs before encoding in generators. Claude Code docs pages were truncated at ~100k chars for skills, sub-agents and hooks (tail not read).
- Cloned (read-only, no code run): anthropics/skills, agentskills/agentskills, open-agent-craft/awesome-agent-skills under the session scratchpad `research-src/`.
