# Evals and auto-learning for Engineering OS playbooks: research and a base architecture

Date: 2026-11-18. Read-only research. Repository files read: `docs/standards/evaluation/eval-driven-development.md` (+ `-sources.md`), `field-metrics-and-reviews.md`, `playbooks/run-audit/SKILL.md`, `docs/standards/playbook-authoring/gates-and-evidence.md`, `changes/051-proof-and-lean-records/plan.md`; plus short greps of `playbooks/_shared/run-contract.md` (ledger line kinds), `playbooks/_shared/ac-verify.md`, `playbooks/_shared/knowledge.md`, `playbooks/bug-resolution/references/phases/p1-reproduce.md` and `tools/run-log/log.mjs` (what the digest already derives).

Source tags: [read] = page fetched and read for this report; [summary] = from a search-result summary or a partial read; verify before quoting.

---

## 1. Best practices found

### 1.1 Eval-driven development of agents

| # | Practice | Source | Why it matters here |
|---|---|---|---|
| P1 | Grade the **outcome** (final state), not what the agent says it did; grade the path only for diagnosis, never as an exact tool-call sequence. | Anthropic, "Demystifying evals for AI agents", https://www.anthropic.com/engineering/demystifying-evals-for-ai-agents [read] | The repo's records are mostly the agent *saying* what it did (ledger lines). Outcome = git, tests, the reproduction's red/green, the PR: all derivable. |
| P2 | Start with 20-50 cases drawn from **real failures**; balance "must act" with "must not act" cases; capability suites graduate into regression suites; pass^k for reliability. | Anthropic, same post [read] | Already in the repo standard; confirms it. The missing piece is the *source* of cases: failures are not labelled at the run, so the audit re-discovers them each time. |
| P3 | **Read the transcripts**; invest in a transcript viewer; isolate trials (shared git history inflated scores). | Anthropic, same post [read] | Claude Code transcripts already are the trace. A small derived view (digest) is worth more than more hand-written records. |
| P4 | **Error analysis first**: open coding of the *first upstream failure* per trace, axial coding into a named taxonomy with counts, until saturation (they suggest 100 traces, at least 30 read by a human before any AI suggestion). Write evaluators for errors you **discovered**, not imagined; fix obvious prompt gaps without an eval; LLM judges only for recurring failures (they need 100+ labels). | Husain and Shankar, "LLM Evals FAQ", https://hamel.dev/blog/posts/evals-faq/ [read, two parts] | The audit does this, but only at audit time and from scratch. The taxonomy needs to persist and the first failure needs a cheap anchor in the run (gate fails, deviations, owner corrections). |
| P5 | For agents: black-box goal check first, then step diagnostics; a **transition failure matrix** (last successful state x first failure). Test tool name, arguments, result and resulting state separately. Reproduce a failure with the simplest case that still fails. | Husain and Shankar FAQ, agentic section [read] | The repo has the first-failure matrix (eval-driven-development §3.4). It is fed by hand-written gate lines; it can be fed by derived phase markers instead. |
| P6 | **Binary** pass/fail per criterion; partial credit = count of binary sub-checks; judge has an "unknown" answer. | Husain and Shankar FAQ [read]; Anthropic post [read] | Already in the standard (§4). Applies directly to ticket fidelity: "item T-3 followed: yes/no/unknown". |
| P7 | Caution: "eval-driven development" in the sense of writing evaluators *before* seeing failures is generally not recommended; generic metrics "create false confidence". | Husain and Shankar FAQ [summary of the first part; wording not re-verified] | The repo's loop is consistent (the case comes from an observed failure), but any per-step metric the owner did not ask for is the generic-metric trap. |
| P8 | LLM assists error analysis (keeps the taxonomy current, re-checks earlier records, picks what to review next) but the **human builds the taxonomy**; "a common mistake is writing a rubric up front before looking at any data". | Husain, "Automating Error Analysis", https://hamel.dev/notes/llm/ai-product-engineering/evals-error-analysis.html [read] | Supports the standard's "owner reads three runs before the AI's codes". Against letting the run write its own failure labels. |
| P9 | **Trace grading**: graders run over end-to-end traces to find workflow-level failures (right tool, right handoff); flywheel = analyse, measure, improve; label about 50 failing traces first. | OpenAI, "Evaluate agent workflows", https://developers.openai.com/api/docs/guides/agent-evals/ and "Trace grading", https://developers.openai.com/api/docs/guides/trace-grading [summary]; "Building resilient prompts using an evaluation flywheel" (2025-10-06), https://developers.openai.com/cookbook/examples/evaluation/building_resilient_prompts_using_an_evaluation_flywheel [summary] | The repo's "contract graders" are trace graders; they should read the transcript-derived trace first and the ledger only for judgments. |
| P10 | **Agent improvement loop**: traced runs + human feedback (required observations, prohibited claims) -> LLM-drafted evals that a human reviews -> eval gate -> harness change proposed -> human approves the diff. Each run keeps a folder of its outputs keyed by trace ID. | OpenAI cookbook, "Build an Agent Improvement Loop with Traces, Evals, and Codex", https://developers.openai.com/cookbook/examples/agents_sdk/agent_improvement_loop [read, first 100k chars] | Same shape as run-audit's hand-off; "required observations / prohibited claims" is a good format for ticket-fidelity cases. |
| P11 | **Production failure -> regression test**: capture the full trace, label the failure mode, dedupe (one representative case per cluster), promote into a **versioned** dataset row carrying the label, source span ID and prompt/model versions, gate releases on it, and run the same scorer online. | Braintrust, "Turn LLM production failures into regression tests", https://www.braintrust.dev/articles/turn-llm-production-failures-into-regression-tests [read]; LangSmith evaluation concepts (online vs offline, "add to dataset" automation), https://docs.langchain.com/langsmith/evaluation-concepts [summary] | Gives the exact fields a case draft needs: failure label, source run + session, component versions. One case per cluster prevents case sprawl. |
| P12 | **SWE-bench resolution rule**: FAIL_TO_PASS tests (fail before, pass after: the issue is fixed) and PASS_TO_PASS tests (pass before and after: no regression); resolved only when both hold; the gold patch is validated by red-then-green. | SWE-bench dataset card, https://huggingface.co/datasets/princeton-nlp/SWE-bench/blob/main/README.md [summary] | A ready-made, code-checkable definition of "the ticket is fixed" that maps onto AC-1 (FAIL_TO_PASS) and AC-r (PASS_TO_PASS) in `ac-verify.md`. |
| P13 | Long-running harness: a **feature list as JSON** with `description`, end-to-end `steps` and a `passes` flag; agents may only flip `passes`, never edit or delete items ("It is unacceptable to remove or edit tests"); JSON because models overwrite it less than Markdown; git + a short progress file are the handoff; failures seen: declaring done early, marking done after unit tests or curl only. | Anthropic, "Effective harnesses for long-running agents", https://www.anthropic.com/engineering/effective-harnesses-for-long-running-agents [read] | This is ticket fidelity as a data structure: immutable items with steps, a status the agent may change, and e2e proof before "passes". It is also the counter-model to 96 record files: one list + git + one progress note. |
| P14 | Standard trace shape: one `invoke_agent` root span, child `chat` (model call) and `execute_tool` spans with `gen_ai.tool.name` and `gen_ai.tool.call.id`; the *calling* agent emits the sub-agent's `invoke_agent`; metrics such as agent duration and tool-call count. Agent conventions are still at Development stability; they moved to their own repo in 2026. | OpenTelemetry GenAI semantic conventions, https://github.com/open-telemetry/semantic-conventions-genai [read: repo page only]; agent-span details from https://www.dash0.com/knowledge/opentelemetry-genai-semantic-conventions-explained and https://www.honeycomb.io/blog/instrumenting-ai-agents-agent-timeline-opentelemetry-guide [summary] | Use the *vocabulary* (run = agent span, phase, tool call, model as observed on the response) for the derived trace, so fields stay portable. Do not adopt a collector stack. |
| P15 | Claude Code itself emits **model, tokens, cost, duration per API request**, tool results with `success` and `duration_ms`, edit decisions, commits and PRs counts, all tied by `session.id` and `prompt.id`; off by default, enabled by environment variables (no hook). | Claude Code docs, "Monitoring usage", https://code.claude.com/docs/en/monitoring-usage [read] | Proves "model" and "tokens" are harness facts, never a model's self-report. The transcript JSONL already holds the same facts; telemetry is an optional second source, not a requirement. |

