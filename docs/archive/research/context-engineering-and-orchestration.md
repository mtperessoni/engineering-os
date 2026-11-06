# Research: context engineering and orchestration

Date: 2026-11-06. Purpose: evidence base for the Engineering OS (rules, skills, playbooks, agent roles, knowledge; Claude Code, Codex, Cursor).
Tags: [verified-source] = page fetched and read on 2026-11-06; [secondary] = reported by a search result or another article, not read at the primary.

## TL;DR

- Context is a finite, degrading resource: more tokens do not mean better answers. Aim for the smallest set of high-signal tokens. [verified-source]
- Four techniques cover everything: write (persist outside the window), select (pull in on demand), compress (summarise/trim), isolate (separate windows). [verified-source]
- Context rot is measured, not folklore: Chroma tested 18 models and all degrade as input grows, even on trivial tasks. [verified-source]
- Progressive disclosure (metadata, then body, then linked files) is the official skill design; keep SKILL.md under 500 lines. [verified-source]
- Keep always-loaded files (CLAUDE.md, rules) short; every line costs attention on every task. [verified-source]
- Execution state belongs on disk (progress file, JSON feature list, git commits), not in chat history. [verified-source]
- Multi-agent costs about 15x chat tokens and fits breadth-first, parallelisable work; most coding is a poor fit. Cognition argues for a single-threaded default. [verified-source]
- Subagents earn their cost for noisy exploration, independent review and parallel read-only work; they return 1,000-2,000 token summaries. [verified-source]
- Loops need hard stops: iteration caps, "after two failed corrections, clear and re-prompt". [verified-source]
- Review research and plans, not only code: an error in a plan multiplies into hundreds of lines. [verified-source]

## Implications for the Engineering OS

| Verdict | Item | Reason |
|---|---|---|
| Adopt | Three-level disclosure for skills (frontmatter, SKILL.md body, one-level-deep references) | Official pattern; metadata is the only always-on cost |
| Adopt | Tiny always-loaded core (rules index + routing table), everything else lazy | CLAUDE.md length is attention cost on every task |
| Adopt | Task state as files in the repo (plan.md, progress.md, features.json) | Survives compaction, restarts and tool switches |
| Adopt | Research, then plan, then implement, with a human review of research and plan | Highest-leverage review point; fresh context per phase |
| Adopt | Subagents only for exploration, independent review, noisy output | Documented to cost tokens and sometimes time |
| Adopt | Explicit return contract for subagents (short, with file references) | Prevents the context flood subagents exist to avoid |
| Adapt | Compaction: use focused manual compaction with instructions plus on-disk notes | Auto-compaction guesses what matters; traceability needs files |
| Adapt | Tool-agnostic knowledge as plain Markdown with an index; thin per-tool adapters | Each tool loads rules differently; one canonical source |
| Adapt | Todo recitation (rewrite plan file as work proceeds) | Manus pattern; use the plan file itself, not a separate artifact |
| Adapt | Stable-prefix discipline (no volatile text at top of always-loaded files) | Cache hit rate drives cost; Manus calls it the top metric |
| Avoid | Parallel code-writing subagents sharing one task | Conflicting implicit decisions (Cognition); Anthropic says poor fit |
| Avoid | A general orchestrator agent in the MVP | Adds cost and failure modes; workflows (code paths) first |
| Avoid | Vector/RAG memory over the rules corpus | Just-in-time file search with an index is enough at this size |
| Avoid | Pre-loading all skills/docs "just in case" | Direct cause of context rot and noise |

## 1. Definitions and the four techniques

- Anthropic: context engineering is "the set of strategies for curating and maintaining the optimal set of tokens (information) during LLM inference"; it extends prompt engineering to everything the model sees (prompt, tools, history, retrieved data). Agents are LLMs using tools in a loop. https://www.anthropic.com/engineering/effective-context-engineering-for-ai-agents (2025-09-29) [verified-source]
- LangChain taxonomy (write / select / compress / isolate): scratchpads and memories (write); selecting memories, tools and knowledge (select); summarisation and trimming (compress); multi-agent, sandboxes and state schema (isolate). https://www.langchain.com/blog/context-engineering-for-agents (2025-07-02) [verified-source]
- HumanLayer factor 3 "Own your context window": everything is context engineering; own the format of what you feed the model, and filter or hide resolved errors for density. https://github.com/humanlayer/12-factor-agents/blob/main/content/factor-03-own-your-context-window.md (page undated; guide 2025) [verified-source]
- Mapping to the OS: write = progress/plan files; select = routing table + skill triggers; compress = focused compaction, subagent summaries; isolate = fresh sessions, subagents, worktrees.

