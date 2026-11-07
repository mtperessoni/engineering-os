# Exceptions, resume, escalation and loop limits

> Load this when you add an exception, a resume path, a handoff, an escalation or a loop limit, or when a run went off the happy path. Gate types and evidence are in [gates-and-evidence.md](gates-and-evidence.md); step fields in [writing-steps.md](writing-steps.md). These formats are canonical; `skill:playbook-runtime` executes them ([README.md §6](README.md#6-the-runtime-protocol)). The owner's rules are cited by ID (`R-…`) from [rules/index.md](../../../rules/index.md) and never restated.

## 1. Decisions and routes

A decision block is a table `If | Then` whose rows are observable (evidence ID, run-state field, command result, owner answer), evaluated top to bottom, first match wins, with a mandatory last row `Otherwise` (BR-01, BR-02). A choice that cannot be made observable is a human gate with options (BR-05). Targets are `S…`, `G…`, `D…`, `P<n>`, `X…` or `END:<outcome>` (`done`, `partial`, `blocked`, `abandoned`; BR-03). Steps are skipped only by a declared route, chosen at `S0.2`, approved at `G-SCOPE` and recorded; every route passes `G-SCOPE`, `G-DOD` and `G-LEARN` (BR-06, BR-08). Sizes, slicing and the size-L plan come from R-DEL-01 and R-DEL-05 with `G-SLICE` between slices (BR-09). Parallel writing branches run in their own worktrees within R-AGT-01 and never share files (BR-10, BR-12).

## 4. Exceptions

Standard exceptions apply to every playbook. A playbook adds its own as `X<n>`, with an observable trigger, the evidence to record, the response and a resume step (BR-13); it may tighten a standard response, never loosen it.

| ID | Trigger (observable) | Response | Resume at | Escalates |
|---|---|---|---|---|
| `X-INFO` | An input the step needs is missing or ambiguous and no source is named | Ask once, batching the questions that block the same step (≤ 5, each with a proposed default). Never invent the value. Meanwhile run only steps independent of it | The step | Yes |
| `X-DEP` | A declared dependency is unavailable (skill, capability, external system) | Skill missing: stop; never improvise its method. Capability with a fallback: take it and downgrade dependent claims (CL-04). External system: record the error, retry once after a changed condition, then stop | Same step | When no fallback |
| `X-BLOCKED` | Progress needs an action outside the agent's permissions | Record what, from whom, since when; run independent steps only | Same step | Yes |
| `X-REPEAT` | A step or check fails the same way twice, or a loop limit is reached (§10) | Stop retrying; keep both attempts as evidence; report a gap | Owner's choice | Yes |
| `X-SCOPE` | Work is needed beyond the approved scope | Do not start it. Record it with an estimate and proposed slices; a defect gets the smallest fix as its own delivery | After the owner's yes | Yes |
| `X-BUDGET` | Elapsed minutes reach the R-DEL-02 stop point, or context reaches R-CTX-01 | R-DEL-02: stop and report with the progress line. R-CTX-01: write the Handoff block (§8), continue in a fresh session | Next step | R-DEL-02 |
| `X-CONFLICT` | Two canonical sources disagree, or the playbook's MAJOR differs from the run's | Apply [ssot.md §5](../../architecture/ssot.md#5-precedence-when-sources-disagree-at-runtime) and record it for the learning gate; version mismatch: §5 step 5b | Same step | When a gate, safety rule or version is involved |
| `X-SAFETY` | The next action would touch a safety net, destroy or rewrite data or history, push, open a PR or write to a tracker without an approval valid for it (GT-03), or change shared state outside the run's tree | Stop before the action; ask with the exact command and its effect | Same step | Always |
| `X-INTERRUPT` | The session ends, crashes or is compacted mid-step | Nothing; the next start resumes by §5 and enters the step by its `Re-entry` check | The interrupted step | No |

Every failure mode in `<playbook>/evals/failure-modes.md` maps to a step, a gate or an exception (BR-14).

## 5. Re-execution and resume

The runtime runs this at `S0.1` of every playbook and again after any compaction.

1. Derive the **subject key** from the request: ticket key, branch, or a slug.
2. Look in the Vault `projects/<project-id>/tickets/<subject-key>/runs/` for a `state.md` whose line 1 matches `# Run <run-id> · <playbook>@<version> · <subject-key>`.
3. **None:** create `projects/<project-id>/tickets/<subject-key>/runs/<playbook>-r<N>/state.md` from [templates/run-state.md.tmpl](templates/run-state.md.tmpl); status `active`; next `S0.2`.
4. **Found, `done` or `abandoned`:** new run with `previous: <run-id>`; do not read the old evidence (RS-02).
5. **Found, `active`, `waiting-human` or `blocked`:** resume.
   a. Read `state.md` only.
   b. Version: same MAJOR, continue and record it; different MAJOR, `X-CONFLICT` (finish on the old git tag, or follow an owner-approved migration note).
   c. Anchors, per `repos:` line: the branch exists and the recorded commit is an ancestor of HEAD. Later commits touching files that evidence depends on re-evaluate those gates first (EV-03). Not an ancestor: `X-CONFLICT`.
   d. `waiting-human`: repeat the open question exactly as recorded and stop.
   e. Otherwise load the phase file of `next:` and enter through its `Re-entry` check, or re-run if safely repeatable.
6. Trust the run state and git over recollection; a step done with valid evidence is never redone.

One run state per (playbook, subject key); line 1 is written once (RS-01). It lives in the Vault `projects/<project-id>/tickets/`, never in the project repo, except the size-L plan (`changes/NNN-<slug>/`) it links (RS-03). After a context checkpoint or compaction the run state overrides the summary; the owner's new instruction wins, and one that widens scope goes through `X-SCOPE`. Rollback touches only the run's own changes (RC-01); external effects are corrected by a new approved outward action (RC-02). Every loop is declared in Recovery with a limit no looser than §10 and a counter (RC-03).

## 8. Handoffs

- **Subagent:** the contract is R-AGT-02 ([agents-and-orchestration.md §5](../../architecture/agents-and-orchestration.md)). The brief goes to `subagents/<id>-brief.md` with the decisions already taken and constraints; the report to `subagents/<id>-report.md` (HO-01). The receiving step checks the done condition itself (HO-03). Subagents never spawn subagents and never write the run state (HO-04).
- **Next session:** the run state's Handoff block: resume at, do not redo, decisions not to revisit, open questions, at most five paths to read first. The new session starts at `S0.1`.
- **Another playbook:** only through a `Calls:` step, in the main session: the parent writes `next: S3.3 after <child>`, the child creates its own run state with `parent: <run-id>`, one playbook active at a time (HO-05). The child's `G-SCOPE` passes from the parent's record when the approved scope names the call (HO-06); the parent resumes when the child's `G-DOD` passed and the child's report becomes the step's evidence (HO-07). A playbook that dispatches nothing may run in a subagent in embedded mode ([agents-and-orchestration.md §6](../../architecture/agents-and-orchestration.md#6-state-traceability-and-loops)).

## 9. Escalation to the human

Escalate at every human gate, at `X-INFO`, `X-BLOCKED`, `X-REPEAT`, `X-SCOPE`, `X-SAFETY`, the R-DEL-02 stop point, `X-DEP` without a fallback, `X-CONFLICT` involving a gate, safety rule or version, and any loop limit.

```text
STOPPED at <step or gate> (<exception or limit>): <one line, what happened>
Evidence: <E-IDs with paths>
Progress: <the progress line (gates-and-evidence.md §3)>
Options:
  A) <action>: cost <minutes>, risk <one line>
  B) <action>: cost <minutes>, risk <one line>
Recommendation: <A or B>, because <one line>
Needed from you: <decision | information | action outside my permissions>
State: <run-state path> · resumes at <step>
```

After sending, set `waiting-human` and stop, except for independent steps (ES-01). Never continue on silence (ES-02). One escalation per stop (ES-03). Record the answer verbatim before acting (ES-04). An answer outside the options is a new instruction; if it widens scope, give the estimate and slices first (ES-05).

## 10. Loop limits

Defaults for every playbook. A playbook may tighten a limit; loosening one is a safety-net change (R-SAFE-01). A rule ID means the limit is that rule's.

| Loop | Limit | On reaching it |
|---|---|---|
| Retry of one step | 1 retry, with a named change of approach (SW-12) | `X-REPEAT` |
| Same check failing the same way | R-TEST-03 | `X-REPEAT` |
| Fixes tried for one hypothesis | 3 failed fixes | Stop, question the approach, escalate |
| Review rounds | R-REV-01 | Stop and ask |
| Clarification questions | ≤ 5 per batch | Proceed with approved defaults, or stop |
| Elapsed time / context | R-DEL-02 / R-CTX-01 | `G-SLICE`, `X-BUDGET` / Handoff |
| Writing executors in parallel | R-AGT-01, each in its own worktree | Queue the rest |
| Subagent depth | 1 | — |
| Waiting on background work | R-OPS-02 | — |
