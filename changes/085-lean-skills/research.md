# Skill and playbook authoring: best-practice checklist and gap list

Researched 2026-12-11. Every source below was fetched and read in this session unless it is listed under "Sources not opened". Label key: **V** = vendor guidance (Anthropic, OpenAI, the Agent Skills spec site), **P** = practitioner opinion or a single team's measurement. Claims in the comparison are labelled **confirmed** (read in the source or in our file) or **probable** (inferred, not checked).

## 1. Sources read

| # | Source | Kind | Date |
|---|---|---|---|
| S1 | Anthropic, Skill authoring best practices, https://platform.claude.com/docs/en/agents-and-tools/agent-skills/best-practices | V | live docs |
| S2 | Anthropic, Agent Skills overview, https://platform.claude.com/docs/en/agents-and-tools/agent-skills/overview | V | live docs |
| S3 | Agent Skills spec, https://agentskills.io/specification | V (open spec) | live |
| S4 | Agent Skills, Best practices for skill creators, https://agentskills.io/skill-creation/best-practices.md | V (open spec site) | live |
| S5 | Agent Skills, Evaluating skill output quality, https://agentskills.io/skill-creation/evaluating-skills.md | V | live |
| S6 | Agent Skills, Optimizing skill descriptions, https://agentskills.io/skill-creation/optimizing-descriptions.md | V | live |
| S7 | Claude Code, Skills, https://code.claude.com/docs/en/skills | V | live (first 100k chars read) |
| S8 | Claude Code, Best practices, https://code.claude.com/docs/en/best-practices | V | live |
| S9 | Anthropic, Prompting best practices, https://platform.claude.com/docs/en/build-with-claude/prompt-engineering/claude-prompting-best-practices | V | live (covers Fable 5.x, Mythos 5.x, Opus 4.6 to 5.5, Sonnet 4.6 to 5.5, Haiku 4.5/5.5) |
| S10 | Anthropic, Prompting Claude Sonnet 5.5, https://platform.claude.com/docs/en/build-with-claude/prompt-engineering/prompting-claude-sonnet-5-5 | V | live |
| S11 | Anthropic Engineering, Equipping agents for the real world with Agent Skills, https://www.anthropic.com/engineering/equipping-agents-for-the-real-world-with-agent-skills | V | Oct 2025 |
| S12 | Anthropic Engineering, Effective context engineering for AI agents, https://www.anthropic.com/engineering/effective-context-engineering-for-ai-agents | V | 2025 |
| S13 | Anthropic Engineering, Writing effective tools for agents, https://www.anthropic.com/engineering/writing-tools-for-agents | V | 2025 |
| S14 | Anthropic Engineering, Effective harnesses for long-running agents, https://www.anthropic.com/engineering/effective-harnesses-for-long-running-agents | V | Nov 2025 |
| S15 | Anthropic Engineering, Harness design for long-running apps, https://www.anthropic.com/engineering/harness-design-long-running-apps | V | Mar 2026 |
| S16 | Anthropic Engineering, Demystifying evals for AI agents, https://www.anthropic.com/engineering/demystifying-evals-for-ai-agents | V | 2026 |
| S17 | Claude, Building agents with Agent Skills, https://claude.com/resources/articles/building-agents-with-skills-equipping-agents-for-specialized-work | V | 2026-01-22 |
| S18 | Lance Martin (Anthropic), Harnessing Claude's intelligence, https://claude.com/resources/articles/harnessing-claudes-intelligence | V | 2026-04-02 |
| S19 | Thariq Shihipar (Anthropic), How we use skills, https://claude.dev/blog/lessons-from-building-claude-code-how-we-use-skills/ | V (Anthropic engineer, blog) | 2026-06-03 |
| S20 | anthropics/skills, skill-creator SKILL.md, https://github.com/anthropics/skills/blob/main/skills/skill-creator/SKILL.md | V | live |
| S21 | OpenAI, Build skills (Codex), https://learn.chatgpt.com/docs/build-skills (redirect from developers.openai.com/codex/skills) | V | live |
| S22 | OpenAI, AGENTS.md, https://learn.chatgpt.com/docs/agent-configuration/agents-md (redirect from developers.openai.com/codex/guides/agents-md) | V | live |
| S23 | OpenAI, GPT-5 prompting guide, https://developers.openai.com/cookbook/examples/gpt-5/gpt-5_prompting_guide | V | Aug 2025 |
| S24 | OpenAI, A practical guide to building agents (PDF), https://cdn.openai.com/business-guides-and-resources/a-practical-guide-to-building-agents.pdf | V | Apr 2025 |
| S25 | Vercel (Jude Gao), AGENTS.md outperforms skills in our agent evals, https://vercel.com/blog/agents-md-outperforms-skills-in-our-agent-evals | P (one team's eval) | 2026-01-27 |
| S26 | GitHub (Matt Nigh), How to write a great agents.md: lessons from over 2,500 repositories, https://blog.github.com/ai-and-ml/github-copilot/how-to-write-a-great-agents-md-lessons-from-over-2500-repositories/ | P (survey) | 2025-11-19 |
| S27 | HumanLayer (Kyle), Writing a good CLAUDE.md, https://www.humanlayer.dev/blog/writing-a-good-claude-md | P | 2025-11-25 |

