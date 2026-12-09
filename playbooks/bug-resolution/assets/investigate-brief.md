tier: balanced
# Reproduction brief (steps 7, 9 and 10)

Rendered by the main thread into `subagents/investigate-brief.md` and passed as the subagent prompt ([R-AGT-02]: goal, acceptance items, done condition, at most 5 paths; it returns at most 15 lines). The diagnosis is another dispatch, `assets/diagnose-brief.md`.

**Goal.** Reproduce the reported defect of {subject} with a test that fails at the base for the reported reason. You are the reproduction subagent of a bug-resolution run: you write the context map of step 7, then run steps 9 and 10 as written in the phase files below, and return after step 10. Nothing else: no cause is named in this phase.

**Read** (at most 5 paths), now:
1. `{run}` (the run folder: `intake.md`, `evidence/E-S8-preflight.md` (environment and pre-flight) and the pre-flight answers are your inputs)
2. `{skill}/references/phases/p1-reproduce.md` (steps 7, 9 and 10)
3. `{skill}/references/reproduction.md`
4. `{skill}/shared/knowledge.md` (step 7)
The files these name at a step (`references/evidence-records.md`, `shared/workspace.md`, contract sections) are read when that step starts. A successor (a state file below) reads this brief, that state file and `work/kit-card.md` first, opens a phase file only for the step it continues, and skips `shared/knowledge.md` (Read item 4) once the context map is written.

**Settled inputs:** base `origin/{pr_base}` in `{repos}`; {the detached tree, when the main thread made it}; state of an earlier subagent {`subagents/investigate-state-<k>.md`, when one handed over: do not redo what it lists}; environment {environment}; identity env-var names {identities} (checked set, never read); the properties or tenants you may use and where that list comes from {the login's own access, such as `CurrentUser.access.properties`, never a list-everything query}; defaults {defaults}; the readiness probe and the test data step 8 ran and recorded in `evidence/E-S8-preflight.md` (the probe's output per method, each `PRE` record by name): never rerun step 8's probe on a target it covered (a local stack you start after a deployed `X-ENV` still gets its own check) or create the data again, and a record your first run does not find is a gap you return at once; the e2e kit {kit dir, catalog and commit, or none} (`{skill}/shared/ac-verify.md` §2, Bound kit: your browser specs go in its `specs/tickets/{KEY}/`). Do not re-ask any of them, and never change a tenant, property or shard header this brief does not name. This section holds only what the pre-flight answers and the environment map state: no hypothesis, assertion or expected cause (`checks.mjs brief` refuses one); the ticket's items in `intake.md` are your oracle.

**Common blocks.** Read `shared/brief-common.md` of the skill first: its blocks on ledger lines, prohibited actions, browser, ceiling and return apply here as if written out.

**Ledger lines** go to `subagents/investigate-lines.txt`.

**Acceptance items.**
1. `work/context-map.md` holds the symptom's path only, from its entry to the data, each component with its path and repository and the layers it crosses; no candidate cause.
2. `evidence/G1.md` has every field filled, with status red (k/N) or `not run` / `not reproduced` and why; the test and its run output are in `evidence/repro/`; one line per attempt in `evidence/repro/attempts.md`.
3. Every record named in items 1 and 2 exists and holds the output the claim rests on.
4. Once your first spec has run, `work/kit-card.md` holds the kit card (`{skill}/shared/ac-verify.md` §2, Kit card), so the diagnosis and the fix never relearn the kit.

**Browser.** Reach the symptom through the tool before writing the reproduction spec (the common Browser block).

**Never**, on top of the common block: change, stage or commit a tracked file.

**Done when** items 2 to 4 hold, or a stop of the phase files fires (no method runs; a second method past its ceiling; the same failure twice after a named change; a missing or rejected credential or identity, or a saved login that expired (`login expired`, `{skill}/references/reproduction.md` §7), which you return at once), or you reach 60 calls by your count: write the next `subagents/investigate-state-<k>.md`, start your report with `ceiling` and return (contract §4b), and a new subagent continues from it.

**Return** into `subagents/investigate-report.md` (the common Return block), and:
- G1: status, k/N, the failing assertion in one line;
- attempts: count, and the loop count as `repro <n>/<n>`;
- when G1 is not red: what each method tried and the cheapest next check, for the reproduction sheet;
- records written, in the order written, each `<evidence id>: <path>`;
- gaps: a missing or rejected credential or identity becomes a G-PRE item.
