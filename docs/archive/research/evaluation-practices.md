# Research: evaluating agent components (skills, rules, workflows, agents)

Date: 2026-11-06. Purpose: evidence base for measuring quality in the Engineering OS (single developer).
Tags: [verified-source] = page fetched and read on 2026-11-06; [secondary] = reported by a search result or another article.

## TL;DR

- Anthropic's "Demystifying evals for AI agents" exists (2026-01-09) and is the best single reference: task, trial, grader, transcript, outcome. [verified-source]
- Start with 20-50 tasks drawn from real failures; do not wait for a big suite. [verified-source]
- Prefer deterministic graders (tests, static checks, transcript checks); add an LLM rubric only for what code cannot judge; calibrate against human review. [verified-source]
- Anthropic's own advice for building skills: write evals before docs, measure a no-skill baseline, write minimal instructions, iterate. [verified-source]
- The official skill-creator (anthropics/skills) already implements with-skill vs baseline runs, timing/tokens capture, grader, benchmark, and a trigger eval with a 60/40 train/test split. [verified-source]
- Test selection both ways: should-trigger and should-not-trigger (near-miss) prompts; one-sided sets cause over- or under-triggering. [verified-source]
- pass@k answers "can it ever do it"; pass^k answers "does it do it every time". Rules and workflows need pass^k thinking. [verified-source]
- Environment noise can exceed the effect you measure: Anthropic found infra settings moved agentic coding scores by up to 6 points; treat differences under about 3 points as suspect. [verified-source]
- Replaying a historical task at the pre-fix commit is the SWE-bench method and fits regression-style evals for this OS. [verified-source for method outline; details secondary]
- For one person, a thin eval stack (files + a runner script or promptfoo + transcript metrics) beats a hosted platform. [secondary / judgement]

## Implications for the Engineering OS

| Verdict | Item | Reason |
|---|---|---|
| Adopt | Eval-first: every new skill/rule starts from an observed failure plus a no-component baseline | Anthropic skill authoring guidance; avoids documenting imagined problems |
| Adopt | 20-50 task suite built from real past incidents, split into capability and regression | Anthropic roadmap; cheap and relevant |
| Adopt | Deterministic graders first (tests pass, lint, grep on diff, transcript checks) | Fast, cheap, reproducible, hard to argue with |
| Adopt | Trigger evals with positive and near-miss negative prompts, 3 runs each | skill-creator method; selection is the first failure point |
| Adopt | Token, duration and tool-call counts captured per run from transcripts | Cheap proxy for context discipline; skill-creator records tokens and time |
| Adopt | Human spot-check of transcripts each cycle | Only way to catch grader bugs; Anthropic advice |
| Adapt | Skill-creator's eval loop for non-skill components (rules, playbooks, roles) | Same shape: with vs without, same prompts; replace skill with component dir |
| Adapt | promptfoo as the runner if declarative config pays off; otherwise a small script | Supports Claude Agent SDK and Codex providers; adds a dependency |
| Adapt | pass^k with k=3 only for components that must be reliable (gates, safety rules) | Cost grows with k; reserve for high-stakes |
| Adapt | LLM judge, narrowly: pairwise or rubric on a single dimension, spot-calibrated | Known biases; useful only where code cannot grade |
| Avoid | Hosted platforms (Braintrust, LangSmith) in the MVP | Built for production tracing and teams; overhead for one developer |
| Avoid | Grading exact tool-call sequences | Named pitfall; punishes valid approaches |
| Avoid | Leaderboard-style single scores and sub-3-point comparisons | Noise exceeds signal at small N |
| Avoid | Regenerating expectations to get green | Hides regressions; keep a log of why any assertion changes |

## 1. Anthropic guidance: "Demystifying evals for AI agents"