## 2. Checklist

Each row: the practice, why, source(s), kind.

### A. What a skill must state

| # | Practice | Why | Source | Kind |
|---|---|---|---|---|
| A1 | State the goal and the constraints, not every step | "Avoid railroading Claude"; the model picks the path better with the code in front of it | S19; S8 ("Most of the time, you want Claude to decide") | V |
| A2 | Give the run a way to know it is done: a goal condition, spec or failing test; a check it can run | "Claude stops when the work looks done"; without a check you become the test suite | S8 ("Does it know what done looks like? ... Can it check its own work?"); S14; S15 (agree "what 'done' looked like" before code) | V |
| A3 | Make grading criteria concrete; a separate evaluator, because self-evaluation is lenient | Agents "confidently prais[e] the work" | S15; S8 (a fresh reviewer helps) | V |
| A4 | State constraints and what must not happen, with the action's risk: low threshold for irreversible or outward actions, free for local reversible ones | Thresholds scale with risk; destructive tools need confirmation | S9 (reversible vs hard-to-reverse sample prompt); S23 (delete-file vs grep thresholds); S24 (high-risk actions trigger human) | V |
| A5 | Hand back to a human on a failure threshold (retry limits) | Prevents blind loops | S24 ("Exceeding failure thresholds") | V |
| A6 | Say when to use the skill AND when not to (scope and boundaries) in the description | The description carries the whole trigger burden; near-miss confusion | S21 ("Explain exactly when this skill should and should not trigger"); S6 (add what it does not do for false triggers) | V |
| A7 | One coherent job per skill | Too narrow loads many skills and conflicts; too broad triggers imprecisely | S21 ("Keep each skill focused on one job"); S4 (coherent units); S19 ("best skills fit cleanly into one" category) | V |
| A8 | A measurable success criterion for the skill itself (pass-rate delta, time, tokens vs baseline) | A skill that triples tokens for 2 points may not be worth it | S5 (benchmark delta); S13 (track calls, tokens, runtime, errors); S19 (log skill usage with a hook) | V |

### B. Degrees of freedom vs prescription

| # | Practice | Why | Source | Kind |
|---|---|---|---|---|
| B1 | Match specificity to fragility: narrow bridge exact, open field free; most skills mix, calibrate each part | Fragile, ordered, irreversible ops need exact commands; elsewhere rigidity hurts | S1; S4 ("Most skills have a mix. Calibrate each part independently.") | V |
| B2 | Defaults, not menus; one default with an escape hatch | Options confuse | S1; S4 | V |
| B3 | Teach an approach to a class of problems, not the answer to one instance | Generalises | S4 ("Favor procedures over declarations") | V |
| B4 | Checklists and clear sequential steps are still recommended for complex workflows with validation gates | "Clear steps prevent Claude from skipping critical validation" | S1; S4; S24 ("Define clear actions", "Capture edge cases") | V |
| B5 | Rules that can never bend go in a hook, deny rule or tool, not prose; keep that enforced set small | Prose is a guideline the model may judge inapplicable; forty hooks are mostly preferences | S8 | V |
| B6 | Don't tell current models to "keep going", "be thorough", "use X if in doubt" | Causes over-work, over-search, over-triggering | S8 ("What you can stop doing"); S9; S23 (Cursor's "Be THOROUGH" over-search) | V |
| B7 | Calibrate initiative for the model in use (Sonnet 5.5 at low/medium effort checks in early and may skip verification; at xhigh/max starts its own review rounds) | Model and effort change behaviour more than wording | S10 | V |

