# Agents and multi-agent architecture

> Load this when you decide whether to spawn a subagent, write an agent profile, design a handoff, or consider parallelism or an orchestrator. Evidence (archived): [context-engineering-and-orchestration.md](../archive/research/context-engineering-and-orchestration.md), [playbooks-and-workflows.md](../archive/research/playbooks-and-workflows.md).

## 1. Default: one agent, one playbook
A single session running a playbook, loading skills per step, is the default for every delivery. Multi-agent systems cost roughly an order of magnitude more tokens than a single chat, and shared-file coding work splits badly across agents because decisions made in one context are invisible to the other. A subagent must buy something specific.

## 2. When a subagent is justified
| Reason | Example | Why it pays |
|---|---|---|
| **Independence** | Code review, acceptance verification, refuting a finding | A fresh context is not anchored on the author's reasoning; a different model ("rent the intelligence") adds diversity. |
| **Isolation of noisy reading** | Research, transcript analysis, large log or repo exploration | Thousands of tokens of reading return as ≤15 lines plus files; the parent context stays lean. |
| **True parallelism** | Several independent research questions; reviews of several PRs; independent slices in separate worktrees (≤2 at once) | No shared files or decisions between the units; each result is checkable alone. |
| **Restricted permissions** | Security review with read-only tools; scanners without network | Least privilege for untrusted or risky work. |
| **Long phase** | A reproduction loop, an e2e spec being written | Only past about 10 calls or 20k of output, against the cold start of [EFF-24](../standards/playbook-authoring/efficiency.md). |

Not justified: splitting instructions (use skills), adding a persona, sequential steps that fit one context, parallel edits to the same files.

**Delegation is not the cure for a long context by itself.** Replaying three full bug runs through their ship sheet (ranges for a cold-start penalty of 0 to 30 %): moving fix and verification to general-purpose subagents gave −4 to +11 % tokens and −2 to +8 % cost; with restricted types and a ceiling, −27 to −22 % tokens and −14 to −9 % cost. Compacting at 200k gave −25 % tokens, −3 % cost and no change in wall time. Model waits were 16 to 33 % of a run's time, so neither buys much speed; that comes from what the run waits for ([EFF-26](../standards/playbook-authoring/efficiency.md)). That replay kept every phase on one model. Since 2026-11-10 bug-resolution hands its fix, the review fixes and the final checks to one executor on the balanced tier, continued between rounds, with the investigation and the review kept deep: on the runs of 2026-11-09, 97 % of the cost was the deep tier and the main thread re-read 250k to 330k on each call of those phases. The expected gain is the tier and the short context together, not the delegation alone; it is a pilot, kept when three runs beat that day's baseline ([EFF-34](../standards/playbook-authoring/efficiency.md)).

**What the harness already does, so no playbook rebuilds it:** a subagent's return to the main thread is its last message only (25 dispatches on 2026-11-09 averaged about 270 tokens), a tool output over about 30 KB is saved to a file with a 2 KB preview, the context compacts itself near its window, and a background subagent's end is notified, never polled. What the main thread re-reads is the leak: the records a report names, and process files again after each compaction.

## 3. MVP roster
| Agent | Purpose | Model tier | Tools | Loads |
|---|---|---|---|---|
| `researcher` | Heavy reading and synthesis; writes a file, returns a summary. Until it is built, the harness's built-in read-only explorer stands in | balanced | read, web, shell (read-only) | none or one research skill |
| `reviewer` | Independent review of a diff through the lenses it is given; returns findings. The main session runs the `code-review` playbook, dispatches the reviewer, and dispatches the refutation pass separately | deep (or a different vendor) | read, shell (read-only), git | `review-findings` skill + the lens references named in the brief |
| `verifier` *(added when a playbook step needs it)* | Acceptance-criteria and UI verification with evidence | balanced | read, browser, shell | `ac-verification`, `e2e-reproduction` |
| `security-reviewer` *(added in the security phase)* | Security lens and scanner runs, read-only | deep | read, scanners | security skills ([../designs/INDEX.md](../designs/INDEX.md)) |

Installed today: [`eos-executor`](../../agents/eos-executor.md) (a noisy phase from a brief; the balanced tier, Sonnet), [`eos-investigator`](../../agents/eos-investigator.md) (a phase that reasons from ambiguity and writes; the deep tier, Opus) and [`eos-reviewer`](../../agents/eos-reviewer.md) (read-only review, which is the `reviewer` role above; the deep tier). The type sets the model, and a dispatch never passes one: a different tier is a different type ([R-AGT-03](../../rules/index.md)); the cockpit's ALR-TIER alert names a subagent, or a playbook's main thread, that ran off its tier, and never blocks. A playbook's main thread takes the model the session was launched with: a skill's `model:` frontmatter sets only the skill's own turn, and the next owner turn returns to the session's model (measured 2026-12-10, plan 081 F1), so the balanced tier for a playbook session is chosen at launch. Their short tool lists are the point ([EFF-24](../standards/playbook-authoring/efficiency.md)); the executor and the investigator also hold `Skill`, so a skill the brief names (a repository's test, e2e or workspace skill) runs inside them instead of sending the phase to `general-purpose`. A step that needs a connector they lack runs it in the main thread and hands over the result; a phase built around such a step keeps `general-purpose`, says why, and passes the model of its tier (`ticket-tester`'s plan reads the tracker and the design through connectors).