Verified to exist: https://www.anthropic.com/engineering/demystifying-evals-for-ai-agents (2026-01-09) [verified-source]
- Definitions: task (inputs + success criteria), trial (one attempt), grader (scoring logic, possibly several assertions), transcript (full record: outputs, tool calls, reasoning), outcome (final environment state; grade what is true, not what the agent said).
- Capability evals should start at a low pass rate (a hill to climb); regression evals should sit near 100%; capability evals graduate into regression suites; an eval at 100% only tracks regressions.
- Coding agents: deterministic graders work well (tests pass); add transcript grading (quality heuristics, tool-use rubrics) once outcome tests exist; unit tests for correctness plus an LLM rubric for code quality; other graders only as needed.
- Roadmap: 20-50 tasks from real failures; begin with manual checks and bug reports; unambiguous tasks with reference solutions (two experts should agree; a 0% pass rate across many trials usually means a broken task); balance positive and negative cases; isolated clean environment per trial; grade outcomes not step sequences, with partial credit; read transcripts regularly; watch saturation; maintain the suite as a living artifact.
- Pitfalls: grading exact tool sequences; ambiguous specs; grading bugs (Opus 4.5 scored 42% on CORE-Bench until rigid grading was fixed); tasks that penalise following instructions; shared state between trials (e.g. git history leaking); gradable-by-hacking graders; one-sided sets causing over- or under-triggering.

Related Anthropic posts:
- "Writing effective tools for agents" (2025-09-11): build a prototype, make realistic tasks with verifiable outcomes, run in a simple loop, analyse transcripts, use held-out tasks to avoid overfitting. Metrics: accuracy, per-call and total runtime, number of tool calls, token consumption, tool errors. https://www.anthropic.com/engineering/writing-tools-for-agents [verified-source]
- "How we built our multi-agent research system" (2025-06-13): start with about 20 queries from real usage since effects are large; single LLM-judge call scoring 0.0-1.0 with a rubric (factual accuracy, citation accuracy, completeness, source quality, tool efficiency); human testing still catches what automation misses. https://www.anthropic.com/engineering/multi-agent-research-system [verified-source]
- "Quantifying infrastructure noise in agentic coding evals" (2026-02-05): on Terminal-Bench 2.0 the most- vs least-resourced setups differed by 6 points (p<0.01); infra error rate 5.8% (strict) vs 2.1% (3x headroom) vs 0.5% (uncapped); on SWE-bench (227 problems, 10 samples each) 5x RAM gave +1.54 points; leaderboard gaps below 3 points deserve scepticism unless configuration is documented. https://www.anthropic.com/engineering/infrastructure-noise [verified-source]

## 2. Skill evaluation: Anthropic's authoring guide and skill-creator

- Evaluation-driven development: (1) run Claude on representative tasks without the skill and note failures; (2) create three scenarios for those gaps; (3) measure the baseline; (4) write minimal instructions; (5) iterate against the baseline. Checklist: at least three evaluations; test with Haiku, Sonnet and Opus; real usage scenarios. Eval record shape: skills, query, files, expected_behavior list. The page states there is no built-in way to run these evals. https://platform.claude.com/docs/en/agents-and-tools/agent-skills/best-practices [verified-source]
- Observation checklist: unexpected file-read order, missed references, over-read sections (promote into SKILL.md), never-read files (delete). Same page [verified-source]
- Skill-creator in anthropics/skills (SKILL.md read from raw GitHub, 2026-11-06): https://raw.githubusercontent.com/anthropics/skills/main/skills/skill-creator/SKILL.md [verified-source]
  - Prompts first: 2-3 realistic prompts in `evals/evals.json`, assertions added later.
  - With-skill and baseline runs started in the same turn; baseline = no skill (new skill) or a snapshot of the old version (improvement). Layout `<skill>-workspace/iteration-N/eval-<ID>/`.
  - `total_tokens` and `duration_ms` saved per run to `timing.json`; described as the only chance to capture them (they arrive in the run notification).
  - Grader subagent checks each assertion and writes `grading.json` with text, passed, evidence; programmatic checks should be scripts.
  - `aggregate_benchmark` produces benchmark.json/md: pass rate, time, tokens per configuration as mean +/- stddev with delta; an analyzer pass flags non-discriminating assertions, high-variance (flaky) evals, and time/token trade-offs.
  - Optional blind A/B comparison agent and a review viewer for human feedback.
  - Description (trigger) optimisation: 20 queries, 8-10 should-trigger and 8-10 should-not-trigger, realistic and detailed, with near-miss negatives; 60/40 train/held-out split; each query run 3 times; up to 5 iterations; best description chosen by held-out score.
