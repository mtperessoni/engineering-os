# Plan 088: the research behind the levers (2026-12-12)

Labels: confirmed = a primary page was read in full or the repo was read; probable = a search summary or a vendor or community blog. Search snippets are not quoted; numbers are as the source gave them.

## Question

How can the e2e step of the skills be faster and more assertive: reusable flows (login and the like), product docs loaded by progressive disclosure, and what Playwright, Claude and Anthropic engineers recommend beyond that.

## Sources

| Source | What it gave | Label |
|---|---|---|
| [Slack Engineering, agentic testing in the e2e stack](https://slack.engineering/agentic-testing-where-agents-fit-in-the-e2e-testing-stack/) (2026-06-11) | 200+ runs, 5 configurations, 2 flows of 15 to 30 steps. Failure rate: MCP 0% to about 12%, CLI about 12% to 20%, generated tests about 8% to 48%. Runtime: MCP 5 to 8 min, CLI 9 to 11, generated about 3 (the raw spec 32 to 45 s). Turns: MCP 40 to 60, CLI about 85, generated about 70. Cost $15 to 30 per execution, attributed to resent snapshots and error traces and the number of turns; prompt caching, compaction and fewer snapshots proposed, not tried. Generated tests broke after 70% to 80% of the flow on UI state variability. | confirmed |
| [Anthropic, effective harnesses for long-running agents](https://www.anthropic.com/engineering/effective-harnesses-for-long-running-agents) | An `init.sh` and a basic e2e before new work each session; a feature list whose steps the agent may not edit, only its `passes` flag; a progress file and git history; browser automation found bugs unit tests and curl missed; failure modes: declaring done without testing. | confirmed |
| [Anthropic, effective context engineering](https://www.anthropic.com/engineering/effective-context-engineering-for-ai-agents) | Context rot; just-in-time retrieval; clearing old tool results; notes outside the window; sub-agents returning 1,000 to 2,000 tokens. | confirmed |
| [Claude Code best practices](https://code.claude.com/docs/en/best-practices) and the [Claude blog on verification loops](https://claude.com/blog/building-verification-loops-in-claude-code-with-skills) | Give the agent a pass or fail check and ask for evidence; a Stop hook can block the turn; `model: haiku` for simple subagents; chained skills raise token spend. The docs page was truncated; its last part was a summary. | confirmed, with one truncated page |
| [Playwright MCP snapshots](https://playwright.dev/mcp/snapshots) and [capabilities](https://playwright.dev/mcp/capabilities) | `browser_snapshot` takes `target`, `depth` and `filename`; `browser_find` is cheaper than a full tree; `--snapshot-mode=none`; fewer capabilities, fewer tool tokens; `--isolated` with `--storage-state`. | confirmed |
| [Playwright test agents](https://playwright.dev/docs/test-agents) | Planner writes a plan, Generator writes tests checking selectors live, Healer replays a failure, suggests a patch and reruns until it passes or its guardrails stop it (not specified); `seed.spec.ts` gives a ready page. | confirmed |
| [Playwright CLI](https://playwright.dev/agent-cli/introduction) | Its own table: CLI for coding agents with large codebases, lower token cost; MCP for exploratory loops, higher cost. Token figures elsewhere (4x, 40x) are vendor or single-task. | confirmed (table), probable (figures) |
| [Anthropic, code execution with MCP](https://www.anthropic.com/engineering/code-execution-with-mcp) | Agents write code against tools instead of one call per step; the 98.7% figure is from secondary reports. | confirmed (idea), probable (figure) |
| [Datadog test impact analysis](https://docs.datadoghq.com/tests/test_impact_analysis/how_it_works/), [DZone](https://dzone.com/articles/impact-based-test-selection) | Map each test to the code it covers and skip the rest; weak for e2e; keep the full run as a safety net. | probable |
| [Playwright auth](https://playwright.dev/docs/auth), [Playwright sharding](https://playwright.dev/docs/test-sharding), [Playwright web server](https://playwright.dev/docs/test-webserver) | A setup project saving `storageState`; the cost of repeating it per shard; `reuseExistingServer`. | confirmed (docs), probable (the community's claims on cost) |
| [TestMu, an AI testing agent should think once](https://testmuai.medium.com/your-ai-testing-agent-should-only-think-once-47d99f00e015) and similar | Author once, replay without a model, keep the verdict outside the agent that wrote the test. Vendor marketing. | probable |

## The levers

| ID | Lever | From | Verdict after the repo review |
|---|---|---|---|
| L1 | A flow with a recipe or saved spec runs in one call; step by step only when it fails | code execution with MCP; Slack's turns | already built (recipes, saved specs); the field is S2 |
| L2 | `--snapshot-mode=none`, selector targets, `browser_find` by default | Playwright MCP | little to gain: snapshots go to files, about 1 call per run (baseline.md); S4, conditional |
| L3 | Record the exploration as code (`devtools` capability) | Playwright MCP | dropped: the capability adds `browser_annotate` and `browser_resume`, against R-OPS-03; actions already print their code |
| L4 | One command that proves the environment ready before work | Anthropic harness | already built (`stack`, `session`, `smoke`); the project's kit lacks them: S2 |
| L5 | Criterion status only from evidence; the criteria list not editable | Anthropic harness | already built (`checks.mjs ac`) |
| L6 | A cheaper tier for mechanical reruns | Claude Code docs | dropped: `eos-executor` is Sonnet, plan 065 dropped Haiku, a rerun is one tool call |
| L7 | Specs chosen by diff to area to spec; the full suite only at the gate | Datadog TIA; the kit | already built (`brief --from-diff`, `verify.mjs --only-failed --diff-base`) |
| L8 | Replay of third-party responses (`routeFromHAR`) | Playwright network API (not confirmed by the search) | dropped: a project fact, and a proxy flow in a proof run |
| L9 | `doctor` flags a recipe whose proving spec is red | context rot | one line for the next kit harvest |

## What the research does not settle

- No independent study compares explore-then-write with write-run-fix (plan 071 looked for one too).
- Slack's numbers come from one product, two flows and Claude Sonnet 4.5 and Opus 4.6; they say turns dominate, not how much our runs would gain.
- Vendor claims on self-healing (85% to 95% less maintenance, and similar) cite no study and are not used.