Usage decides what survives (Vault os-plan/research/historical-pattern-analysis.md §8): the PR reviewer (52 dispatches in 24 sessions) and the restricted project's domain-safety reviewer (25 in 15) become the `reviewer` role with project lenses; `finding-validator` becomes the refutation step of `review-findings`; the `my-*` and pipeline agents (≈0–1 sessions each in 210) are retired, not migrated. Project-specific variants are project overlays, never new roles.

## 4. Agent profile format (harness-neutral, `agents/<name>.md`)
```yaml
---
name: reviewer
description: Use to review a diff independently of its author. Not for writing fixes.
model_tier: deep            # fast | balanced | deep → mapped per harness by the adapter
tools: [read, shell-readonly, git]
isolation: none             # none | worktree
budget: { max_turns: 60 }
metadata:                   # same eos-* keys as skills (strings)
  eos-version: "0.1.0"
  eos-maturity: "draft"
  eos-requires: "skill:review-findings"
  eos-owner: "owner"
---
```
A `draft` agent profile follows R2-D9 ([../decisions/ADR-0012-plan-decisions.md](../decisions/ADR-0012-plan-decisions.md)): it is emitted with a description that starts "Draft — spawn only when a step names it", and no routing line or playbook step that runs unattended names it.

Body (≤ 60 lines): role, input contract, return contract, stop condition, and the agent-memory line ("first search the active scopes for entries tagged `agent:reviewer`"). No domain knowledge: that lives in the skills it loads. The adapter emits `.claude/agents/*.md` ([adapters.md](adapters.md)). Until a second harness needs that adapter, `agents/eos-*.md` carry the harness's own fields (`tools`, `maxTurns`) plus `eos-version`, and `tools/hooks/install-playbooks.mjs` copies the committed files beside the skills folder.

## 5. Handoff contract
Every spawn follows R-AGT-01…03 ([../../rules/index.md](../../rules/index.md)) and adds the **budget**. Anything larger than the return goes to a file in the run folder. A subagent that must return with work left (R-AGT-02) hands over through a state file; what it holds is in the agent's own file ([`agents/`](../../agents/)), and a return without the agent's closing line (`report: done`, `review: done`) was cut by `maxTurns` ([`resume.md`](../../playbooks/_shared/resume.md)).

## 6. State, traceability and loops
- **State through files only.** Subagents read the run folder and write their own result files; they never write shared knowledge; the parent integrates and runs the learning gate.
- **Called playbooks run in the main session.** `bug-resolution` calls `code-review` in the main session; `code-review` dispatches the `reviewer` and, separately, the refutation pass (both depth 1). A subagent may run a whole playbook (*embedded mode*: one result file in the caller's run folder, no run state, no human gate) only when that playbook dispatches nothing itself.
- **Trace.** Each spawn is logged in the run state: goal, agent, model, duration, tokens, result path.
- **Loop limits.** Depth 1 (subagents do not spawn subagents); R-REV-01 for review rounds; R-TEST-03 for repeated failures; R-AGT-02 for stuck agents.
- **Cost.** Model tier per role (R-AGT-03); budgets per spawn; returns kept small.

## 7. Orchestrators and executable workflows
No general orchestrator in the MVP: the playbook running in the main session is the orchestrator. The history is explicit: heavy orchestrated pipelines (prd-flow, the `my-ticket` graph, the pipeline agents) were built, measured as slow, and abandoned or frozen, while the owner kept typing the bug and verification loops by hand. An executable workflow may be added inside a playbook's `workflows/` folder only when the playbook is `validated` **and** a measured trigger fires: a phase that repeatedly fans out ≥ 3 independent units where manual dispatch overhead or inconsistency shows in field data, **and** the workflow beats the plain playbook on wall time and tokens in a replay comparison.

## 8. Progress contract for long runs
"What is left?" pings and "why is it so slow?" recur in the history. R-PROG-01 makes every run longer than one slice report done / left / ETA / spend at every gate and slice end; the line format is defined once in [../standards/playbook-authoring/gates-and-evidence.md](../standards/playbook-authoring/gates-and-evidence.md), and `eos spend` supplies the spend figure from the session transcript.