## 2. Context windows and context rot

- Anthropic: accuracy of recall declines as token count grows; transformers relate every token to every other token (n^2), so each token draws down an "attention budget". Degradation rates vary by model. https://www.anthropic.com/engineering/effective-context-engineering-for-ai-agents (2025-09-29) [verified-source]
- Chroma "Context Rot" (2025-07-14): 18 LLMs (Claude, GPT, Gemini, Qwen) all get less reliable as input length grows, non-uniformly; even a repeated-words copy task degrades. https://www.trychroma.com/research/context-rot [verified-source]
  - One distractor lowers accuracy vs baseline; four compound it.
  - Low needle-question similarity degrades faster with length.
  - Shuffled haystacks beat logically coherent ones across all 18 models (structure matters, not only content).
  - LongMemEval (306 prompts): ~113k-token full prompts vs ~300-token focused prompts; every model did markedly better on focused prompts.
  - Caveat from the authors: tasks are deliberately simple; real-world degradation may be worse; mechanisms are not explained.
- Manus: agents mimic patterns in context; repetitive action/observation histories cause drift and over-generalisation; add controlled variation. https://manus.im/blog/Context-Engineering-for-AI-Agents-Lessons-from-Building-Manus (2025-07-18) [verified-source]
- HumanLayer: keep context utilisation roughly 40-60% depending on problem complexity. https://github.com/humanlayer/advanced-context-engineering-for-coding-agents/blob/main/ace-fca.md (undated, 2025) [verified-source]. Note: this is a practitioner heuristic, not a measured threshold.

## 3. Compaction and summarisation without losing traceability

- Compaction = summarise near the limit and restart a window from the summary. Claude Code keeps the summary plus the five most recently accessed files. Clearing old tool results is the lightest form. https://www.anthropic.com/engineering/effective-context-engineering-for-ai-agents (2025-09-29) [verified-source]
- Claude Code docs: run `/compact` with instructions (e.g. "focus on the auth bug fix") so the summary keeps what you choose; project-root CLAUDE.md and unscoped rules reload from disk after compaction, while path-scoped rules and nested CLAUDE.md are summarised away, so a rule that must persist should not be path-scoped. https://code.claude.com/docs/en/context-window (retrieved via search 2026-11-06) [secondary]
- LangChain: Claude Code auto-compacts after exceeding 95% of the window (as of 2025-07); recursive/hierarchical summarisation and handoff-time summarisation (Cognition) are named strategies. https://www.langchain.com/blog/context-engineering-for-agents (2025-07-02) [verified-source]. The threshold may have changed since; treat as dated.
- Restorable compression (Manus): drop a page's body but keep the URL; drop a document but keep its path. This is the traceability rule: compress content, never the pointer. https://manus.im/blog/Context-Engineering-for-AI-Agents-Lessons-from-Building-Manus (2025-07-18) [verified-source]
- Cognition: summarisation is hard; deciding what matters needs investment, even a fine-tuned model; it still hits a limit. https://cognition.com/blog/dont-build-multi-agents (2025-06-12) [verified-source]
- HumanLayer "intentional compaction": deliberately distil into a structured artifact (progress file, plan with status) before starting a fresh window. The heavy consumers: file searches, code-flow tracing, edits, test/build logs, large JSON. (same ace-fca.md) [verified-source]
- API level: Anthropic has a `context_management` beta with edits such as `clear_tool_uses_20250919` and a summarisation edit (`compact_20260112`), per LiteLLM docs; the Anthropic primary was not read. https://docs.litellm.ai/docs/claude_code_context_management [secondary]
- OS rule: a summary is acceptable only if each claim keeps a pointer (file path, commit, URL) to its source.

## 4. Progressive disclosure and context routing