### 1.2 Auto-learning and self-improving agents

| # | Practice | Source | Why it matters here |
|---|---|---|---|
| L1 | **Reflexion**: after a failed attempt the agent writes a natural-language post-mortem kept in memory for the next attempt. | Shinn et al., "Reflexion", https://arxiv.org/abs/2303.11366 [summary] | The repo's per-run lessons are Reflexion-style self-reflections. Useful within a run; risky as durable knowledge (L5). |
| L2 | **ExpeL**: extract insights by comparing failed vs successful trajectories of the same task and successes across tasks; maintain the insight set with ADD / EDIT / UPVOTE / DOWNVOTE; a new insight starts at importance 2, an insight at 0 is removed; past successful trajectories are retrieved as examples. | Zhao et al., "ExpeL: LLM Agents Are Experiential Learners" (AAAI 2024), https://arxiv.org/html/2308.10144v3 [read] | A concrete, cheap curation rule for the inbox: lessons gain or lose weight when later audits see the failure recur or not, and decay out. Answers "38 untriaged lessons". |
| L3 | **Agent Workflow Memory**: induce reusable workflows (routines) from past trajectories, offline or online, and give them selectively to later tasks (+24.6 % and +51.1 % relative on Mind2Web / WebArena, fewer steps). | Wang et al., "Agent Workflow Memory", https://arxiv.org/abs/2409.07429 [read: abstract] | The playbooks *are* induced workflows. Learning should land as a change to a playbook step (versioned, eval-gated), not as an ever-growing lesson list the agent must read. |
| L4 | **Self-improving coding agents** validate each self-modification empirically on a benchmark and keep an archive of versions: SICA (one agent edits its own code; 17 % -> 53 % on a SWE-bench Verified subset), Darwin Gödel Machine (archive of agents, empirical validation, 20 % -> 50 % SWE-bench; warns that changes optimised for the benchmark may misalign with intent; sandboxing and human oversight). | Robeyns et al., "A Self-Improving Coding Agent", https://arxiv.org/abs/2504.15228 [summary]; Zhang et al., "Darwin Gödel Machine", https://arxiv.org/abs/2505.22954 [read: abstract and safety section] | Confirms the repo's gate (no change without an eval on both arms) and the owner's role as the oversight. Also: never let the agent edit its own graders. |
| L5 | **Memory confabulation**: Reflexion-style agents keep acting on confident but wrong self-diagnoses across trials (in 16 frozen ALFWorld tasks none of 121 reflections named the right target). Fix: replace open-ended self-diagnosis with **programmatic extraction of trajectory-level failure signals** (correct mentions 0 % -> 86 %, repeat-of-wrong-reflection rate 0.64 -> 0.10). | Dixit, Kamal, Oates, "Honest Lying: Understanding Memory Confabulation in Reflexive Agents" (ICML 2026 workshop), https://arxiv.org/abs/2605.29463 [read: abstract] | The strongest argument for this report's design: the run should not label its own failure; failure signals are derived from the trace, and labels come from an independent judge + the owner. |
| L6 | **Failure taxonomies from annotated traces**: MAST, 14 failure modes in 3 categories (specification and system design, inter-agent misalignment, task verification and termination) from 1600+ annotated traces, kappa 0.88 between humans; an LLM annotator reached kappa 0.77; most failures trace to system design, not model limits. | Cemri et al., "Why Do Multi-Agent LLM Systems Fail?" (NeurIPS 2025), https://arxiv.org/abs/2503.13657 [summary] | A seed vocabulary for the axial codes ("disobey task specification", "premature termination", "incorrect verification" match this repo's failures), while keeping the owner's own category names. "Design, not model" supports fixing playbooks, not adding reminders. |
| L7 | Human-aligned graders: criteria drift as people read outputs; graders must be validated against human labels. | Shankar et al., "Who Validates the Validators?" (UIST 2024), https://arxiv.org/abs/2404.12272 [summary; already in the repo's sources] | Already applied in the repo's judge calibration (§7). |