- Skill-selection checks in promptfoo: `skill-used` and `not-skill-used` assertions (routing boundaries between sibling skills), JavaScript scoring (e.g. recall >= 0.7), `cost` and `latency` thresholds, `--repeat 3`; two skill versions compared by changing only the working directory. https://www.promptfoo.dev/docs/guides/test-agent-skills/ [verified-source]
- Original skills post: start by running agents on representative tasks to find gaps; watch real use; the name and description decide triggering. https://www.anthropic.com/engineering/equipping-agents-for-the-real-world-with-agent-skills (2025-10-16) [verified-source]

## 3. Grader types and their use

| Type | Examples | Strength | Weakness |
|---|---|---|---|
| Code/deterministic | tests, static analysis, grep on diff, tool-call or transcript checks, file-exists | fast, cheap, reproducible | brittle to valid variation; no nuance |
| Model-graded | rubric, natural-language assertions, pairwise, reference-based, multi-judge | flexible, scales, handles open output | non-deterministic, costs, needs calibration |
| Human | expert review, spot checks, A/B | gold standard, calibrates judges | slow, expensive |

Source: https://www.anthropic.com/engineering/demystifying-evals-for-ai-agents [verified-source]. LangSmith lists the same plus decision-model and pairwise evaluators: https://docs.langchain.com/langsmith/evaluation-concepts [verified-source].

