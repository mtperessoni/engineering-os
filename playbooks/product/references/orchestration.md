# Orchestration standard

> Load this when you turn approved TRDs into a plan, run several agents on it, choose an agent type for a phase, or review a plan or its waves. Part of [product-docs](product-docs.md).

The plan is the one file that tells agents what to do, in what order, and which can run together. It is read by the orchestrator and the executors, never by reviewers of the design, and it is disposable: it is regenerated when reality moves. It restates no requirement and no design; it points to them.

## 1. Parallel writing is the exception

Writes are serial by default; tasks run in parallel only when their `owns` are disjoint (§2) and the time is worth the cost: multi-agent work takes about 12 to 15 times the tokens of an ordinary session (plan 053, vendor-reported), and the plan sheet says so. Work of size S takes no plan (`build.md` §1).

## 2. The plan file

`docs/product/plans/PLAN-NNN.yaml`, one per TRD; `PLAN-000` is the foundation, and every other plan names it in `after`. After the sheet's yes only `status`, `evidence` and `log` change, and `frozen`, once, at the foundation; only the orchestrator writes them; anything else is a replan.

The fields and their meaning: `assets/plan.yaml`.

- **Waves and parallelism are derived, never stored.** A task joins a wave when its `depends_on` are `done`; two tasks share a wave only when their `owns` are disjoint.
- A task's `context` names the file that holds its rows, plus the PRD README; never a folder.
- **Coverage check** (read-only, before the sheet): every `REQ` of the phase has at least one task, every task has at least one `REQ`, no `owns` overlap inside a wave, every `acceptance` is a runnable command. A gap is fixed or asked, never dispatched.
- Only the orchestrator sets `status`, on the evidence SKILL.md Hard limits require.

## 3. Shape of a run

1. **Foundation first (`PLAN-000`, serial).** Create the real contract files and conventions the TRDs name, review them, freeze them. A change to a frozen contract stops the wave and replans.
2. **Waves of vertical slices**, each task to its brief (`assets/task-brief.md`).
3. **Width.** As [R-AGT-01] sets it. The owner's yes on the plan sheet is the yes for each wave of it (`rules/index.md`, R-AGT-01).
4. **One independent review of the combined diff of the waves**, by a fresh agent, at slice end (`build.md` §4).
5. **Wave end.** The orchestrator sets statuses from evidence, appends one `log` line, reads the touched `REQ` rows against the diff (drift), and stops at the end of each slice ([R-DEL-02]).
6. **Replan after the first slice.** A plan regenerated is cheaper than a plan patched.

## 4. Agent types, escalation and stops

Whether to dispatch is yours (`shared/delivery-contract.md` §4). A dispatched task runs on its `tier`: `balanced` is `eos-executor`, `deep` is `eos-investigator` (a plan, or a task that reasons from ambiguity); a review is an `eos-reviewer` ([R-AGT-03]).

**Stop the wave** when: a task fails its acceptance check twice; an ambiguity or a conflict between `REQ` rows appears; a frozen contract would change; the task touches security, authentication or data writes; a task needs more than one owned area; or a blocker needs the owner ([R-ASK-01]). A second failed acceptance after a named change goes to the owner with what was tried (`shared/delivery-contract.md` §3). A frozen contract that must change, or a task that needs another owned area, is a replan. A decision only the owner can give is asked with a recommendation.

## 5. Brief, return and handoff

- **Brief**: `assets/task-brief.md`, within [R-AGT-02]; the executor does not inherit the conversation.
- **Return**: [R-AGT-02], each fact labelled ([R-EVID-01]).
- **Handoff**: the plan and its `log` are enough to resume in a fresh session ([R-CTX-01]).