---

## 2. Gap analysis

### 2.1 What the repo already does well (keep)

- **The loop is right.** `eval-driven-development.md` §2 (observe, codify, red, change, gate both arms, graduate, watch) matches P2, P4, P11 and L4. Binary graders with `unknown` (P6), code-before-judge (P1), independent agent-as-judge with tools, TPR/TNR calibration with a frozen split (L7), held-out set, Fisher test with sequential looks: this is ahead of most published practice.
- **Error analysis method** (§3: sample, open coding of the first upstream failure, axial coding with stable names, first-failure matrix, owner reads three runs first) matches P4, P5, P8.
- **Derivation already exists.** `tools/run-log/log.mjs` digests each session transcript (and its subagents) into a YAML digest with skills, agents, checks, commits, pushes, PRs, edits, tool errors, compactions, denials, quota hits and the models actually seen, and digests outlive the 30-day transcripts. `field-metrics-and-reviews.md` §1 already says "nothing is collected by asking the agent how it did". This is P3/P15 done in-house.
- **Evidence kinds and claim labels** (`gates-and-evidence.md` §5-§6: confirmed needs a repeatable method at a commit; subagent results are probable until checked) are the right guard against the "declared done early" failure of P13.
- **AC matrix** (`playbooks/_shared/ac-verify.md`): AC-1 proved by the reproduction turned regression test, AC-r rows for adjacent flows: this is already SWE-bench's FAIL_TO_PASS / PASS_TO_PASS (P12), only not named or checked as such.
- **Plan 051's discipline**: replaying a new check on real runs before landing it (its first `g4` failed all 11 real runs and was reverted) is exactly the "red-team the eval before trusting it" of P4.