### C. Progressive disclosure and layout

| # | Practice | Why | Source | Kind |
|---|---|---|---|---|
| C1 | SKILL.md is an overview; detail in `references/`, `scripts/`, `assets/` | Files cost nothing until read | S1; S2; S3 | V |
| C2 | References one level deep from SKILL.md, relative to the skill root | Nested refs get partially read (`head -100`) | S1; S3 | V |
| C3 | Tell the agent WHEN to load each file ("Read X if the API returns non-200"), not "see references/" | Lets loading be on demand and actually happen | S4 | V |
| C4 | Reference files over 100 lines get a table of contents (skill-creator says 300) | Partial reads still see the scope | S1; S20 | V |
| C5 | Keep gotchas in SKILL.md, not in a reference | The agent may not recognise the trigger to load it | S4 | V |
| C6 | Write guidance as standing instructions, not one-time steps | Claude Code loads the skill once as a message and never re-reads it; after compaction only the first 5,000 tokens of each skill are re-attached, 25,000 combined | S7 | V |
| C7 | Name files descriptively; forward slashes; make "run" vs "read" intent explicit for scripts | Navigation and execution clarity | S1; S11 | V |
| C8 | On-demand context can fail to load: measure it, and put must-know facts where they are always present | Vercel: skill not invoked in 56% of cases; AGENTS.md index 100% vs skill 53% (79% with explicit instruction) | S25 | P |

### D. Description and frontmatter

| # | Practice | Why | Source | Kind |
|---|---|---|---|---|
| D1 | `name`: ≤64 chars, lowercase, digits, hyphens, matches the directory; `description`: ≤1,024 chars, non-empty, no XML | Spec; upload fails otherwise | S2; S3 | V |
| D2 | Description says what the skill does AND when to use it, with key terms; key use case first | Model chooses among 100+ skills from it | S1; S2; S7 | V |
| D3 | Point of view: third person (Anthropic) or imperative "Use this skill when..." (agentskills); avoid "I can help you" | Description is injected into the system prompt | S1; S6 | V (two vendors differ in style) |
| D4 | Be a little "pushy" to counter under-triggering, but test near-miss negatives | Claude under-triggers skills | S20; S6 | V |
| D5 | Claude Code listing truncates description + `when_to_use` at 1,536 chars; Claude Code-only fields (`model`, `effort`, `disable-model-invocation`, `context: fork`, `paths`, `hooks`) are honoured locally but are a hard error on API/claude.ai upload | Portability | S7 | V |
| D6 | Side-effect workflows: `disable-model-invocation: true` so only the user starts them | Timing control | S7; S8 | V |

### E. Size

| # | Practice | Why | Source | Kind |
|---|---|---|---|---|
| E1 | SKILL.md body under 500 lines and under ~5,000 tokens; metadata ~100 tokens | Every loaded token competes with the conversation | S1; S2; S3; S4 | V |
| E2 | Only add what the model lacks: "Would the agent get this wrong without this instruction?" If no, cut | Default assumption: Claude is very smart | S1; S4; S8 ("only write down what Claude can't find on its own") | V |
| E3 | Moderate detail beats exhaustive coverage; if pass rates plateau as rules grow, remove rules | Instructions that don't apply get followed anyway | S4; S5 | V |
| E4 | Always-loaded files short (< 300 lines consensus; author < 60); frontier models follow ~150-200 instructions consistently | Instruction budget | S27 | P |
| E5 | Codex caps combined AGENTS.md at 32 KiB by default; keep rules concise | Truncation | S22 | V |

