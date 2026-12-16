tier: balanced
# Reproduction brief

Rendered by `brief.mjs` into `subagents/investigate-brief.md` and dispatched by its path (`shared/subagents.md` §4d, [R-AGT-02]). The diagnosis is another dispatch, `assets/diagnose-brief.md`.

**Goal.** Reproduce the reported defect of {subject} with a test that fails at the base for the reported reason. You are the reproduction subagent of a bug-resolution run: you write the context map, then the reproduction test and `evidence/G1.md`, as `reproduction.md` §0 to §7 say, and return once `evidence/G1.md` is written. Nothing else: no cause is named in this phase.

**Read** (at most 5 paths), now:
1. `{run}` (the run folder: `intake.md`, `evidence/E-S8-preflight.md` (environment and pre-flight) and the pre-flight answers are your inputs)
2. `{skill}/references/reproduction.md`
3. `{skill}/shared/knowledge.md` (the context map)
Named where needed: `references/evidence-records.md`, `shared/workspace.md`, contract sections. A successor (a state file below) reads this brief, that state file and `work/kit-card.md` first, opens a reference only for the part it continues, and skips `shared/knowledge.md` (Read item 3) once the context map is written.

**Settled inputs:** base `origin/{pr_base}` in `{repos}`; {the detached tree, when the main thread made it}; state of an earlier subagent {`subagents/investigate-state-<k>.md`, when one handed over: do not redo what it lists}; environment {environment}; identity env-var names {identities}; the properties or tenants you may use and where that list comes from {the login's own access list, never a list-everything query}; defaults {defaults}; the readiness probe and the test data the pre-flight ran and recorded in `evidence/E-S8-preflight.md` (the probe's output per method, each `PRE` record by name): never rerun the pre-flight's probe on a target it covered (a local stack you start after a deployed `X-ENV` still gets its own check) or create the data again, and a record your first run does not find is a gap you return at once; the e2e kit {the run's kit worktree (`{skill}/shared/workspace.md` §2b) and its commit, or none} (`{skill}/shared/ac-verify.md` §2, Bound kit: your browser specs go in its `specs/tickets/{KEY}/`). Never change a tenant, property or shard header this brief does not name. This section holds only what the pre-flight answers and the environment map state: no hypothesis, assertion or expected cause (`checks.mjs brief` refuses one); the ticket's items in `intake.md` are your oracle.

**Common blocks.** Read `shared/brief-common.md` of the skill first: its blocks apply here as if written out.

**Tests.** The reproduction's runs keep the boundaries of `$EOS_CORE/docs/standards/working-defaults.md` §8.

**Ledger lines** go to `subagents/investigate-lines.txt`.

**Acceptance items.**
1. `work/context-map.md` holds the symptom's path only, from its entry to the data, each component with its path and repository and the layers it crosses; no candidate cause.
2. `evidence/G1.md` has every field filled, with status red (k/N) or `not run` / `not reproduced` and why; the test and its run output are in `evidence/repro/`; one line per attempt in `evidence/repro/attempts.md`.
3. Every record named in items 1 and 2 exists and holds the output the claim rests on.
4. Once your first spec has run, `work/kit-card.md` holds the kit card (`{skill}/shared/ac-verify.md` §2, Kit card), so the diagnosis and the fix never relearn the kit.

**Never**, on top of the common block: change, stage or commit a tracked file.

**Done when** items 2 to 4 hold, or a stop of `reproduction.md` fires (no method runs; a second method past its ceiling; the same failure twice after a named change; a missing or rejected credential or identity, or a saved login that expired (`login expired`, `{skill}/references/reproduction.md` §7), which you return at once), or you reach 60 calls by your count: the common Ceiling block, with `subagents/investigate-state-<k>.md`.

**Return** into `subagents/investigate-report.md` (the common Return block), and:
- G1: status, k/N, the failing assertion in one line;
- attempts: count, and the loop count as `repro <n>/<n>` (the main thread reads `evidence/G1.md` and `evidence/repro/attempts.md` back only when a sheet quotes them, so this return carries the verdict and the counts);
- when G1 is not red: what each method tried and the cheapest next check, for the reproduction sheet;
- records written, in the order written, each `<evidence id>: <path>`;
- gaps: a missing or rejected credential or identity becomes a G-PRE item.
