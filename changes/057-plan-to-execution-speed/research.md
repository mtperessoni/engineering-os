# Faster and cheaper ticket-to-merged-PR with coding agents: research report

Date: 2026-11-18. Scope: the planning-to-execution handoff for three playbooks (PO ticket writing, bug resolution, feature development).
Baseline given: bug run median ~54 active min / ~31M tokens; feature run ~135 min / ~74M tokens; tests/e2e/servers 36–78% of wall clock; an editing subagent reads a median 57k tokens over 11 calls before its first edit.

Labels: **[measured]** = a number from an experiment, benchmark or production telemetry (with who measured it); **[vendor-measured]** = measured by the vendor of the tool, not independently checked; **[opinion]** = guidance or practice without a reported measurement. Sources I could only read as secondary summaries are marked "(secondary)".

---

## 1. Plan granularity and handoff format

### What the tools do

| Tool | Handoff shape | Source |
|---|---|---|
| Aider architect/editor | Architect model writes a prose solution description; editor model turns it into file edits. No line numbers required. | https://aider.chat/2024/09/26/architect.html |
| Claude Code | Explore → plan (plan mode) → implement → commit; plan mode "prevents expensive re-work when the initial direction is wrong"; `opusplan` = Opus in plan mode, Sonnet for execution. | https://code.claude.com/docs/en/best-practices , https://code.claude.com/docs/en/costs |
| Cursor | Plan Mode: agent researches, asks clarifying questions, writes an editable Markdown plan; "Build" executes it. Cursor calls planning "the highest-impact habit". | https://cursor.com/docs/agent/plan-mode , https://cursor.com/blog/agent-best-practices |
| Cline | Plan/Act modes with a setting for different models per mode (e.g. Opus plan / Sonnet act). | https://docs.cline.bot/core-workflows/plan-and-act |
| OpenAI Codex | Short AGENTS.md (~100 lines) as a map; small changes get ephemeral plans, complex work gets checked-in execution plans with progress and decision logs (PLANS.md template). | https://developers.openai.com/codex/learn/best-practices , https://openai.com/index/harness-engineering/ (403 to fetch; read via summary https://ai-playbooks.pages.dev/reviews/harness-engineering-leveraging-codex-in-an-agent-first-world) |
| Devin | Large/vague work: Ask Devin maps dependencies → architecture proposal → one session per verifiable sub-task. Good prompts name files/examples to follow, exact test commands, and what must not change. Rule of thumb: tasks ≤ ~3 h. | https://docs.devin.ai/essential-guidelines/good-vs-bad-instructions.md , https://docs.devin.ai/essential-guidelines/when-to-use-devin |
| Factory | Spec Mode: plan before tokens are spent; spec planning can run on a different model than execution. | https://docs.factory.ai/cli/user-guides/become-a-power-user (secondary) |
| Kiro | requirements.md (EARS "WHEN … THE SYSTEM SHALL"), design.md, tasks.md; bugs get bugfix.md instead of requirements. | https://kiro.dev/docs/specs/concepts |
| GitHub Spec Kit | spec → plan → tasks → implement, many Markdown artifacts; GitHub calls it an experiment. | https://github.github.com/spec-kit/ |
| Agentless | Fixed pipeline, no agent loop: localization (hierarchical) → repair → patch validation with reproduction/regression tests. | https://arxiv.org/abs/2407.01489 |
| SWE-agent | Agent-computer interface: windowed file viewer, search, lint-on-edit. | https://arxiv.org/abs/2405.15793 |
| OpenHands | Agent loop with a context condenser. | https://openhands.dev/blog/openhands-context-condensensation-for-more-efficient-ai-agents |

### Evidence on what a plan should contain