### F. Examples and templates

| # | Practice | Why | Source | Kind |
|---|---|---|---|---|
| F1 | Concrete examples, not abstract; input/output pairs where output quality depends on them | "Examples convey the desired style and level of detail ... more clearly than descriptions alone" | S1 (checklist: "Examples are concrete, not abstract") | V |
| F2 | 3-5 relevant, diverse examples in `<example>` tags; diverse canonical examples, not a laundry list of edge cases | Examples are "pictures" worth a thousand words | S9; S12 | V |
| F3 | "Concise, stepwise guidance with a working example tends to outperform exhaustive documentation" | | S4 | V |
| F4 | Templates for output format; strict where a parser reads it, flexible ("sensible default") elsewhere | Agents pattern-match concrete structures | S1; S4 | V |
| F5 | "One real code snippet showing your style beats three paragraphs describing it" | | S26 | P |

### G. Scripts vs prose

| # | Practice | Why | Source | Kind |
|---|---|---|---|---|
| G1 | Prefer instructions; use scripts for deterministic, repeatable or fragile operations | Scripts are reliable, cost no context, only output enters | S21 ("Prefer instructions over scripts unless you need deterministic behavior"); S1; S2 | V |
| G2 | Scripts solve, don't punt; justify constants (no voodoo constants); verbose, actionable error messages | The model can self-correct from a precise error | S1; S13; S3 | V |
| G3 | Bundle a script when transcripts show the agent re-inventing the same helper each run | Saves turns | S4; S5; S19 | V |
| G4 | Plan-validate-execute and validator loops for batch, destructive or high-stakes work | Catches errors before apply | S1; S4 | V |
| G5 | Don't use the model as a linter | Deterministic tools are cheaper and exact | S27; S22 (leave lint to CI) | P / V |

### H. Evaluation of skills

| # | Practice | Why | Source | Kind |
|---|---|---|---|---|
| H1 | Build evaluations BEFORE writing extensive documentation: run without the skill, record failures, write 3 scenarios, measure baseline, write minimal instructions | Solves real, not imagined, problems | S1 ("Evaluation-driven development"); S11 ("Start with evaluation") | V |
| H2 | Each case runs with the skill and without it (or the previous version, snapshotted) | Baseline tells what the skill buys and costs | S5; S20 | V |
| H3 | If the agent handles the task well without the skill, the skill may not add value | | S4 | V |
| H4 | Grade outcomes, not paths; lenient verifiers; avoid brittle wording assertions | Fixed-sequence graders punish valid creativity | S16; S13; S5 | V |
| H5 | Start with 20-50 tasks from real failures (agent evals) / 2-3 cases first (skill evals); add assertions after seeing outputs | | S16; S5 | V |
| H6 | pass@k vs pass^k; multiple runs because of nondeterminism (3 is a reasonable start) | Consistency matters for gates | S16; S6 | V |
| H7 | Trigger evals: ~20 queries, 8-10 should / 8-10 near-miss should-not, 3 runs each, 0.5 threshold, 60/40 train/validation, ~5 iterations | Avoid over- and under-triggering, avoid overfitting | S6; S20 | V |
| H8 | Test with every model you plan to run it on (Haiku: enough guidance? Opus: over-explaining?) | Skills are additions to a model | S1; S10 (re-sweep effort per model) | V |
| H9 | Read transcripts, not only scores; observe navigation (unexpected paths, ignored files, over-read files) | Graders can be wrong; structure may not be intuitive | S1; S5; S13; S16 | V |
| H10 | Capability evals start low; regression evals near 100%; add harder tasks at saturation | | S16 | V |
| H11 | Record tokens and time per run; compare delta | Cost is part of the verdict | S5; S13 | V |
| H12 | Claude A writes, Claude B tests, you observe; iterate on real usage | | S1; S11 | V |

### I. Wording