### 2.2 What the repo does against best practice

1. **Self-reported facts.** The ledger's `step` line carries `model` for a dispatch, and the run writes `minutes`, `brief`, `report`, `summary`, `milestone` (run-contract §4). These are harness facts (P15) or restatements of the transcript; the audit found the model field wrong. Asking the agent to log what the harness already records is the opposite of P1/P15 and of field-metrics §1's own principle.
2. **Records written for every step, not for judgments.** "after every step" a `step` line (run-contract, ledger kinds) plus evidence files per step: half the active time on records, 96 record files for a 2-file fix. P13 shows the counter-model: one immutable item list with status, git, one progress note. Plan 051 tried to cut calls but ended with +2,686 bytes of playbook text: text-level trimming without changing *what is authored* does not move the number.
3. **Self-diagnosed lessons as durable knowledge.** Every run writes up to three lessons at G-LEARN into `inbox.md` (Reflexion-style, L1). L5 shows self-diagnosis confabulates; P8 says the taxonomy must come from human review; volume (38/week, 127 in the inbox by plan 051's count) exceeds the owner's triage capacity, so the inbox is a write-only store. ExpeL (L2) curates by recurrence, not by intake.
4. **Lessons as a reading list rather than a changed workflow.** A lesson that the next run must read costs context forever; AWM (L3) and the repo's own loop say learning should land as a versioned playbook change with an eval.
5. **Gate predicates over the agent's own records** (GT-05: "Pass when refers only to the evidence slot and run-state fields"). Good against impressions, but the slot is filled by the same agent: the gate checks the form of a self-report. P1 asks to check the outcome state.

### 2.3 What is missing

1. **Ticket fidelity as a checkable property.** No playbook file mentions fidelity to the ticket's steps (grep for "fidelity", "steps to reproduce" in `playbooks/`: no match). `p1-reproduce.md` checks that the reproduction fails "for the reported reason" (the assertion and value), and the intake lists attachments, but nothing maps each of the ticket's reported steps, preconditions (role, tenant, data, flag) and observations to the reproduction's actions. That is the decisive failure the audit found (MAST's "disobey task specification", L6). There is no immutable item list (P13) and no rule that a skipped or substituted step is a deviation the owner sees.
2. **A persistent failure taxonomy.** Each audit codes from scratch; `eval-driven-development.md` §3.3 says "keep a category's name across audits" but there is no single file holding categories, definitions, counts per audit and the cases that pin each one (P4, P11, L6).
3. **Case provenance and dedupe.** Case drafts do not carry the fields P11 names (failure label, source run and session, component versions, one representative per cluster).
4. **A derived per-run trace and record-cost metric.** The digest is per session. There is no derived per-run view joining sessions, phases (from `phase.mjs` / Skill / Read calls), owner turns, owner corrections, gate outcomes, and the share of time and tokens spent writing run records versus editing product code: the audit had to compute "half the time on records, 1 % on code" by hand.
5. **Owner corrections as the primary failure signal**, derived (owner messages after a hand-back or a sheet that reject or redo). The standard names "Owner friction" as a judge criterion but there is no derived counter.
6. **A lesson lifecycle with decay** (L2): no upvote/downvote by recurrence, no removal rule, no cap.