LLM-as-judge pitfalls:
- Known biases: position, verbosity, self-enhancement, limited reasoning; strong judges reached over 80% agreement with human preferences on the benchmarks used (MT-Bench/Chatbot Arena paper, abstract only read; mitigations not read). https://arxiv.org/abs/2306.05685 [verified-source, abstract]
- Anthropic: model graders must be calibrated against humans; keep rubrics narrow; grade outcomes. [verified-source]
- Practical rules (derived): use a different model from the one under test where possible; one dimension per rubric; require evidence quotes in the verdict (skill-creator's grader records evidence); sample judge outputs by hand each cycle. These are design recommendations, not claims from a single source.

## 4. Reliability: pass@k vs pass^k

- pass@k = at least one success in k trials (rises with k); pass^k = all k succeed (falls with k); example 75% per trial over 3 trials gives about 42%. https://www.anthropic.com/engineering/demystifying-evals-for-ai-agents [verified-source]
- tau-bench introduced pass^k; reported that function-calling agents (gpt-4o at the time) succeeded on under 50% of tasks and pass^8 was under 25% in retail. https://arxiv.org/abs/2406.12045 (2024-06-17) [verified-source, abstract]
- Use: pass@k for exploratory capability ("can the agent root-cause this bug at all"); pass^k (k=3) for components that must hold every time (gates, safety rules, "never touch X" rules).
- Small samples: Anthropic notes effects can be large enough to see with about 20 queries; still run each trial multiple times (skill-creator: 3 runs per trigger query; promptfoo `--repeat 3`). [verified-source]

## 5. Regression suites and replay of historical tasks

- Regression suite = tasks that used to pass, near 100%, run on every change to a component; promote capability evals when they saturate. [verified-source, Anthropic]
- SWE-bench method: tasks built from real GitHub issues and the corresponding pull requests (2,294 tasks, 12 Python repos); the model gets the codebase and issue and must produce a patch; Docker-based harness for reproducibility; Verified subset of 500 engineer-confirmed solvable problems (2024-08-13). https://arxiv.org/abs/2310.06770 and https://www.swebench.com/SWE-bench/ [verified-source]
- Details not read from a primary page: the use of the pre-fix base commit and fail-to-pass/pass-to-pass tests (the SWE-bench overview pages fetched did not state them; the OpenAI Verified post returned 403). Commonly described, but mark as [secondary] until read in the SWE-bench docs.
- Replay protocol for the OS (derived, applies the method to personal history):
  1. Pick a past bug whose fix commit and root cause are known and whose reproduction is cheap.
  2. Create a clean worktree at the commit before the fix; strip hints (no ticket text beyond the original report).
  3. Run the agent with and without the component under test (same model, same prompt).
  4. Grade by outcome: does the proposed root cause match the known one; do the fix-commit tests fail before and pass after the agent's patch; optional rubric for diagnosis quality.
  5. Record tokens, duration, tool calls; repeat 3 trials; read transcripts.
- Guard against leakage: Anthropic lists shared state (e.g. git history) as a pitfall; the pre-fix worktree must not contain the fix in reachable history the agent can read (use a detached checkout of a copied tree without later refs, or squash history). [verified-source for the pitfall; protocol is a derived recommendation]
- Infra noise: pin container/resources, document them, and compare within the same environment only. [verified-source]

## 6. A/B with and without a component

- Baseline first: no component, or the previous version snapshot (skill-creator). Run both in the same turn/session window to reduce drift. [verified-source]
- Change one thing: promptfoo compares two skill versions by changing only the working directory. [verified-source]
- Report mean +/- stddev and delta of pass rate, time, tokens (skill-creator); flag assertions that do not discriminate and flaky evals. [verified-source]
- Quality must outweigh cost: promptfoo's `max-score` weighting lets correctness dominate while cost/latency still count. [verified-source]
- Be cautious about conclusions under about 3 points of difference at small N (infrastructure-noise post; threshold is Anthropic's, applied to benchmark scale, so treat as a rough guide only). [verified-source]
- A component that leaves quality unchanged but cuts tokens is a win; one that raises tokens without raising pass rate is a candidate for deletion.

## 7. Measuring from transcripts

- Metrics named by Anthropic: accuracy, runtime per call and per task, number of tool calls, total tokens, tool errors. https://www.anthropic.com/engineering/writing-tools-for-agents [verified-source]
- Skill-creator captures `total_tokens` and `duration_ms` per run. [verified-source]
- Claude Code `/usage` breaks usage down by skill, subagent, plugin and MCP server and flags long context and cache misses past 10% of usage. https://code.claude.com/docs/en/best-practices [verified-source]
- Transcript checks that are deterministic: skill invoked or not (`skill-used`), file read (e.g. SKILL.md read), step count, forbidden tool or path touched, number of re-reads. promptfoo exposes tool calls in metadata and trajectory step counts. https://www.promptfoo.dev/docs/guides/test-agent-skills/ [verified-source]
- Read transcripts regularly to confirm failures are the agent's and not the grader's. [verified-source]
- Skill-use telemetry from real work (which skills trigger, which files get read) complements evals; Anthropic's guide asks to watch navigation paths. [verified-source]

## 8. Tools and fit for a single developer

| Tool | What it is | Fit | Source |
|---|---|---|---|
| Hand-rolled (JSON tasks + shell/Node/Python runner + git worktrees) | Smallest possible | High; total control, no deps; you maintain it | derived |
| anthropics/skills skill-creator | Eval loop for skills (prompts, baseline, grader, benchmark, trigger loop) | High for skills; reuse its scripts/layout for other components | https://raw.githubusercontent.com/anthropics/skills/main/skills/skill-creator/SKILL.md [verified-source] |
| promptfoo | Open-source CLI, local, declarative tests, caching, CI action; providers include Claude Agent SDK, Codex SDK/app-server, OpenCode, plain LLM baseline | High if tests stay declarative; supports `skill-used`, cost, latency, `--repeat` | https://www.promptfoo.dev/docs/intro/ , https://www.promptfoo.dev/docs/guides/test-agent-skills/ , https://promptfoo.dev/docs/guides/evaluate-coding-agents/ (search result only) [verified-source / secondary] |
| Inspect AI | UK AISI + Meridian Labs framework; Task = dataset + solver + scorer; sandboxes (Docker etc.); log viewer; can run external agents such as Claude Code or Codex CLI | Medium; strongest for sandboxed, repeatable runs; Python, heavier setup | https://inspect.aisi.org.uk/ [verified-source] |
| Braintrust | Hosted observability + evals + datasets; MCP and `bt` CLI | Low for MVP; pricing and self-host not verified | https://docs.braintrust.dev/ [verified-source] |
| LangSmith | Datasets, experiments, human/code/LLM/pairwise evaluators, offline and online | Low for MVP; tied to the LangChain ecosystem; hosting not verified | https://docs.langchain.com/langsmith/evaluation-concepts [verified-source] |
| OpenAI evals | Framework and registry; dashboard evals now preferred; does not accept custom-code evals | Low; OpenAI-model oriented; status not stated as deprecated | https://github.com/openai/evals [verified-source] |

Note: the promptfoo Claude provider has had SDK-version dependencies (skills filter from agent-sdk 0.2.120 per search summary); pin versions. [secondary]

## 9. Quality gates and promotion maturity model

No authoritative public "maturity model for agent components" was found. The model below is derived from Anthropic's capability-to-regression graduation and skill checklist; label it a proposal.

| Level | Name | Entry criteria |
|---|---|---|
| L0 | Draft | Written; origin failure recorded; no eval |
| L1 | Evaluated | Baseline measured; at least 3 tasks (Anthropic minimum); trigger set of about 20 queries for skills; beats or matches baseline |
| L2 | Trusted | 20+ tasks incl. negatives; pass rate stable over 3 trials; tokens/time no worse than baseline; transcript spot-check done; tested on the models you use |
| L3 | Gate | Promoted to regression suite (near 100%); runs on every change to the component; pass^3 for safety-relevant ones |
| L4 | Retired | Saturated and unchanged for N cycles, or no longer beats a no-component baseline; removed |

Gate checks per promotion (deterministic where possible): frontmatter limits (name <= 64, description <= 1,024), SKILL.md < 500 lines, references one level deep, trigger precision/recall on the held-out set, no regression on the suite, token delta recorded. Limits from https://platform.claude.com/docs/en/agents-and-tools/agent-skills/best-practices [verified-source].

## 10. Recommended minimal eval stack for one person

1. Repository layout: `evals/tasks/<id>/{task.md,setup.sh,check.sh,meta.json}`, `evals/triggers/<skill>.json` (positive and near-miss negatives), `evals/results/<date>/` (gitignored but summaries committed).
2. Runner: start with skill-creator's scripts for skills; for other components a ~100-line script that creates a worktree, runs the agent headless with the component on/off, saves the transcript, tokens and duration. Adopt promptfoo only when config grows beyond a handful of tests.
3. Graders in priority order: `check.sh` (tests/lint/grep, exit code) > transcript assertions (skill used, files read, forbidden paths) > one LLM rubric per dimension, spot-checked > human review of 3-5 transcripts per cycle.
4. Suites: capability (low pass, hill to climb), regression (near 100%), trigger (20 queries per skill, 60/40 split, 3 runs each).
5. Cadence: run affected evals on component change; full regression weekly or before promoting; replay one historical bug per month.
6. Environment hygiene: fixed model and settings per run, clean worktree per trial, no leaked history, record environment in results.
7. Reuse real work as the source: every defect the agent causes or misses becomes a task within a day (Anthropic roadmap).

## 11. Metrics worth tracking vs avoiding

Track:
- Pass rate on the regression suite and on capability tasks (with trial counts).
- pass^3 for gate components.
- Trigger precision and recall per skill on the held-out set.
- Tokens, duration, tool calls per task, and delta versus baseline (mean +/- stddev).
- Tool errors and re-read counts (context-waste signals).
- Context size at task end as a share of window (ties to the 40-60% heuristic from the context research).
- Human override rate (how often you had to correct twice; Claude Code docs use "corrected twice" as the rule-worthiness test).

Avoid or demote:
- Single aggregate "quality score" from an LLM judge without calibration.
- Exact tool-call sequence matching (Anthropic pitfall).
- Lines of code, number of skills, number of rules (activity, not quality).
- Comparisons below the noise floor (about 3 points; small N).
- Self-reported success by the agent (grade outcome, not claim).
- Leaderboard-style comparisons across different environments.

## Unavailable sources and gaps

- OpenAI "Introducing SWE-bench Verified" returned HTTP 403; its human-annotation numbers are not cited.
- SWE-bench base-commit and FAIL_TO_PASS/PASS_TO_PASS mechanics were not stated on the overview pages read; only the high-level method is cited. Read the SWE-bench docs before relying on details.
- MT-Bench judge-bias mitigations: only the abstract was read.
- Braintrust, LangSmith: pricing, free tiers and self-hosting were not shown on the pages fetched.
- promptfoo "evaluate coding agents" guide and Codex vs Claude comparison appeared in search only; the skills guide was read in full.
- No public maturity model for promoting agent components was found; section 9 is a proposal.
- Other 2026 evals sources (e.g. "Designing AI-resistant technical evaluations", 2026-01-21) were listed on the Anthropic engineering index per a search result but not read. [secondary]