| # | Practice | Why | Source | Kind |
|---|---|---|---|---|
| I1 | No IMPORTANT / ALL CAPS / CRITICAL / MUST; plain wording | Current models over-apply emphasised rules; if a line is ignored, shorten the file or make it a hook | S8; S9; S20 (ALWAYS/NEVER in caps is "a yellow flag") | V |
| I2 | Explain the why behind each instruction | The model generalises from the reason | S9 ("Claude can generalize from the explanation"); S5; S20 | V |
| I3 | Tell the model what to do rather than what not to do (stated for output format) | Positive framing steers better | S9 | V |
| I4 | Remove contradictions between instruction layers | Precise followers spend reasoning reconciling them | S23; S26 | V / P |
| I5 | Consistent terminology: one term per concept | Helps parsing | S1 | V |
| I6 | Explicit boundaries in three tiers: always / ask first / never | Most common useful constraint: "Never commit secrets" | S26 | P |

### J. Time-sensitive content and maintenance

| # | Practice | Why | Source | Kind |
|---|---|---|---|---|
| J1 | No dated conditionals; put legacy in an "old patterns" section | Text goes stale | S1 | V |
| J2 | Every harness component encodes an assumption about what the model can't do; stress-test and remove as models improve ("what can I stop doing?") | Dead weight | S15; S18; S8 | V |
| J3 | Start small (a few lines and one gotcha); add a gotcha each time you correct the agent | Grows from real failures | S19; S4; S26 | V / P |
| J4 | Gotchas are the highest-signal content | Facts that defy reasonable assumptions | S19; S4 | V |

## 3. Comparison with our standard and target shape

Files read: `docs/standards/playbook-authoring/outcome-contract.md` (OC), `changes/085-lean-skills/plan.md` "The target shape" and principles (TS), `changes/085-lean-skills/sketch-bug-resolution.md` (SK). Also checked, for evaluation only: `docs/standards/evaluation.md` (EV) and `docs/standards/skill-authoring/README.md`.

### 3.1 Where we already comply (confirmed)

| Practice | Evidence in ours |
|---|---|
| A1 goal and constraints, not steps | OC §1 contract; TS "No step list and no phase files"; SK has no steps |
| A2 done condition with evidence | OC "Done when" + §2 proof bars; SK five Done-when items with evidence |
| A3 separate evaluator | OC P-REGRESSION independent review; SK item 3; "a reader other than the one who wrote it" for the reproduction |
| A4/A5 risk thresholds, failure threshold, hand back | OC §3 narrow bridge; SK Stops "Ask at once"; Gotcha "Attempts are bounded: the same failure twice ... goes to the owner" |
| A6 when not to use | SK description: "Not for new behaviour (feature-development), a teammate's PR (pr-review) or comments on the owner's PR (pr-feedback)" |
| B1/B5 freedom follows fragility; mechanisms over prose | OC §3 table and "A rule with no exception belongs in a hook, a permission or a tool that refuses" |
| B2 default with escape hatch | OC §5 "One default with its escape hatch, not a menu" |
| B6 no keep-going / emphasis | OC §5 "No capitals, no CRITICAL, no stacked never" |
| C1/C5 progressive disclosure, gotchas inline | SK: 46 lines, Gotchas inline, Know-how pointers |
| C6 standing instructions | SK is a contract (standing), not a one-time step list |
| D1 frontmatter = spec | TS "Frontmatter is the Agent Skills spec: name and description" |
| E1/E2 size and "only what the model lacks" | SK 46 lines; TS sizes as reported targets; Gotchas "a capable model still falls into" |
| G1/G2 scripts for deterministic work | OC §2 "What a tool may refuse"; ledger/proof tools |
| H4 grade outcomes not paths; no wording tests | OC §6 "Outcomes first", "A test that pins a sentence of method ... is not written"; TS D12 |
| H9 read transcripts, error analysis before rules | OC §6 "Error analysis before rules" |
| I2 explain why | OC §5 "State the intent and the reason" |
| J2 build to delete | OC §7; TS principle 5 ablation |
| J4 gotchas as the high-signal part | OC §1 and TS "about 8" gotchas |

### 3.2 Where we diverge