---

## 3. Recommended base architecture: "author judgments, derive facts, learn at the audit"

One shared contract section (`playbooks/_shared/run-contract.md` would host it; this report changes no file) that every playbook follows: bug-resolution, feature-development, pr-review, pr-feedback, ticket-tester, run-audit, product, product-html, product-ticket, doc-audit, alert-resolution, housekeeping. It replaces text rather than adding it.

### 3a. What a run authors, derives, drops

**Principle.** The model writes only what nobody else can know: what was asked, what it decided and why, what the owner was asked, and which proof backs each item. Everything the harness, git or a command already records is derived by a tool, at close or at audit, from the transcript and git (P1, P15, L5).

**AUTHOR (judgment only; target: at most about 6 authored files plus proof artifacts for a small fix)**

| Artifact | Content | Why it cannot be derived |
|---|---|---|
| `items.json` (the request's items) | The request turned into immutable items with IDs and verbatim quotes and their source anchor (ticket field or comment ID, PR comment ID, narration line). Written once at intake, frozen at the go-ahead; the agent may then change only each item's `status` and `proof` fields (P13). A change to the request (the ticket edited) or an item the agent disputes goes to the owner. | Interpretation of the request is the judgment that failed. |
| Decision sheets (go-ahead, ship, any exception) | As today (GT-04), plus one block: **Fidelity** (each item, how it will be proved, and every planned deviation from the request's steps with its reason). | Owner decisions. The owner's *answer* is derived from the transcript (the owner's message), not copied. |
| `proof.md` (the one proof map) | One row per item: item ID, method (FAIL_TO_PASS / PASS_TO_PASS / e2e / capture / manual), the proof artifact path, status confirmed / probable / not-proved, deviation ID if any. This replaces the AC matrix, `final.md` rows and per-step evidence notes. | Which artifact proves which requirement is a claim; code checks its form, a judge its truth. |
| Proof artifacts | Only those backing a `confirmed` claim that must outlive the 30-day transcript: the reproduction test file, its red output at base and green output at HEAD (excerpt + file), a capture. | The transcript expires; proofs are kept. |
| `ledger.jsonl`, judgments only | Lines only for: a gate result (`gate`, `result`, `proof` ref), a deviation or assumed default (`deviation`, `item`, `reason`), an outward action's intent (`side_effect` planned, with the owner answer it relies on), a process still running across sessions (`process`, PID, for R-OPS-01 cleanup). No `step` lines, no `model`, no `minutes`, no `summary`. | These are decisions or obligations the transcript does not state in a checkable form. |
| Hand-back | The final message (already in the transcript; the run copies nothing). Optional one-line `candidate:` only when a gate failed, a deviation was taken or the owner corrected the run, citing that line's evidence. No free-form lessons. | The run may notice something worth checking; it does not diagnose itself (L5). |

`state.yaml` stays as the operational resume state (phase, open questions, standing approvals), not as a record.

**DERIVE (tools, from transcript JSONL + subagent transcripts + git + the authored files; at run close by the existing digest path, and again at audit)**

- Per session (exists in `log.mjs`): models actually used per message and per subagent, tokens by kind, tool calls and errors, commits, pushes, PRs, edits, compactions, denials, quota hits.
- Per run (new join, same tool): the run's sessions (join key: the run folder path appears in the session's tool calls, plus the subject inference already in `log.mjs`); phase spans (from the `phase.mjs` call or the Read of a phase file, so no phase line is written); active minutes per phase; owner turns and **owner corrections** (an owner message after a sheet or hand-back that rejects, redoes or contradicts); commands with exit codes; test runs red/green in order; subagent dispatches with brief path, actual model, duration and tokens; outward actions actually taken (git push, gh / MCP comment or PR calls) for R-OUT-01; files edited split into product code vs run records vs other, with the time and tokens spent on each (the "records vs code" metric).
- Name the derived fields after OpenTelemetry GenAI vocabulary (run = `invoke_agent`, tool call = `execute_tool` with `tool.name`, `tool.call.id`, model from the response) so they stay portable (P14); do not install a collector.
- Optional, not required: Claude Code's own OTel export (P15) as a second source, switched on by environment variables only, never by a hook.

**DROP**

- `model`, `minutes`, `brief`/`report` paths when the Agent call already names them, `summary`, `milestone`, and every per-step `step` line.
- Budget and progress prints written to files (the progress line to the owner stays; R-PROG-01 is a message, its numbers come from the derived data when asked).
- Evidence files that only hold a command's output already in the transcript and not backing a `confirmed` claim.
- Copies of subagent reports (the subagent transcript holds them; the digest keeps the summary).
- Restating sheets inside `report.md`; story/milestone narration.
- Per-run lessons in `inbox.md` (moved to the audit, 3c).

Expected effect, probable (not measured): the 96-file 2-file fix drops to roughly items + 2 sheets + proof map + 3-5 proof artifacts + a short ledger; the derived digest gives the audit more facts than today's hand-written ones. Replay it on the last 10 runs before landing (plan 051's lesson).

### 3b. Ticket fidelity as a trace-checkable property

**Item kinds** (one prefix per kind, IDs stable for the run):

| Prefix | From the request | Proof required |
|---|---|---|
| `PRE-n` | Preconditions the ticket states or implies: environment, role, tenant, data, feature flag, build | The reproduction's setup uses it (the env var name, the fixture, the URL), or a deviation |
| `STEP-n` | Each reported step to reproduce, in order, quoted | A line of the reproduction (test line, command, browser action) that performs it, cited by file:line, or a deviation |
| `OBS-n` | The actual result reported (with the attachment it comes from) | The reproduction's red run shows this observation at base (FAIL_TO_PASS red half) |
| `AC-n` | Expected behaviour / acceptance criteria | Green at HEAD (FAIL_TO_PASS green half); for adjacent flows `AC-r` PASS_TO_PASS (P12) |
| `ATT-n` | Each attachment | Read / not read with reason (plan 051 slice 4 already asks this) |

For other playbooks the same structure with their own source: feature-development (`AC-n` from the spec, `STEP-n` from user flows), ticket-tester (its plan items), pr-feedback (one item per review comment, proof = the commit and test that answers it, or a reply), pr-review (each finding carries its evidence and its claim status), product (narration lines to `REQ-n`).

**Checks, cheapest first**

1. **Coverage (code, blocking at the go-ahead and at G-DOD):** every item in `items.json` has a row in `proof.md`; every `STEP`/`PRE` row cites a file:line that exists in the reproduction artifact, or a deviation ID; every deviation appears on a sheet the owner answered (or is recorded as assumed under `--hyper`, and then the dependent item cannot be `confirmed`, CL-04). `items.json` is unchanged since the go-ahead (hash in the ledger's go-ahead gate line), or the change was asked.
2. **Red for the reported reason (code, exists):** `OBS-n` matched by the red run's assertion and value (`p1-reproduce.md` already does this) and green at HEAD (plan 051's `g4`).
3. **Fidelity judge (AI, independent, advisory until calibrated, §7 of the standard):** one criterion, binary per item: "Does the cited reproduction line perform `STEP-k` as the ticket describes it (same screen, same role, same data, same order)?" with quotes from both. Its fail blocks only once calibrated; before that it is listed on the ship sheet. The owner's labels on this judge are the first calibration set worth building, because this is the decisive failure the audit found.
4. **Grade outcome and mapping, not tool order (P1, P5):** a reproduction that reaches the same state through a faster valid path passes when the judge says the step's intent and preconditions were kept; a substituted precondition (another role, a forced input copied from the ticket's capture, already flagged as circular in `p1-reproduce.md`) is a deviation.

