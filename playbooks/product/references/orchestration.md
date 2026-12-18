# Orchestration standard

> Load this when you turn approved TRDs into a plan, run several agents on it, choose an agent type for a phase, or review a plan or its waves. Part of [product-docs](product-docs.md).

The plan is the one file that tells agents what to do, in what order, and which can run together. It is read by the orchestrator and the executors, never by reviewers of the design, and it is disposable: it is regenerated when reality moves. It restates no requirement and no design; it points to them.

## 1. Parallel writing is the exception

Reading, searching and reviewing parallelize well. Several agents writing to shared code usually do not: most coding tasks have few truly parallel parts, writes are best kept single-threaded, and serial execution with targeted parallelism does better. The 16-agent and hundreds-of-agents experiments worked only with a near-perfect automated check and work split by file or test. (confirmed, plan 053 research; sources in `product-docs.md` Evidence; all cost and quality figures are vendor-reported, and no independent benchmark of parallel against serial builds of a PRD-sized product was found)

So the default is **serial with targeted parallelism**: run a wave in parallel only when §3 holds, and expect to pay 12 to 15 times the tokens of an ordinary session for multi-agent work (confirmed, plan 053 research; vendor-reported). The plan sheet shows the estimate. Work of size S takes no plan (`build.md` §1).

## 2. The plan file

`docs/product/plans/PLAN-NNN.yaml`, one per TRD; `PLAN-000` is the foundation, and every other plan names it in `after`. YAML, because a model rewrites structured data less than prose, and agents may edit only `status` and `evidence`. (confirmed, plan 053 research: a long-running harness keeps its feature list in JSON for this reason)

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
    evidence: null                      # commit and SHA, test summary, review verdict
log: []                                 # one line per wave end: done, left, next, open decisions
```

- **Waves and parallelism are derived, never stored.** A task joins a wave when its `depends_on` are `done`; two tasks share a wave only when their `owns` are disjoint. (confirmed, plan 053 research: a spec toolkit's parallel-task marker; agent-team guidance: each agent owns different files)
- A task's `context` names the file that holds its rows, plus the PRD README; never a folder.
- **Coverage check** (read-only, before the sheet): every `REQ` of the phase has at least one task, every task has at least one `REQ`, no `owns` overlap inside a wave, every `acceptance` is a runnable command. A gap is fixed or asked, never dispatched.
- Only the orchestrator sets `status`, on the evidence SKILL.md Hard limits require. (stale status was a documented failure)

## 3. Shape of a run

1. **Foundation first (`PLAN-000`, serial).** Create the real contract files and conventions the TRDs name, review them, freeze them. A change to a frozen contract stops the wave and replans.
2. **Waves of vertical slices.** Each task: a test that fails without the change ([R-TEST-01]), the smallest change, the acceptance command, one commit, evidence recorded. Tasks written in parallel each work in their own worktree.
3. **Width.** As [R-AGT-01] sets it; human review is the real ceiling. The owner's yes on the plan sheet is the yes for each wave of it (`rules/index.md`, R-AGT-01). (confirmed: vendor documentation recommends 3 to 5 parallel agents)
4. **Verify the combined diff of the waves, independently, once.** A reviewer in a fresh context, on a different tier from the executor, reads the combined diff against the `REQ` rows, the contracts and `shared/review-standards.md`, and skips style the linter enforces, because agents grade their own work too kindly and judges favor their own output (confirmed, plan 053 research: harness research; Panickssery et al.). The proof bars and one review of the combined diff run at slice end (`build.md` §4).
5. **Wave end.** The orchestrator sets statuses from evidence, appends one `log` line, reads the touched `REQ` rows against the diff (drift), and stops at the end of each slice ([R-DEL-02]).
6. **Replan after the first slice.** Scopes found by doing the work differ from the first guess (Shape Up). A plan regenerated is cheaper than a plan patched.

## 4. Agent types, escalation and stops

When you dispatch (whether to is yours, `shared/delivery-contract.md` §4), the default agent types by role, because a reasoning role gains most from the deeper tier and a mechanical one loses nothing on the balanced tier; a task's `tier` is a default the evals can change ([R-AGT-03]).

| Phase | Agent type (tier) |
|---|---|
| Plan generation and replan (optional: the main thread writes a small plan); a task escalated for reasoning | `eos-investigator` (deep), in a fresh context |
| Review of the foundation or the combined diff | `eos-reviewer` (deep), in a fresh context |
| Implement a task whose acceptance check is written; search, summarize logs, run tests and report, mechanical edits | `eos-executor` (balanced) |
| Orchestrator main thread | the skill's `eos-main-tier` |

The evidence: a lead on the deep tier with workers on a lighter one beat a single deep agent on vendor-reported evaluations, at lower cost per task (confirmed; vendor-reported; the sources are in the plan 053 research). Routing is by role, not by model name, because rankings change per release.

**Stop the wave** when: a task fails its acceptance check twice; an ambiguity or a conflict between `REQ` rows appears; a frozen contract would change; the task touches security, authentication or data writes; a task needs more than one owned area; the wave passes its budget where `docs/standards/working-defaults.md` §1 makes that a stop; or a blocker needs the owner ([R-ASK-01]). Then rerun the task as an `eos-investigator` in a fresh context (a second failed acceptance, an ambiguity or a conflict between rows; probable: no source states it as a rule), replan with the planner (the others), or ask the owner with a recommendation when the decision is theirs. Escalating means a fresh context, not more turns in the same one.

## 5. Brief, return and handoff

- **Brief**: `assets/task-brief.md`, within [R-AGT-02]; the executor does not inherit the conversation.
- **Return**: [R-AGT-02], each fact labelled ([R-EVID-01]).
- **Handoff**: the plan and its `log` are enough to resume in a fresh session ([R-CTX-01]).

## 6. Failure modes

| Failure | Mitigation |
|---|---|
| Conflicting implicit decisions between workers | Contracts frozen first; one writer per area |
| Merge conflicts, overwritten files | Disjoint `owns`, worktree per executor, integration at wave end |
| Premature "done" | Acceptance command and independent reviewer; status from evidence |
| Context pollution | Small briefs, 5 references, files instead of pasted documents |
| Divergence from the spec | Review against `REQ`; drift read at wave end |
| Runaway cost | Estimate on the sheet, the stops of §4, the width of §3 |
| Over-orchestration | No plan for size S (§1); retest each harness piece as models improve |
