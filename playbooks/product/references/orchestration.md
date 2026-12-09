# Orchestration standard

> Load this when you turn approved TRDs into a plan, run several agents on it, choose a model for a phase, or review a plan or its waves. Part of [product-docs](product-docs.md).

The plan is the one file that tells agents what to do, in what order, and which can run together. It is read by the orchestrator and the executors, never by reviewers of the design, and it is disposable: it is regenerated when reality moves. It restates no requirement and no design; it points to them.

## 1. Parallel writing is the exception

Reading, searching and reviewing parallelize well. Several agents writing to shared code usually do not: Anthropic finds most coding tasks have few truly parallel parts, Cognition keeps "writes single-threaded", Factory finds serial execution with targeted parallelism better. The 16-agent and hundreds-of-agents experiments worked only with a near-perfect automated check and work split by file or test. (confirmed; all cost and quality figures are vendor-reported, and no independent benchmark of parallel against serial builds of a PRD-sized product was found)

So the default is **serial with targeted parallelism**: run a wave in parallel only when §3 holds, and expect to pay 12 to 15 times the tokens of an ordinary session for multi-agent work (confirmed: Factory, Anthropic). The plan sheet shows the estimate.

Do not orchestrate work of size S ([R-DEL-05]): one executor, or the main thread.

## 2. The plan file

`docs/product/plans/PLAN-NNN.yaml`, one per TRD; `PLAN-000` is the foundation, and every other plan names it in `after`. YAML, because a model rewrites structured data less than prose, and agents may edit only `status` and `evidence`. (confirmed: Anthropic's harness keeps its feature list in JSON for this reason)

```yaml
plan: PLAN-003
trd: TRD-003
after: [PLAN-000]                       # plans that must be finished before this plan's waves are derived
frozen: []                              # contract paths the foundation froze; changing one replans
tasks:
  - id: T01
    title: Create the invoice contract types
    satisfies: [REQ-003.1, REQ-003.2]   # traceability; every REQ of the phase appears, every task has one
    phase: skeleton
    depends_on: []
    owns: [src/billing/contract/**]     # the only paths this task may edit
    context: [prds/PRD-003-billing/02-invoice.md, prds/PRD-003-billing/README.md, trds/TRD-003-billing/01-contract.md, adr-004]   # at most 5 references; the executor loads only these
    acceptance: ["<acceptance command for the owned glob>"]
    tier: balanced                      # balanced = eos-executor | deep (reason) = eos-investigator
    status: pending                     # pending | in_progress | blocked | done | failed
    evidence: null                      # commit, test summary, review verdict
log: []                                 # one line per wave end: done, left, next, open decisions
```

- **Waves and parallelism are derived, never stored.** A task joins a wave when its `depends_on` are `done`; two tasks share a wave only when their `owns` are disjoint. (confirmed: Spec Kit's `[P]` definition; Claude Code agent teams: each teammate owns different files)
- A task's `context` names the file that holds its rows, plus the PRD README; never a folder.
- **Coverage check** (read-only, before the sheet): every `REQ` of the phase has at least one task, every task has at least one `REQ`, no `owns` overlap inside a wave, every `acceptance` is a runnable command. A gap is fixed or asked, never dispatched.
- Only the orchestrator sets `status`, and only on evidence; an executor's "done" is a claim until the check ran. (stale status was a documented failure)

## 3. Shape of a run

1. **Foundation first (`PLAN-000`, serial).** Create the real contract files and conventions the TRDs name, review them with an `eos-reviewer`, freeze them. A change to a frozen contract stops the wave and replans.
2. **Waves of vertical slices.** Each task: failing test first ([R-TEST-01]), the smallest change, the acceptance command, one commit, evidence recorded. Each executor works in its own worktree.
3. **Width.** At most 3 executors at once, unless the project's `overrides:` of [R-AGT-01] sets another width for its machine; human review is the real ceiling. The owner's yes on the plan sheet is the yes for each wave of it ([R-SCOPE-01]): tasks with disjoint `owns` and finished `depends_on`, each in its own worktree, on the model tier the plan names. (confirmed: Anthropic and Claude Code docs recommend 3 to 5 teammates)
4. **Verify per wave, independently.** A reviewer in a fresh context, on a different tier from the executor, reads the combined diff against the `REQ` rows, the contracts and `shared/review-standards.md`, and skips style the linter enforces. Agents grade their own work too kindly and judges favor their own output. (confirmed: Anthropic harness research; Panickssery et al.) End-to-end checks run at slice end.
5. **Wave end.** The orchestrator sets statuses from evidence, appends one `log` line, reads the touched `REQ` rows against the diff (drift), and stops at the end of each slice ([R-DEL-02]).
6. **Replan after the first slice.** Scopes found by doing the work differ from the first guess (Shape Up). A plan regenerated is cheaper than a plan patched.

## 4. Models by phase

| Phase | Agent type (tier, [R-AGT-03]) |
|---|---|
| Plan generation and replan; a task escalated for reasoning | `eos-investigator` (deep), in a fresh context |
| Final review of a wave or a foundation | `eos-reviewer` (deep), in a fresh context |
| Implement a task whose acceptance check is written; search, summarize logs, run tests and report, mechanical edits | `eos-executor` (balanced) |
| Orchestrator main thread | the skill's `eos-main-tier`; reasoning that is not drafting goes to subagents ([R-AGT-02]) |

The evidence: an Opus lead with Sonnet workers beat a single Opus (Anthropic, +90.2 % on an internal evaluation); `opusplan` and Aider's architect/editor split the same way; a Sonnet executor with an Opus advisor gained 2.7 points on SWE-bench Multilingual at 11.9 % lower cost per task. (confirmed; vendor-reported.) Routing by role, not by model name: rankings change per release, so a task's `tier` is a default the evals can change ([R-AGT-03]).

**Escalate to an `eos-investigator`** (deep; probable: no source states it as a rule) when: a task fails its acceptance check twice; an ambiguity or a conflict between `REQ` rows appears; a frozen contract would change; the task touches security, authentication or data writes; or a task needs more than one owned area. Escalating means a fresh context, not more turns in the same one.

## 5. Brief, return and stop

- **Brief** ([R-AGT-02]): goal, the `REQ` it satisfies, acceptance command, done condition, at most 5 paths; the executor does not inherit the conversation.
- **Return**: [R-AGT-02], each fact labelled ([R-EVID-01]).
- **Stop** when: a task has failed twice, a contract change is needed, the wave passes 1.5 times its estimate ([R-DEL-02]), or a blocker needs the owner ([R-ASK-01]).
- **Handoff**: the plan and its `log` are enough to resume in a fresh session; suggest one when [R-CTX-01] calls for it.

## 6. Failure modes

| Failure | Mitigation |
|---|---|
| Conflicting implicit decisions between workers | Contracts frozen first; one writer per area |
| Merge conflicts, overwritten files | Disjoint `owns`, worktree per executor, integration at wave end |
| Premature "done" | Acceptance command and independent reviewer; status from evidence |
| Context pollution | Small briefs, 5 references, files instead of pasted documents |
| Divergence from the spec | Review against `REQ`; drift read at wave end |
| Runaway cost | Estimate on the sheet, stop at 1.5 times, width 3 |
| Over-orchestration | Size S runs without a plan; retest each harness piece as models improve |