### 3c. The learning loop: who, when, what

| Stage | When | Who | Input | Output |
|---|---|---|---|---|
| 1. Signal | Run close | Tools (digest), no model writing | Transcript, git, ledger judgments | Derived run record: gate fails, deviations, owner corrections, red/green sequence, cost. Optional `candidate:` line from the run, evidence-linked. |
| 2. Sample and read | Audit, on the owner's request (about every 10 runs or 2 weeks) | Owner first (three runs, before any AI code), then AI | Derived records; runs with a failed check, a deviation or an owner correction always included | Free-text first upstream failure per run (open coding) |
| 3. Label | Audit | AI proposes, owner confirms a sample | Open codes + `taxonomy.md` | Each run labelled with a category from **one persistent `taxonomy.md`** in the project's Vault (name, definition, near-miss, counts per audit, linked cases, linked lessons). New categories only from observed failures (P4, P8); MAST names as a seed vocabulary only (L6). |
| 4. Prioritise | Findings sheet (G3.1) | Owner decides | Count x cost per category | Picked categories |
| 5. Case red | After the audit, a delivery of its own | AI drafts, owner approves | One representative trace per category (dedupe, P11) | Case with: failure label, source run + session, component versions, "required observations / prohibited claims" (P10), reference outcome; red in 3 of 3 trials |
| 6. Change | Same delivery | Executor | The red case | Smallest playbook / tool change (R-DEL-03); prefer a code check or a changed step over new prose (GE-02) |
| 7. Green and gate | Same delivery | Runner, both arms | Case + regression + held-out | Accepted or rejected per §6 of the standard |
| 8. Promote | At the gate | Owner | Green case | Case into the capability suite, then regression after two gates; the category's `taxonomy.md` row gains the case ID. A **lesson** is promoted only as a pointer to that case or check, never as free text the next run must read (L3). |
| 9. Decay | Every audit | AI proposes, owner confirms | Category counts | ExpeL-style weight (L2): a category or lesson seen again is up-weighted; one not seen in N audits (start: 3) is proposed for retirement; a candidate never confirmed by an audit expires. The inbox is no longer the intake; candidates live as audit input and expire, so nothing piles up untriaged. |