- Skills: level 1 = name + description in the system prompt at startup; level 2 = SKILL.md body when relevant; level 3 = linked files opened on demand. https://www.anthropic.com/engineering/equipping-agents-for-the-real-world-with-agent-skills (2025-10-16) [verified-source]
- Authoring limits: name max 64 chars (lowercase, digits, hyphens), description max 1,024 chars, SKILL.md body under 500 lines, references one level deep (nested references get partially read with `head`), a table of contents on reference files over 100 lines. Description drives selection from potentially 100+ skills; write it in third person, with what and when. https://platform.claude.com/docs/en/agents-and-tools/agent-skills/best-practices [verified-source]
- Scripts are run, not read: only output costs tokens; prefer scripts for deterministic steps. (same page) [verified-source]
- Always-loaded files: "Keep CLAUDE.md short"; include only what the model cannot infer from code (commands, misleading places, off-repo decisions, things corrected twice). If something must happen every time, use a hook or deny rule, since CLAUDE.md is guidance the model may judge inapplicable. https://code.claude.com/docs/en/best-practices (retrieved 2026-11-06) [verified-source]
- Just-in-time retrieval: keep lightweight references and load with tools; Claude Code mixes up-front CLAUDE.md with glob/grep. Cost: slower, needs good heuristics. https://www.anthropic.com/engineering/effective-context-engineering-for-ai-agents [verified-source]
- Routing evidence: applying RAG to tool descriptions improved tool selection accuracy about 3x (papers cited by LangChain); relevant when the tool/skill list grows. https://www.langchain.com/blog/context-engineering-for-agents [verified-source, cited second-hand]
- Tool-count discipline: minimal, non-overlapping tools; consistent prefixes (`browser_`, `shell_`) help group constraints (Manus). [verified-source, sources above]
- Manus: do not add/remove tools mid-task (invalidates cache, confuses earlier turns); mask instead. Same for the OS: do not rewrite the always-loaded prefix mid-session. [verified-source]

## 5. Memory vs shared memory vs session state

- Session state: the live window. Ephemeral, expensive, compacted automatically.
- Agent memory (per agent, cross-session): notes the agent writes and reloads (NOTES.md, to-do lists; memory tool in beta with Sonnet 4.5; Pokemon example of 1,234 steps). https://www.anthropic.com/engineering/effective-context-engineering-for-ai-agents [verified-source]
- Auto memory vs compaction: auto memory is the agent's own note-taking; compaction compresses live state. https://www.ai-toolbox.co/claude-management-and-productivity/claude-compacting-conversation-2026 [secondary]
- Shared memory: files in the repo or an external store that several agents read; the lead saves its plan to memory because context past 200,000 tokens is truncated. https://www.anthropic.com/engineering/multi-agent-research-system (2025-06-13) [verified-source]
- Risk of auto memories: unwanted facts injected into unrelated tasks (Willison example cited by LangChain). https://www.langchain.com/blog/context-engineering-for-agents [verified-source, cited second-hand]
- HumanLayer factor 5: execution state (step, retries) can mostly be inferred from the event history; unifying it gives one source of truth, easy serialisation, resume, and fork. https://github.com/humanlayer/12-factor-agents/blob/main/content/factor-05-unify-execution-state.md [verified-source]
- OS split: knowledge (stable, reviewed, versioned Markdown) vs task state (per task, disposable, on disk) vs personal memory (tool-specific, never the source of truth).

## 6. Multi-agent orchestration trade-offs

For:
- Anthropic research system: orchestrator-worker; Opus 4 lead + Sonnet 4 subagents beat single-agent Opus 4 by 90.2% on an internal research eval; token usage explained about 80% of BrowseComp variance. https://www.anthropic.com/engineering/multi-agent-research-system (2025-06-13) [verified-source]
- Cost: agents about 4x chat tokens, multi-agent about 15x; viable only for high-value tasks. (same) [verified-source]
- Good fit: breadth-first, heavily parallel, information beyond one window, many tools. Poor fit: shared context, many dependencies, "most coding tasks". (same) [verified-source]
- Effort scaling embedded in prompts: simple fact-finding 1 agent / 3-10 tool calls; comparisons 2-4 subagents / 10-15 calls each; complex research 10+ subagents. (same) [verified-source]