- **Exact file localization raises resolve rate and cuts time.** [measured, preprint] Loc2Repair (SWE-bench Verified, 3 repair backbones): no localization 44.7% → predicted file localization 48.9–49.1% → gold file set 52.4%; mean elapsed time −52 s to −101 s (predicted) and −154 s (gold). Token effect inconsistent across models. https://arxiv.org/abs/2606.30963
- **Original SWE-bench**: giving the model only the files edited by the reference PR ("oracle") beat BM25 retrieval. [measured] https://arxiv.org/abs/2310.06770
- **Localization eats the run.** [measured, secondary] SHERLOC reports agents spending up to 48% of interaction turns on localization; instance-specific diagnostic context helped, shuffled context hurt. https://arxiv.org/pdf/2606.24820
- **The signal is the code being edited, not summaries of it.** [measured, preprint, N=70] With localization fixed at the oracle: NL summaries answered 4/45 behavioral questions vs 27/45 for source; UML skeletons/signatures for surrounding files resolved no more than deleting them (McNemar p=0.75); compressed context matched whole files at ~1/3 the tokens (~19k vs ~94k context tokens per resolved issue). https://arxiv.org/abs/2607.09691
  - Implication for a plan: give file paths + symbol anchors + the relevant code region (or let the executor read exactly those), not prose architecture summaries and not whole files.
- **Agentless shows a fixed localize→repair→validate pipeline is cheap.** [measured] 32.0% on SWE-bench Lite at $0.70/issue (v2; v1: 27.3% at $0.34); a 2026 comparison lists OpenHands $1.14 and SWE-agent $1.62 per issue on the same setup. https://arxiv.org/abs/2407.01489 , https://arxiv.org/pdf/2607.17286
- **Plan as prose is enough for a strong editor.** [measured] Aider: architect writes a description, editor edits; R1 architect + Sonnet editor 64.0% polyglot at $13.29 vs o1 alone 61.7% at $186.50, Sonnet alone 51.6% at $14.41. o1+Sonnet did not beat o1 alone; QwQ+Qwen gave only a modest gain at high latency. https://aider.chat/2025/01/24/r1-sonnet.html , https://aider.chat/2024/12/03/qwq.html
- **Full diffs in a plan**: no source found that measures plans containing full diffs vs pointers. Aider's data says the editor needs the intent, and a second model rewriting a full diff adds cost/latency. Marked: no good source found for "full diffs" specifically.
- **Spec weight must scale with change size.** [vendor-measured, single team, Python, one model, ±10 pp noise] Uvik SDD benchmark, 50 brownfield tickets × 5 arms: no-spec control 72% merged, spec arms 80–84%. Small (1–2 files): 85% vs 85%, control slightly cheaper ($1.59 vs $1.64 per merged). Large (6+ files): 80% vs 50%. Bug fixes: control 90% = best spec arm. Spec overhead 12–28 min median; spec-phase tokens 105k–227k; build-phase tokens fell from 332k (control) to 266–290k with a spec. Specs covering ≥6/8 checklist items merged 89.3% vs 60.0%. https://uvik.net/blog/spec-driven-development-benchmark/
- [opinion, practitioner trial] Böckeler (martinfowler.com): Kiro turned a small bug into 4 user stories and 16 acceptance criteria ("sledgehammer to crack a nut"); Spec Kit's many Markdown files were tedious to review ("I'd rather review code"); agents often did not follow all spec instructions or over-applied them. https://www.martinfowler.com/articles/exploring-gen-ai/sdd-3-tools.html
- [measured, peer-reviewed, null result] ESEM 2026: specification artifacts in open-source PR workflows did not reduce defects; no vendor has published evidence for SDD claims. https://drops.dagstuhl.de/storage/00lipics/lipics-vol394-esem2026/LIPIcs.ESEM.2026.84/LIPIcs.ESEM.2026.84.pdf (secondary: read via search summary)
- **Repo context files are not free.** [measured] ETH Zurich: AGENTS.md-style context files did not generally improve success and raised inference cost by >20%; repository overviews were not helpful; specific instructions were followed. https://arxiv.org/abs/2602.11988
- **Tool design beats prompt tuning.** [opinion with anecdote] Anthropic spent more time on tools than prompts for SWE-bench; requiring absolute file paths removed a class of errors. https://www.anthropic.com/engineering/building-effective-agents . SWE-agent: removing the edit action dropped 18.0% → 10.3% on Lite; ~100-line viewer window best (secondary for the window figures). https://arxiv.org/abs/2405.15793

**Practice:** the plan handed to the executor = goal, acceptance checks with exact commands, a file list with symbol/anchor pointers (no line numbers in anything that waits), the specific code regions or "read only these", constraints/not-to-touch, and the test(s) that must go from red to green. Keep it short; scale up only for multi-file features.

---

## 2. Model tiering, parallelism, subagent isolation, compaction, caching