| # | Divergence | Source of the practice | Label |
|---|---|---|---|
| X1 | **Evaluation is old text vs new text only, k=2.** TS principle 5 and the slices run "old text against new" at k=2 per arm. No arm measures the playbook against no playbook (H2, H3), and k=2 is below both the vendor starting point (3 runs, S6) and our own EV "experimental" level ("baseline measured (no component, or previous version) with 3 trials per case"). | S1 H1, S4, S5, S6; EV | confirmed |
| X2 | **No statement of which model the eval arms run on**, while D3 moves the main thread to Sonnet and keeps Opus in subagents. Vendor guidance: test with every model the skill will run on; Sonnet 5.5's initiative and verification depend on effort, so effort is a variable too. | S1 H8; S10 | probable (the plan text read does not name the eval model; a slice might) |
| X3 | **Gotchas lose their origin.** OC §5 says a Gotchas entry carries "its origin (plan or run)" and OC §7 says every rule "carries its origin" so it can be deleted later; TS reduces each gotcha to "one clause of reason", and SK's gotchas have no origin. TS principle 2 moves the why to commits and `changes/`. Our own build-to-delete then has nothing to key on. | OC §5, §7 (internal); J2, J3 | confirmed |
| X4 | **Hard limits don't name their mechanism.** OC §1: each hard limit is "Held by a hook, a permission, a tool that asks, or a check; prose only when no mechanism exists yet, and then the line says so". SK "Never" names no mechanism for any line, and one ("A security defect's exploit detail ...") has no reason. | OC §1 (internal); S8 B5 | confirmed |
| X5 | **Step lists banned outright.** TS: "No step list and no phase files." Vendor guidance is to calibrate each part and still use checklists or sequences for complex workflows with validation gates ("Clear steps prevent Claude from skipping critical validation"). Our Done when works as the checklist, but nothing allows a short sequence where order is load-bearing (OC §1 allows order "required by evidence" in prose only). | S1 B4, S4, S24 | confirmed (divergence), impact probable |
| X6 | **Section naming and order differ between the standard and the target shape.** OC: Goal, Done when, **Hard limits**, **Gotchas, Stops**. TS/SK: Goal, Done when, **Never**, **Stops, Gotchas**, plus **Know-how**. Inconsistent terminology across the standard and its exemplar. A section titled "Never" also sits uneasily with OC §5 "no stacked never" and S9 "tell Claude what to do". | S1 I5; S9 I3 | confirmed |
| X7 | **Description lacks "what it does".** SK's description says when ("Use when the owner hands over a reported defect...") and when not, but not what it produces (a reproduction-backed, reviewed fix or a diagnosis). Anthropic: the description "must say both what the Skill does and when to use it". | S1, S2 D2 | confirmed |

### 3.3 What the target shape lacks