Against:
- Cognition: share full traces, not messages; actions carry implicit decisions; parallel subagents produce clashing decisions (Flappy Bird example). Default: single-threaded linear agent, plus a compression layer for long tasks; subagents only for well-defined questions that do not write code in parallel. https://cognition.com/blog/dont-build-multi-agents (2025-06-12) [verified-source]
- Anthropic "Building effective agents": use the simplest solution; add complexity only when it measurably helps; frameworks can obscure prompts. https://www.anthropic.com/engineering/building-effective-agents (2024-12-19) [verified-source]
- Claude Code docs: subagents help for parallel work, noisy output, independent review, and tool-restricted reviewers, but each costs tokens; a fresh subagent must regather context so it can be slower; handing the same task to a subagent does not improve the answer. https://code.claude.com/docs/en/best-practices (2026-11-06) [verified-source]
- Model-specific caution: Opus 4.6 prompting docs warn of over-spawning subagents. https://platform.claude.com/docs/en/build-with-claude/prompt-engineering/claude-prompting-best-practices (via search) [secondary]
- HumanLayer: "subagents are about context control", not role-play. https://github.com/humanlayer/advanced-context-engineering-for-coding-agents/blob/main/ace-fca.md [verified-source]

Workflow patterns (code-driven, preferable to a free orchestrator): prompt chaining, routing, parallelisation (sectioning/voting), orchestrator-workers, evaluator-optimizer. https://www.anthropic.com/engineering/building-effective-agents [verified-source]

Update 2026: Claude Code now delegates to subagents on its own and runs them in the background by default; context exhaustion is described as rare, so the case for subagents shifted toward noise isolation and independent review rather than window size. https://code.claude.com/docs/en/best-practices (2026-11-06) [verified-source]

## 7. Handoff contracts

- Subagent returns a condensed summary of about 1,000-2,000 tokens after using tens of thousands. https://www.anthropic.com/engineering/effective-context-engineering-for-ai-agents [verified-source]
- Artifacts over messages: subagents write output to external storage and return lightweight references, avoiding the "game of telephone" and token copying. https://www.anthropic.com/engineering/multi-agent-research-system [verified-source]
- Cognition's failure mode: a bare task copy is insufficient; multi-turn tasks carry decisions that the subagent cannot see. Hand over decisions and constraints, not just the goal. [verified-source]
- Independent review works because the reviewer has not seen the reasoning; give it the spec/diff, not the conclusion; tell it what to skip (e.g. "skip style"), since a reviewer asked for problems will always find something. https://code.claude.com/docs/en/best-practices [verified-source]
- Tools for a reviewer: restrict to Read/Grep/Glob so the limit is enforced by the harness, not the prompt. (same) [verified-source]
- Suggested contract fields (OS design, derived from the above, not from one source): goal, acceptance items, done condition, paths to read first, forbidden actions; return = status, files, evidence pointers, gaps, with a size cap.

## 8. Execution state on disk for long-running work

- Anthropic harness (2025-11-26): an initializer session makes `init.sh`, a progress log, and the first git commit; later sessions do one feature at a time, read progress + git log first, commit and update notes at the end. A feature list in JSON (200+ items, all initially failing) where agents may change only `passes`; JSON chosen because models overwrite it less than Markdown. https://www.anthropic.com/engineering/effective-harnesses-for-long-running-agents [verified-source]
- Failure modes and fixes from the same post: declaring done too early (feature list); undocumented progress (progress file + git); marking done prematurely (browser end-to-end testing, self-verification); wasted startup time (init.sh). [verified-source]
- Manus: a typical task is about 50 tool calls; rewrite todo.md as you go to keep goals in the recent end of context. https://manus.im/blog/Context-Engineering-for-AI-Agents-Lessons-from-Building-Manus [verified-source]
- HumanLayer: after each verified phase, compact status back into the plan file. https://github.com/humanlayer/advanced-context-engineering-for-coding-agents/blob/main/ace-fca.md [verified-source]
- Claude Code docs: once SPEC.md exists, start a fresh session to build from it, so the build starts with clean context and a written definition of done. https://code.claude.com/docs/en/best-practices [verified-source]

## 9. Research, plan, implement (HumanLayer)

- Research (files, flows, causes) then Plan (exact steps, files, verification per phase) then Implement phase by phase. On a 300k LOC Rust codebase: a bug-fix PR approved next morning; two features (~35k LOC) drafted in ~7 hours vs 3-5 senior-days estimated each; failures reported too (a dependency removal failed after 7 hours; a race condition took two weeks). https://github.com/humanlayer/advanced-context-engineering-for-coding-agents/blob/main/ace-fca.md [verified-source]. Single-author account; no controlled comparison.
- Review leverage: a bad plan line leads to hundreds of bad code lines, a research error to thousands. (same) [verified-source]