### Tiering (strong planner, cheaper executor)
- [measured] Aider R1 planner + Sonnet editor: higher score than o1 at ~14x less cost (above).
- [vendor-measured, single task, secondary] Cursor planner/worker swarm (SQLite rebuild): workers used ≥69% (usually >90%) of tokens; Opus planner + cheap Composer workers cost ~$1.3k vs ~$5k–$20k for frontier-solo runs; GPT-5.5 workers $9,373 vs Composer workers $411. Caveat: a weaker planner made workers spend far more, so planner quality drives total cost. https://the-decoder.com/cursors-agent-swarm-suggests-cheaper-models-can-handle-most-coding-when-frontier-models-plan-the-work/
- [measured] COPE (planner/executor across cheap and costly models): MBPP 66.4% vs GPT-4o 64.0% at ~75% lower cost; plan is 1–2 sentences. https://arxiv.org/abs/2506.11578
- [measured] Anthropic research system: Opus lead + Sonnet subagents beat single Opus by 90.2% on internal research evals. https://www.anthropic.com/engineering/multi-agent-research-system
- [opinion, official] Claude Code: Sonnet for most coding, Opus for architecture/multi-step reasoning, `model: haiku` for simple subagents; lower `/effort` for simple tasks. https://code.claude.com/docs/en/costs ; Cline documents plan/act model pairs. https://docs.cline.bot/core-workflows/plan-and-act
- [measured, tiny sample: 1 bug, 2 runs/setting] Medium effort cost 0.70x of high with all hidden tests passing. https://devtoolpicks.com/blog/what-burns-your-claude-code-limit
- Caveat [opinion]: cheaper per token ≠ cheaper per resolved task; measure cost per success. https://arxiv.org/abs/2407.01502

### Parallel execution of independent tasks
- [measured] Anthropic research system: 3–5 parallel subagents + parallel tool calls cut research time by up to 90%; but "most coding tasks involve fewer truly parallelizable tasks than research". https://www.anthropic.com/engineering/multi-agent-research-system
- [measured, one project] Carlini, 16 parallel agents, ~2,000 sessions, ~2B input / 140M output tokens, <$20k: parallelism worked when there were many independent failing tests (lock file per task, git resolves claims); it stopped helping when all agents hit the same single task (Linux kernel) until an oracle (GCC) split the work. https://www.anthropic.com/engineering/building-c-compiler
- [vendor-measured] Cursor: an uncoordinated swarm produced >70,000 merge conflicts vs <1,000 with planner-split tasks (link above).
- [opinion] Devin: split into verifiable sub-tasks, one session each, optionally parallel. https://docs.devin.ai/essential-guidelines/good-vs-bad-instructions.md

### Subagent context isolation
- [opinion, official] Subagents explore with tens of thousands of tokens and return a 1–2k-token summary. https://www.anthropic.com/engineering/effective-context-engineering-for-ai-agents
- [measured] Multi-agent systems use ~15x the tokens of chat (agents ~4x); token usage explains 80% of performance variance on BrowseComp. https://www.anthropic.com/engineering/multi-agent-research-system
- [official] Agent teams use ~7x the tokens of a standard session when teammates run in plan mode. https://code.claude.com/docs/en/costs
- [measured, tiny sample] On a small bug, three subagents cost 2.55x the single-agent baseline; Haiku subagents still 1.86x; the main session's cost alone exceeded the no-subagent fix. https://devtoolpicks.com/blog/what-burns-your-claude-code-limit
- Practice: subagents for noisy work whose output can be summarized (test runs, log digging, broad search) or truly independent slices; not for small sequential fixes.

### Compaction and handoff notes
- [measured] Observation masking (hide old tool outputs) halved cost vs raw agent with equal or slightly better solve rate than LLM summarization on SWE-bench Verified (SWE-agent, 5 model configs); a hybrid saved a further 7–11%. https://arxiv.org/abs/2508.21433
- [measured] OpenHands condenser: up to 2x lower per-turn cost, per-turn cost bounded instead of growing; 54% vs 53% solved (noise). https://openhands.dev/blog/openhands-context-condensensation-for-more-efficient-ai-agents
- [opinion, official] Compaction keeps decisions, unresolved bugs, implementation details + 5 most recent files; tool-result clearing is the lightest form; structured notes (NOTES.md, to-do lists). https://www.anthropic.com/engineering/effective-context-engineering-for-ai-agents
- [opinion, official] Long-running harness: progress file + git log + JSON feature list (model less likely to overwrite JSON than Markdown), `init.sh` that starts the dev server, one feature per session. https://www.anthropic.com/engineering/effective-harnesses-for-long-running-agents
- [opinion, official] Hooks that filter test output to the failing lines reduce context "from tens of thousands of tokens to hundreds". https://code.claude.com/docs/en/costs

