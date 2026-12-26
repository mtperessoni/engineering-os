# Loops in a playbook

> Load this when you add or change a loop in a playbook or a scheduled job (a retry, a reproduction or diagnosis round, a review round, a fix-to-green cycle, a watch after an outward action, a recurring job), or when a run loops without converging. The limits themselves are in [`playbooks/_shared/delivery-contract.md` §3](../../../playbooks/_shared/delivery-contract.md#3-loop-brake) and their authoring format in [branching-and-exceptions.md §10](branching-and-exceptions.md#10-loop-limits); this part says how to design a loop around them. The sources, the measured runs and the per-playbook map behind it are in [plan 058's research](../../../changes/058-agent-loops/research.md).

A loop is work that repeats until a stop condition holds. In a playbook it is a step that cycles (reproduce, diagnose, fix, review, verify), a wait on something outside the run (a background process, CI, a host), or a job that starts on a schedule. A loop earns its place only when each iteration is cheaper than the owner doing the check by hand, and when the run can tell, without judgment, that it is done.

## 1. Kinds and who hands off what

| Kind | Trigger | Stop | The owner hands off | Here |
|---|---|---|---|---|
| Turn-based | The owner's message | The owner's next turn | The check | A gate's sheet and its answer |
| Goal-based | A step or a command | A goal a command decides, or the cap | The stop condition | Reproduction (G1), fix to green (G4, G-GREEN), doc-audit recheck (G5.1) |
| Time-based | An interval, while the session lives | The goal, the cap, or the session's end | The trigger | A background wait on a subagent, an output file or a held port; a watch after a push (§4) |
| Proactive | A schedule or an event, nobody watching | Each start ends at its goal; the job runs until paused | The prompt | `tools/cron` jobs (`playbooks/cron`) |

Start with the simplest kind that removes a wait. Move a loop down the table only when the one above keeps the owner waiting on something a command can decide.

## 2. The five parts of every loop

Every loop states all five, where the playbook describes it (its contract, a gotcha or its know-how). A loop that misses one is a review finding.

- **LP-01 Goal a command decides.** The loop ends when an exit code, a gate check (`ledger.mjs`, `checks.mjs`), a host read-back or the independent checker of LP-04 says so, never when the author judges its own work done. A goal that needs judgment ("the screen looks right") is a human gate, not a loop.
- **LP-02 A cap.** The loop names its limit from `delivery-contract.md` §3 or a tighter one, and the exit it takes there (`X-REPEAT`, `X-BUDGET`, a question). A re-ask, a redraft or a round that can repeat on the owner's answer is a loop too and needs a cap.
- **LP-03 A progress guard.** Each iteration must change something it records: a new failure signature, a later step reached, a candidate refuted, a finding count that fell. An iteration that changes nothing recorded is the repeat that `delivery-contract.md` §3 stops (its Failure and Review items).
- **LP-04 A checker that is not the author.** The evaluator is a command, or a reviewer in a fresh context that sees the claim and the code but not the author's reasoning (`eos-reviewer`). A self-check may filter before that checker. It closes a loop alone only where the owner chose that for cost, and the playbook says so with its threshold (pr-feedback's risk threshold is one). A checker on a stronger tier than the maker is preferred where judgment is involved.
- **LP-05 State outside the model.** What the next iteration needs is in a file small enough to open a fresh context: `state.yaml` and its `handoff`, `attempts.md`, `hypotheses.md`, a subagent's progress file, git commits. Raw output is not stored ([EFF-33](efficiency.md)); what the transcript holds is derived, not authored (plan 056).

## 3. When a loop pays

It pays when:
- the goal is measurable and the signal is cheap (a unit test, a host read);
- the run otherwise waits on external state (CI, a review comment, a deploy);
- the work recurs and is well defined (PR review, ticket triage up to the first human gate).

It does not pay when:
- the goal is subjective or open-ended;
- the task is small enough for one pass;
- every iteration needs the owner's judgment, which makes it a gate.

**Speed comes from removing waits more than from faster iterations.** On the measured bug runs, the median active work was about 50 minutes against 81 of wall time. The longest walls were waits after the code was done, and the reproduction tail was environment and test data, not the attempt loop. Before adding a loop for speed, split the wall clock by what the run waits for ([EFF-26](efficiency.md)).

## 4. Choosing the mechanism

| Need | Mechanism | Rules that bind it |
|---|---|---|
| Retry inside a step | The step itself, with its LP-01 to LP-03 | `delivery-contract.md` §3 |
| Wait for a subagent, a server or a held port | A background wait that wakes the session on the event, with a fallback wake so a hang is noticed | `delivery-contract.md` §4 (Waiting), [R-OPS-01] |
| Wait for CI or new comments after a push the owner asked for | A time-based watch with an interval matched to how fast the state changes, a round cap, and a stop at green with no open thread | [R-OUT-01]: a reply, a resolve or a ticket comment still needs the owner's request |
| Recurring work with nobody watching | A `tools/cron` job: its first starts in draft mode, a budget and a timeout per start, the machine lock, a triage that starts no model when nothing qualifies | [R-SCOPE-01] (the job file is the yes), [R-ASK-01] (a blocker ends the start) |
| Parallel exploration (hypotheses, options) | Worktrees within [R-AGT-01], with a judge that is not one of the makers | [R-AGT-01], [R-AGT-02] |

Maintenance (housekeeping, backup, cleanup) runs on the owner's request only. It is never a schedule or a hook.

A proactive job filters with deterministic rules before any model starts. In its draft mode it records what it would do, and the owner reads those records with the job's author before any change of mode (`playbooks/cron`). For a job that picks work, labelling a sample of those records is how the filter's precision is known before it acts.

## 5. Setup is a script, not prose

A loop that starts by bringing up an environment (stack, login, test data, a health probe) runs a script for that first, and reads prose only when the script fails. A setup each run re-derives from the environment map costs calls in every run and fails in the same ways repeatedly. In a project's Vault, a repeated setup lesson belongs in that script or in the map's recipe, not in the inbox.

## 6. Review checklist

- [ ] LP-01 to LP-05 are stated for every loop, and every re-ask or redraft cycle has a cap.
- [ ] The cap and its exit match `delivery-contract.md` §3, or are tighter and say why. A rule cited for a cap says the same number as the rule.
- [ ] No loop is closed by the author's own judgment alone.
- [ ] Waits after an outward action are either watched by a capped loop or named as the owner's.
- [ ] A scheduled job has its draft period, its budget and its filter; it never approves, requests changes or merges, and posts only with `publishes: true`.
- [ ] Setup steps the loop repeats are scripted.