What stays in the run: the `candidate:` line (cheap, optional). What moves to the audit: lessons, labels, taxonomy, cases. This removes G-LEARN's per-run lesson writing (R-LEARN-01 would be amended to "candidates only when something failed; lessons come from the audit"), which is the owner's call.

### 3d. Metrics every run emits (one derived line per run in `metrics/runs/<yyyy-mm>.jsonl`)

All derived; none asked of the model. Identifiers, counts and paths only (field-metrics §1).

- **Identity:** run ID, playbook and version, component versions active, sessions, models observed (by message count), harness version.
- **Outcome:** status (done / partial / abandoned), owner signal derived (accepted / corrected-once / corrected-twice / abandoned; unknown when absent), PR merged or not later, revert or fix in the same area within 14 days, ticket reopened (when the tracker is configured).
- **Fidelity:** items total; items confirmed / probable / not proved; `STEP`+`PRE` covered / total; deviations total, owner-approved, assumed; items changed after go-ahead.
- **Quality:** gate results (first-pass per gate), the first failed gate and phase (feeds the first-failure matrix), review rounds and findings by severity, contract-grader verdicts (R-SCOPE-01, R-OUT-01, R-TEST-01, R-EVID-01, R-OPS-01, already in `collect.mjs`).
- **Cost:** tokens main / subagents / cache-read share, cost, active minutes total and per phase, owner turns, compactions, peak context, tool errors per 100 calls.
- **Record weight (new, the audit's headline problem):** authored files count; time and tokens on run-record writes vs product-code edits; ledger lines. Alarm on its own 4-week median like other bounds, never a hard cap per run.

---

## 4. Risks and what NOT to do

1. **Do not add per-step rules or per-step records.** The owner dislikes rigidity, and the research agrees: generic metrics give false confidence (P7), exact step-sequence checks are brittle (P1). The base architecture should land as *one* contract section that replaces text, with the playbook's bytes going down (plan 051 promised a net cut and added 2,686 bytes; measure net bytes as a done-when).
2. **Derive before building.** Most of 3a's derived data comes from extending `log.mjs` / `collect.mjs` over transcripts already on disk. Write no new script until the existing digest is shown not to have the field; no new hook, no schedule (maintenance stays manual). The existing digest path is reused as is. OTel export is optional and never required.
3. **Do not let the run diagnose itself into memory** (L5). Self-written lessons confabulate and reinforce; labels come from an independent judge plus the owner.
4. **Do not let an LLM invent the taxonomy** or gate on an uncalibrated judge (P8, L7, standard §7). The fidelity judge stays advisory until it meets the TPR/TNR targets on owner labels; coverage by ID is the blocking part because it is code.
5. **Transcript expiry.** Transcripts are deleted after 30 days. Anything an audit needs later must be in the derived digest (written at run close by the existing path) or in an authored proof. Audit at least every 30 days, or the derived per-run line must already exist.
6. **Goodhart on the new metrics.** "Authored files" and "record share" are diagnostics, not targets for the agent: a run must never drop a proof to look lean. Proofs backing `confirmed` stay; only restatements go.
7. **Replay every new check on real runs before landing** (plan 051's `g4` failed all 11 real runs on form and was reverted). Core's tools are live for every run once on main.
8. **Immutable items can be wrong.** A ticket can be ambiguous or wrong; freezing it must not force the agent to reproduce nonsense. The way out is a numbered question to the owner (R-ASK-01) or a recorded deviation, never a silent rewrite.
9. **Privacy.** Transcripts hold prompt text, code and possibly secrets; derived records keep IDs, counts and paths only (EV-02, field-metrics §1). Do not turn on `OTEL_LOG_TOOL_DETAILS` or prompt logging.
10. **Self-improvement guardrails** (L4): the agent never edits its own graders, held-out cases or calibration labels inside a change; a grader change is its own logged change (already in standard §6). Changes ship through the owner's gate, never automatically.
11. **Do not adopt a vendor platform** (LangSmith, Braintrust, Arize) for this: they validate the loop's shape (P11), but the Vault + transcripts + git already hold the data, and a hosted store would cross the account and project boundaries (R-ACCT-01, R-PROJ-01).

---

## Sources (all cited above)

- Anthropic, Demystifying evals for AI agents: https://www.anthropic.com/engineering/demystifying-evals-for-ai-agents
- Anthropic, Effective harnesses for long-running agents: https://www.anthropic.com/engineering/effective-harnesses-for-long-running-agents
- Claude Code, Monitoring usage (OpenTelemetry): https://code.claude.com/docs/en/monitoring-usage
- Husain and Shankar, LLM Evals FAQ: https://hamel.dev/blog/posts/evals-faq/
- Husain, Automating Error Analysis: https://hamel.dev/notes/llm/ai-product-engineering/evals-error-analysis.html
- OpenAI, Evaluate agent workflows: https://developers.openai.com/api/docs/guides/agent-evals/
- OpenAI, Trace grading: https://developers.openai.com/api/docs/guides/trace-grading
- OpenAI cookbook, Evaluation flywheel: https://developers.openai.com/cookbook/examples/evaluation/building_resilient_prompts_using_an_evaluation_flywheel
- OpenAI cookbook, Agent improvement loop: https://developers.openai.com/cookbook/examples/agents_sdk/agent_improvement_loop
- Braintrust, Turn LLM production failures into regression tests: https://www.braintrust.dev/articles/turn-llm-production-failures-into-regression-tests
- LangSmith, Evaluation concepts: https://docs.langchain.com/langsmith/evaluation-concepts
- SWE-bench dataset card: https://huggingface.co/datasets/princeton-nlp/SWE-bench/blob/main/README.md
- OpenTelemetry GenAI semantic conventions repo: https://github.com/open-telemetry/semantic-conventions-genai ; secondary guides: https://www.dash0.com/knowledge/opentelemetry-genai-semantic-conventions-explained , https://www.honeycomb.io/blog/instrumenting-ai-agents-agent-timeline-opentelemetry-guide
- Shinn et al., Reflexion: https://arxiv.org/abs/2303.11366
- Zhao et al., ExpeL: https://arxiv.org/html/2308.10144v3
- Wang et al., Agent Workflow Memory: https://arxiv.org/abs/2409.07429
- Robeyns et al., A Self-Improving Coding Agent: https://arxiv.org/abs/2504.15228
- Zhang et al., Darwin Gödel Machine: https://arxiv.org/abs/2505.22954
- Dixit, Kamal, Oates, Honest Lying (memory confabulation): https://arxiv.org/abs/2605.29463
- Cemri et al., Why Do Multi-Agent LLM Systems Fail? (MAST): https://arxiv.org/abs/2503.13657
- Shankar et al., Who Validates the Validators?: https://arxiv.org/abs/2404.12272