### Prompt caching
- [official pricing] Cache reads 0.1x base input (0.05x on Opus 5.5 / Sonnet 5.5); 5-min writes 1.25x, 1-h writes 2x; breaks even at the 2nd (5 min) or 3rd (1 h) reuse. Any tool-definition change invalidates everything; thinking/effort changes invalidate messages. https://platform.claude.com/docs/en/build-with-claude/prompt-caching
- [measured, third-party dataset] Claude Code cache hit rate ~91.9% vs 45.5% for the weakest agent measured; moving a per-user ID out of the system prompt raised one team's hit rate 23% → 71%. https://www.requesty.ai/data/coding-agent-cache-hit-rate-apr-2026 , https://thenuancedperspective.substack.com/p/prefix-caching-for-builders
- [official] First message after a pause longer than the TTL misses the cache and reprocesses the whole context; `/compact` itself is a large request; `/clear` is free. https://code.claude.com/docs/en/costs
- Implication: a human approval gate that idles the main session past 5 min forces a full re-cache; either use the 1-h TTL around gates or hand the approved plan to a fresh, small-context executor.

---

## 3. Ticket authoring for agents

- [official] GitHub Copilot coding agent: clear problem statement, complete acceptance criteria (say whether tests are required), direction on which files to change (helpful, not required), treat the issue as a prompt; keep tasks narrow; avoid ambiguous, cross-repo, deep-domain or security tasks; preinstall dependencies with `copilot-setup-steps.yml` to avoid slow trial-and-error installs. https://docs.github.com/en/copilot/tutorials/cloud-agent/get-the-best-results
- [official] Devin: name files/components/examples to follow, measurable success criteria, exact verification commands, what must stay the same, one focused task with a finish line; bad = subjective goals, no references, no validation, open scope. https://docs.devin.ai/essential-guidelines/good-vs-bad-instructions.md
- [measured, production] Atlassian Rovo Dev: a classifier on ticket-quality features (97% precision for out-of-scope items) drives suggestions; attaching diffs+descriptions of semantically similar work items with merged PRs activated on ~33% of items and gave ~22.5% quality gain there. Guidance: summary alone gives little context; bare links to Slack/Confluence hurt; name file paths, functions, libraries; include relevant snippets. https://www.atlassian.com/blog/atlassian-engineering/improving-coding-agent-experience
- [official] Linear: workspace/team "agent guidance" applied to every delegated issue; human assignee stays accountable; coding sessions use the issue + repo + guidance. https://linear.app/docs/agents-in-linear
- [measured, vendor] Specs covering ≥6 of 8 checklist items merged 89.3% vs 60.0% (Uvik, above).
- **Staleness of implementation detail** — thin evidence, [opinion] only: templates that push line numbers and pasted code drift from main before execution and the reviewer spends effort fixing them (https://forgejo.tail5b443a.ts.net/ldraney/claude-custom/issues/242, a personal project); anchor-based references replaced line numbers to avoid drift (https://little-loops-docs.pages.dev/reference/ISSUE_TEMPLATE/). Kiro/Böckeler note specs that describe existing classes were still ignored. No measured study found on ticket staleness.
- Practice for the PO playbook: problem + observable acceptance criteria (EARS-style or Given/When/Then) + verification commands + out of scope + likely modules/files by path or symbol (no line numbers, no pasted code) + links to similar merged PRs; leave the design to the impact map/plan step, which re-reads the code at run time.

---

## 4. Test and verification speed in agent loops

- [measured] Meta predictive test selection: catches >99.9% of faulty changes and >95% of individual failures while running about a third of tests; halved test infrastructure cost. https://arxiv.org/abs/1810.05286 , https://code.fb.com/?p=11039
- [measured, production, no skip-rate figures] Anthropic: CI jobs up 25x in 6 months from agentic coding; a deterministic test-impact service (listener + selector over per-test history) chooses tests per change; agents iterate better with "a specific set of valid tests". https://claude.com/resources/articles/agentic-coding-is-straining-ci-heres-how-we-scaled-test-impact-analysis-at-anthropic
- [measured, preprint, authors' benchmark] TDAD: a code→test dependency graph telling the agent which tests are at risk cut regressions 6.08% → 1.82% (aimed at correctness, not speed). https://arxiv.org/abs/2603.17973
- [practice, measured project] Carlini: "Claude can't tell time … will happily spend hours running tests"; default `--fast` runs a deterministic 1%/10% sample per agent; print little, log to files, put `ERROR` + reason on one line. https://www.anthropic.com/engineering/building-c-compiler
- **Warm environments** [opinion, official/practice, no numbers]: `copilot-setup-steps.yml` preinstalls deps (GitHub, link above); `init.sh` starts the dev server at every session start (Anthropic harness, above); OpenAI's app is bootable per worktree with its own observability stack so the agent reproduces and validates itself (harness engineering, above); Playwright `reuseExistingServer` and testing against a prebuilt prod server instead of a dev server (https://understandingdata.com/posts/fast-playwright-e2e-without-bloat/). No measured agent-loop study of warm vs cold servers found.
- **E2E**: [opinion, official] browser automation "dramatically improved" feature verification vs unit tests + curl (Anthropic harness). No good source found that measures e2e cost control inside agent loops.
- **Reproduction-first for bugs** [measured]:
  - Google BRT agent: plausible reproduction tests for 28% of 80 production bugs (vs 10% LIBRO); feeding them to repair gave ~30% more bugs with plausible fixes; Ensemble Pass Rate picked a plausible fix from 20 candidates 70% of the time. https://arxiv.org/abs/2502.01821
  - TestPrune: choosing a small relevant regression-test subset raised Agentless resolve rate 9.4–12.9% (relative) and Otter reproduction rate 6.2–9.0%; large test sets diluted repair. https://arxiv.org/html/2510.18270v1
  - SWT-bench: agent-generated tests filter proposed fixes and raise repair precision. https://arxiv.org/abs/2406.12952
- Practice: reproduce with the smallest failing test (not e2e) first; inner loop runs only the affected tests; e2e only for the touched flow, against a server started once and reused; full suite once, in the background or in CI, against a baseline.

---

## 5. Human gates

- No controlled study found that compares plan-approval vs PR-approval counts and speed. Evidence is observational or opinion.
- [measured, production telemetry] Anthropic: interventions per session fell 5.4 → 3.3 while success on the hardest internal tasks doubled; experienced users auto-approve more (20% → >40% of sessions) yet interrupt more (5% → 9% of turns); Claude stops for clarification more often than humans interrupt it on complex tasks; top human interrupt reasons: missing context/corrections (32%), slow/hanging (17%). https://www.anthropic.com/research/measuring-agent-autonomy
- [measured, observational] AIDev: agent PR merge rates vary by tool (e.g. Codex ~64%, Devin ~49%, Copilot ~35% vs 79% human in one subset); median time to merge accepted PRs Codex 0.3 h, Devin 2.2 h, Copilot 17.2 h, humans 3.9 h (secondary summaries; subsets differ). https://www.alphaxiv.org/abs/2602.09185.md
- [measured, preprint] Review habituation: agent PRs approved less than human PRs in Jan 2025 (30.7% vs 37.8%), then approval rose while scrutiny fell. https://arxiv.org/pdf/2606.22721
- [opinion] Common practitioner model: two fixed gates, plan approval before code and PR review before merge (https://www.coderabbit.ai/guides/coding-agent-workflow); Copilot docs suggest letting the agent research and propose a plan, then review the diff before the PR (GitHub link above).
- [opinion, practice at scale] OpenAI harness team: minimal blocking merge gates, flakes retried, "corrections are cheap, waiting is expensive" — at ~1,500 PRs in 5 months; reviewers warn this does not transfer to low-volume teams. (harness-engineering links above)
- Cost side [official]: an idle gate longer than the cache TTL re-caches the full context (section 2).
- Practice: one design gate where the decision is real (plan/fix approach), one at PR; everything in between (tests, review rounds, e2e) runs without stopping; batch questions into the plan instead of mid-run stops.

---

## 6. Evaluating agent workflow changes

- [opinion, official] Anthropic: tasks × multiple trials, code-based graders first (fail-to-pass, pass-to-pass, lint/types), model graders calibrated to humans; pass@k vs pass^k; 0% pass usually means a broken task. https://www.anthropic.com/engineering/demystifying-evals-for-ai-agents
- [measured/practice] Anthropic research system began with ~20 real queries because early effects are large; end-state grading for state-changing agents. https://www.anthropic.com/engineering/multi-agent-research-system
- [measured] Cost-controlled evaluation: report accuracy vs cost Pareto; simple retry/escalation baselines often beat complex agents at equal cost. https://arxiv.org/abs/2407.01502
- [measured, preprint] DeltaSelect: only 19.5% of tasks track full-benchmark results on a single run; a budget-bounded task set chosen for correlation let one team adopt a skill/instruction revision costing 58.1% less per evaluation ($1.75 vs $4.18, p=0.008), total eval spend $27.86 across 13 evaluations. https://arxiv.org/abs/2609.19607
- [measured] Noise floor: temperature-0 API runs flipped ~9% of per-instance SWE-bench outcomes between byte-identical runs (https://arxiv.org/abs/2607.09691); three-run majority verdicts were stable on re-execution (0.83% flips) (https://arxiv.org/abs/2610.14460).
- [measured] AGENTS.md changes raised cost >20% without success gain → evaluate rule changes before shipping them. https://arxiv.org/abs/2602.11988
- [practice] Replit: offline benchmark + production A/B on prompts/tools/harness/model with continuation, cost and "did the user ship" metrics + trace clustering (https://www.zenml.io/llmops-database/closing-the-loop-continuous-evaluation-and-improvement-of-ai-coding-agents-at-scale); promptfoo-style CLAUDE.md A/B: fix commit, tasks, model, permissions; vary only the rules; 10–20 real tasks from merged PRs with tests (https://developertoolkit.ai/en/ecosystem/observability/evals-coding-agents/); replay of finished runs with control vs candidate (https://docs.runlayer.com/platform-agent-evals).
- Practice: a fixed replay set of ~10–20 past tickets with known-good outcomes; ≥3 trials per arm; primary metric = cost and wall-clock per resolved task, with pass^k for reliability; treat differences under ~10 pp as noise unless the set is larger.

---

## Ranked: 10 practices with the best evidence for speed or cost

1. Hand the executor exact localization (file paths + symbols) and the edited code itself, not summaries: +4–8 pp resolve, −52 to −154 s, ~1/3 the context tokens (Loc2Repair; arXiv 2607.09691; SWE-bench oracle).
2. Strong planner, cheap executor: Aider R1+Sonnet beat o1 at ~14x less cost; Cursor workers carry 69–90% of tokens, so a cheap worker tier cuts most spend (planner quality still decides total).
3. Mask or clear old tool outputs and filter test output instead of carrying raw logs: ~50% cost cut at equal solve rate (Complexity Trap; OpenHands up to 2x per turn).
4. Test selection in the inner loop, full suite once: Meta ran ~1/3 of tests and still caught >99.9% of faulty changes at half the infra cost; sampled `--fast` runs in Anthropic's compiler project.
5. Keep prompt prefixes stable for caching: reads at 0.05–0.1x input price, ~92% hit rates possible; tool or system changes, and idling past the TTL at a human gate, force full re-caching.
6. Reproduction test first for bugs and use it to pick the fix: ~30% more plausible fixes at Google; TestPrune +9–13% relative resolve rate.
7. Scale spec and plan weight to the change: no merge gain on 1–2-file tickets or bug fixes, +30 pp on 6+-file features; spec overhead 12–28 min (Uvik, vendor-measured; Böckeler).
8. Use subagents only for noisy or truly independent work, on a cheap model, returning ~1–2k tokens: multi-agent runs use ~15x chat tokens and 2.6x cost on a small bug, agent teams ~7x; parallelism pays only with disjoint tasks.
9. Keep always-loaded rules lean and specific: context files added >20% cost without raising success (ETH Zurich); repository overviews did not help.
10. Judge every playbook change on a fixed replay set with ≥3 trials and cost per resolved task: ~9% run-to-run flips make single runs misleading; budgeted A/B found a 58% cheaper revision (DeltaSelect; AI Agents That Matter).