| # | Missing piece | Why it matters | Source | Label |
|---|---|---|---|---|
| L1 | **A skill-level success metric.** EV requires, even at `draft`, "a stated success criterion (one measurable sentence)"; TS has no slot for it and SK states none. Vendor practice measures pass-rate delta, time and tokens against a baseline and logs skill usage. The plan's field targets live in the plan, not in the skill. | S5, S13, S19; EV | confirmed |
| L2 | **Examples.** TS has no examples part; SK's only concrete material is behind `assets/go-ahead.md` and `assets/ship.md`. The hardest judgment in SK ("red for the reported reason" vs a broken test) is described in prose; one worked example (a real failing assertion that counts and one that does not) is what S1, S4 and S9 recommend. | S1 F1, S4 F3, S9 F2 | confirmed (absence); benefit probable |
| L3 | **"When not to use" as a required part.** SK has it, but OC and TS do not require it, and nothing tests triggering. EV requires a trigger set (≥12 queries with near-miss negatives) for model-invoked skills at `experimental`; vendor sizing is ~20 queries, 3 runs, 60/40 split. | S21, S6, S20; EV | confirmed |
| L4 | **Evaluation before writing.** OC §6 tests a playbook after it exists; TS evaluates cuts. Neither states S1's order (run without the skill, record failures, write minimal text to pass). For a rewrite the previous version is a valid baseline (S5), so this matters most for new playbooks and for the "does the whole playbook still beat no playbook on Sonnet" question. | S1 H1, S11 | confirmed |
| L5 | **Observation of what runs read.** TS principle 3 reads ledger events (dispatches, gates, side effects), not which know-how files a run opened. Vercel measured a skill not invoked in 56% of cases; Anthropic says to watch ignored and over-read files and to log skill invocations. Know-how one read away is only useful if it is read. | S1 H9, S19, S25 | probable (risk), confirmed (absence in TS text) |
| L6 | **Compaction behaviour.** Claude Code re-attaches only the first 5,000 tokens of each invoked skill (25,000 combined) and never re-attaches files read mid-run. Know-how and the planned `run-contract.md` core "every run reads" are lost at compaction unless re-read; nothing in TS says so. SK at 46 lines is safely inside 5,000 tokens. | S7 C6 | probable |
| L7 | **Conditional load triggers for know-how.** SK's pointers are by topic ("Reproduction methods, attempts..."); S4 recommends the condition ("Read X when ..."). The header "read when the step needs it" is generic. Also several pointers leave the skill directory (`shared/...`, `e2e-kit`), whereas the spec expects relative paths from the skill root, one level deep. | S4 C3; S3 C2 | confirmed (text); portability impact probable |
| L8 | **TOC rule for long references.** TS says nothing about reference structure; S1 asks for a table of contents above 100 lines. Today's bug-resolution references hold about 14k words (plan "Why"). | S1 C4 | probable |
| L9 | **Model and effort in frontmatter.** TS tests only `model:` (S6a). Claude Code also supports `effort:` per skill, and S10 shows effort changes Sonnet 5.5's check-ins and verification more than wording does. | S7 D5, S10 | confirmed (field exists); value probable |
| L10 | **Contradiction check between layers.** Until D10 lands, always-loaded rules (R-SCOPE-01 minutes estimate, R-DEL-02 1.5× stop, R-PROG-01 15-minute report) can contradict a playbook that retires them (D5). OpenAI notes contradictions cost reasoning on precise followers. TS has no step that checks the always-loaded layer against each playbook. | S23 I4 | probable |
| L11 | **Lifecycle field after D12.** D12 makes `check.mjs` require only `name` and `description`; EV's maturity levels (draft installed user-invocable only, promotion criteria) were keyed to `eos-maturity`. Where maturity lives after D12 is not stated in the sections read. | EV; TS D12 | probable (not traced in code) |

### 3.4 Points where vendor guidance itself is split (no action, noted)

- Description voice: Anthropic says third person ("Processes Excel files"); agentskills.io says imperative ("Use this skill when..."). SK's "Use when..." follows the latter; both are vendor guidance.
- Step lists: Anthropic engineers say "not every step" (S19); the same vendor's docs show step checklists (S1). Both agree on calibrating per part.
- Emphasis: S1's iteration example still suggests "MUST filter" as a fix, while S8, S9 and S20 say plain wording, with hooks for hard rules. The newer and model-specific pages (S8, S9) are the current position.
- Passive context vs skills: Vercel's result (S25, P) is one team's eval on framework knowledge; Vercel itself keeps skills for user-triggered workflows such as migrations, which matches our owner-invoked playbooks.

## 4. Sources not opened

- `https://developers.openai.com/codex/skills` and `/codex/guides/agents-md`: redirected (308) to learn.chatgpt.com; the redirect targets were read (S21, S22).
- OpenAI GPT-5.1 / GPT-5.5 prompting guides: not opened (search result only); S23 (GPT-5) read.
- Anthropic "Scaling Managed Agents" (anthropic.com/engineering/managed-agents): not opened; only secondary summaries in search results.
- Anthropic "Building effective agents" and "Claude Code: best practices for agentic coding" (the 2025 blog post): not opened; the current Claude Code best-practices doc (S8) was read instead, which supersedes the blog's content.
- Claude Code skills page (S7): the last ~11.5k characters were not read.
- Model-specific Anthropic prompting pages other than Sonnet 5.5 (Opus 5, Opus 5.5, Fable 5.x): not opened.
- Practitioner sources cited in OC's Sources (Simon Willison, Mitchell Hashimoto, Birgitta Böckeler, Hamel Husain, Thoughtworks Radar): not re-opened in this session.
