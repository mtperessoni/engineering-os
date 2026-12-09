# Research synthesis: instructing coding agents (2025-2026)

Read from primary sources on 2026-12-09 by three research subagents, unless marked (unconfirmed).

## Consensus
1. State the goal, the verifiable done criteria, the hard limits and the gotchas; leave the path to the model. Prescribe steps only on the "narrow bridge": fragile, irreversible, outward or strictly ordered operations.
2. Verification is the highest-return lever: a fast, deterministic check the agent runs itself (tests, types, lint, browser/e2e, visual comparison), every iteration. An LLM judge is the weakest check; an independent evaluator beats self-QA.
3. Hard limits go into tools, hooks, permissions and deny rules, not prose. Aggressive wording (MUST, NEVER, CRITICAL, caps) makes current models over-apply rules.
4. Instruction files are short maps; each line is earned by an observed failure (a "gotcha" with its reason); detail lives in references, scripts and tools read on demand. Long files get ignored uniformly or followed too eagerly, and go stale and contradictory ("agent instruction bloat").
5. The human reviews the plan (highest leverage) and the ship; process depth scales with risk; a feature-sized workflow on a small task is the most reported failure.
6. Grade outcomes, not the path; error analysis on real transcripts before writing rules; pass^k for consistency.
7. Build to delete: every piece of scaffolding encodes an assumption about what the model cannot do; re-test it at each model change and remove what no longer moves the eval.
8. Subagents for uncorrelated context, parallel work or noisy lookups that return only the answer; not as a fixed topology per step.

## Disagreement
- Process-heavy voices (Jesse Vincent's Superpowers, Kent Beck's TDD plan.md) mandate process; even there readers report the model ignoring the mandated cycle.
- Plan size: HumanLayer reviews a detailed plan; Böckeler and spec-kit critics find plan files cost more to review than the code.

## Sources (URL — claim)
Anthropic and Anthropic engineers
- anthropic.com/engineering/building-effective-agents — workflows for well-defined tasks, agents where flexibility is needed; add complexity "only when it demonstrably improves outcomes".
- anthropic.com/engineering/effective-context-engineering-for-ai-agents — "right altitude"; "minimal set of information that fully outlines your expected behavior"; "smarter models require less prescriptive engineering".
- platform.claude.com/docs/en/agents-and-tools/agent-skills/best-practices — degrees of freedom match fragility ("narrow bridge" vs "open field"); concise; evaluations first.
- code.claude.com/docs/en/best-practices — CLAUDE.md is guidance the model may judge inapplicable; rules with no exception belong in a hook or deny rule; IMPORTANT/caps make Claude over-apply; "can it check its own work?".
- platform.claude.com/docs/en/build-with-claude/prompt-engineering/claude-prompting-best-practices — "Use this tool when…" instead of "CRITICAL: You MUST"; "prefer general instructions over prescriptive steps"; give the reason; carried-over self-verification lines cause over-verification.
- anthropic.com/engineering/harness-design-long-running-apps — "every component in a harness encodes an assumption about what the model can't do on its own"; constrain deliverables, not the path; keep a separate evaluator.
- claude.com/resources/articles/harnessing-claudes-intelligence (Lance Martin) — "what can I stop doing?"; re-test assumptions at each model step change; hard-to-reverse actions behind confirmation or dedicated tools.
- anthropic.com/engineering/demystifying-evals-for-ai-agents — "grade what the agent produced, not the path it took"; pass^k; read the transcripts.
- anthropic.com/engineering/effective-harnesses-for-long-running-agents — feature list the agent may only mark passing, never edit; one feature at a time; progress file plus git.
- anthropic.com/engineering/writing-tools-for-agents — few thoughtful tools, high-signal returns, steering error messages.
- Boris Cherny threads (threadreaderapp 2007179832300581177, 2017742741636321619) — plan mode first; "give Claude a way to verify its work" (2-3x quality); hooks for determinism; CLAUDE.md grows from observed mistakes and is pruned.
- every.to podcast with Boris Cherny and Cat Wu — scaffolding "gets pushed into the model"; "we hope that we will get rid of it in three months"; subagents' value is "uncorrelated context windows".
- simonwillison.net/2026/Jul/21/cat-and-thariq — "fewer hard constraints, more context, and fewer instructions overall"; removing examples and "do not" lines helped; "verify, verify, verify" too rigid.
- claude.dev/blog/lessons-from-building-claude-code-how-we-use-skills (Thariq Shihipar) — "State the goal and the constraints, not every step"; Gotchas is the highest-signal section; verification skills have the most measurable impact.
- claude.dev/blog/seeing-like-an-agent — tools once needed now constrain; TodoWrite replaced because the model stuck to the list.
- www-cdn.anthropic.com/58284b19e702b49db9302d5b6f135ad8871e7658.pdf (How Anthropic teams use Claude Code) — self-sufficient loops that verify by builds, tests, lints; detailed prompts only for core logic under supervision.
Practitioners
- simonwillison.net/2025/Sep/30/designing-agentic-loops — clear goal plus tools; clear success criteria; sandbox the blast radius.
- ghuntley.com/ralph — back pressure (tests, types, analysers) rejects invalid generation; one thing per loop.
- github.com/humanlayer/advanced-context-engineering-for-coding-agents — research, plan, implement; review the plan for leverage.
- humanlayer.dev/blog/writing-a-good-claude-md — under 300 lines; ~150-200 instructions followed; "never send an LLM to do a linter's job".
- mitchellh.com/writing/my-ai-adoption-journey — "if you give an agent a way to verify its work, it more often than not fixes its own mistakes"; each AGENTS.md line from a bad behaviour.
- lucumr.pocoo.org/2025/6/12/agentic-coding — fast tools; simplest thing that works.
- martinfowler.com/articles/harness-engineering.html — guides before, sensors after; deterministic sensors on every change.
- martinfowler.com/articles/exploring-gen-ai/sdd-3-tools.html — full spec workflow on a small bug is "a sledgehammer to crack a nut"; agents both ignore and over-follow instructions.
- openai.com/index/harness-engineering — "a map, not a 1,000-page instruction manual"; rules as custom linters and structural tests.
- cursor.com/blog/agent-best-practices — a clear target to iterate against; add rules only on repeated mistakes.
- hamel.dev/blog/posts/evals-faq — error analysis first; binary pass/fail; judge the goal before the steps.
- Thoughtworks Technology Radar 2026, "Agent instruction bloat" (Caution) — convert instructions into deterministic checks; re-test rules per model.
- arxiv.org/abs/2602.11988 (unconfirmed, abstract only) — context files add cost (>20%) for small or negative success change.
- blog.fsck.com/2025/10/09/superpowers (counterpoint) — mandatory process and pressure-tested skills.