## 10. Loop prevention and cost control

- Stopping conditions: cap iterations; pause at checkpoints or when blocked. https://www.anthropic.com/engineering/building-effective-agents [verified-source]
- Recovery rule: after two failed corrections run `/clear` and write a better prompt, because a third correction sits on top of two failed attempts that the model keeps re-reading. https://code.claude.com/docs/en/best-practices [verified-source]
- Keep errors visible (Manus) but compact them (HumanLayer factor 9 "Compact errors into context window"); hide resolved errors. [verified-source for titles/claims above]
- Small focused agents: roughly 3-10 steps, 20 at most. https://github.com/humanlayer/12-factor-agents/blob/main/content/factor-10-small-focused-agents.md [verified-source]
- Cost levers: KV-cache hit rate is the key metric; cached input $0.30/MTok vs $3/MTok uncached on Sonnet (2025 prices; Manus input:output about 100:1); stable prefix, append-only context, deterministic serialisation. https://manus.im/blog/Context-Engineering-for-AI-Agents-Lessons-from-Building-Manus [verified-source]
- Prompt cache lifetime (Claude Code docs, 2026): about one hour on a subscription, five minutes on API key; subagents get five minutes; an idle session past ~200K tokens is compacted before expiry. https://code.claude.com/docs/en/best-practices [verified-source]
- Tool output limits: Claude Code caps tool responses at 25,000 tokens by default; paginate/filter/truncate and tell the agent how to narrow. https://www.anthropic.com/engineering/writing-tools-for-agents (2025-09-11) [verified-source]
- Background work keeps spending (loops, goal checks, subagents); use `/usage` to see cost by skill/subagent. https://code.claude.com/docs/en/best-practices [verified-source]

## 11. Rules of thumb (numbers where sources give them)

1. Always-loaded text: only what the model cannot infer from the repo; prune anything not corrected twice or not load-bearing. No numeric limit in the source for CLAUDE.md length; set an OS budget and measure (see evaluation-practices.md).
2. SKILL.md body < 500 lines; description <= 1,024 chars; references one level deep; ToC for reference files > 100 lines.
3. Target context utilisation about 40-60% for hard tasks (heuristic, HumanLayer); treat anything higher as a reason to compact or restart.
4. Compact between phases, not mid-edit; use `/compact` with a focus instruction; keep pointers for everything dropped.
5. Start a fresh session for build after research/plan; write the plan to a file first.
6. Subagent return: about 1,000-2,000 tokens, with file pointers; large artifacts go to disk.
7. Tool output cap: 25,000 tokens (Claude Code default); design own tools to return less.
8. Agent scope: 3-10 steps, at most about 20, per focused agent.
9. Budget multiples: single agent about 4x chat tokens, multi-agent about 15x; use multi-agent only when the task value and parallelism justify it.
10. Effort scaling: 1 agent for simple lookups; 2-4 subagents for comparisons; more only for breadth research (Anthropic prompts).
11. Stop rule: two failed corrections then clear and re-prompt; hard iteration cap on any loop.
12. Review plans and research before code; review code with a fresh-context reviewer and a "skip style" brief.
13. One feature/slice per session, commit at the end, progress file updated (Anthropic harness).
14. Keep the prompt prefix stable; never insert volatile data (timestamps) at the top of always-loaded files.

## Unavailable sources and gaps

- Anthropic primary documentation for the `context_management` API (compaction, tool-use clearing) was not read; only LiteLLM's description was found. [secondary]
- Claude Code context-window page (code.claude.com/docs/en/context-window) and the Opus 4.6 prompting note were seen only through search summaries, not fetched in full.
- HumanLayer "dumb zone" term: not present in the fetched ace-fca.md page; not cited. The talk video was not reviewed.
- HumanLayer 12-factor factor 3, 5 and 10 pages were read; factors 9 and 12 only by title from the index page.
- LangChain/LangGraph posts beyond "Context Engineering" (e.g. 2026 posts) were not searched in depth. No other 2026 primary sources beyond the Claude Code docs were verified.
- Numbers from 2025 sources (cache prices, 95% auto-compact, 200k truncation, model names) are dated; re-check before encoding in rules.
