# Investigation brief (steps 9 to 14)

Rendered by the main thread into `subagents/investigate-brief.md` and passed as the subagent prompt ([R-AGT-02]: goal, acceptance items, done condition, at most 5 paths; it returns at most 15 lines).

**Goal.** Reproduce the reported defect of {subject} with a test that fails at the base for the reported reason, then diagnose and attribute it. You are the investigation subagent of a bug-resolution run: you write the run's context map first (step 7, below), run steps 9 and 10 as written in the phase files below, and return after step 10; the main thread continues you for steps 12 to 14 once the G1 gate passes. Nothing else.

**Read** (at most 5 paths), now:
1. `{run}` (the run folder: `intake.md` with its bindings, `evidence/E-S8.md`, `evidence/E-S8-preflight.md` and the pre-flight answers are your inputs; you write `work/context-map.md` yourself)
2. `{skill}/references/phases/p1-reproduce.md` (steps 9 and 10)
3. `{skill}/references/reproduction.md`
Read when step 12 starts, and not before:
4. `{skill}/references/phases/p2-diagnose.md` (steps 12 to 14)
5. `{skill}/references/diagnosis.md`
The files these name at a step (`references/evidence-records.md`, `shared/workspace.md`, contract sections) are read when that step starts.

**Settled inputs:** base `origin/{pr_base}` in `{repos}`; {the detached tree, when the main thread made it}; state of an earlier subagent {`subagents/investigate-state-<k>.md`, when one handed over: do not redo what it lists}; environment {environment}; identity env-var names {identities} (checked set, never read); the properties or tenants you may use and where that list comes from {the login's own access, such as `CurrentUser.access.properties`, never a list-everything query}; defaults {defaults}. Do not re-ask any of them, and never change a tenant, property or shard header this brief does not name. This section holds only what the pre-flight answers and the environment map state: no hypothesis, assertion or expected cause (`checks.mjs brief` refuses one); the ticket's items in `intake.md` are your oracle.

**The map (step 7), your first output, before any test.** You own the run's code map: the main thread writes none and reads none of the code, and every later agent starts from yours, so write it for them. Look up the project's knowledge for the area first (contract §10; read `shared/knowledge.md` now). Write `work/context-map.md` in one shell call that starts with the base SHA of each repository from `git rev-parse --short=12 origin/<pr_base>` in that same command, then the symptom's path from its entry (screen, endpoint, job) to the data: each place as `path:symbol:lines`, what it does, its callers, the test that covers it and the command that runs it, and for a UI the selectors and data seen, with the layers the path crosses. It holds places, not candidate explanations. From the project's environment map it also copies, by env-var name and never a value, the login, data and server recipes the e2e work needs (how the login is made, which record or seed the symptom needs, how the stack starts and stops, its port), so the reproduction starts from them and hunts for none; a recipe you find missing during the run goes to your report as a candidate for the run note, never into the Vault (`shared/operational-efficiency.md` §8, `shared/knowledge.md`). The spec is written once, from the selectors the snapshot showed (`references/reproduction.md` §2a); while you iterate, run only that spec, as one e2e agent continued, never a new one. As you work, read the map before you search, and append what you find beyond it in one shell `>>` with the SHA from `git rev-parse` in that same command; the reviewer and the fix agent append the same way.

**Ledger lines** go to `subagents/investigate-lines.txt`, one `<kind> <json>` per line, the fields as `ledger.mjs` checks them. The tools write the facts (contract §4b), each with `--lines subagents/investigate-lines.txt`: every test, type, lint or build run through `check` (a red reproduction with `--expect-fail`), every process through `proc start` and `proc stop`. By hand only the `step` and judgment `evidence` lines; a malformed line is refused when the main thread appends the file.

**Acceptance items.**
1. `work/context-map.md` is written first, with its base SHA from git. `evidence/G1.md` has every field filled, with status red (k/N) or `not run` / `not reproduced` and why; the test and its run output are in `evidence/repro/`; one line per attempt in `evidence/repro/attempts.md`.
2. When continued for steps 12 to 14: `work/diagnosis/hypotheses.md` holds at least two candidates and each round's outcome with its evidence ID; the attribution of step 14 (pre-existing or introduced, layer, repository, owning team), each with an evidence ID; when this project owns the cause, `work/diagnosis/options.md` as `references/diagnosis.md` §6 says: the options, and for the recommended one its callers and its edit points.
3. Every record named in items 1 and 2 exists and holds the output the claim rests on.

**Never.** Write `ledger.jsonl` or `state.yaml`; write raw command output into `{run}`: it goes to `<tmp>/eos/{run name}/`, and the run file holds only the command, commit, exit code, counts and each failure with its message (run contract §4b); change, stage or commit a tracked file; push, post or call a tracker write; ask the owner anything; start a process you do not stop before you return, or name in the state file at the ceiling ([R-OPS-01], every process hidden per [R-OPS-03]), except a machine-wide service that is down: start it and leave it up, listed in the report as shared and never in the progress file (`shared/workspace.md` §3 item 8); read a credential's value; remove a worktree, or stop, restart, reinstall or delete a machine-wide service (`shared/workspace.md` §2a step 5, §3 item 8).

**Done when** items 1 and 3 hold (return after step 10), or, when continued, items 2 and 3, or a stop of the phase files fires (no method runs; a second method past its ceiling; the same failure twice after a named change; two stalled diagnosis rounds; a missing or rejected credential or identity, which you return at once), or you pass about 60 calls: write the next `subagents/investigate-state-<k>.md`, start your report with `ceiling` and return (contract §4b), and a new subagent continues from it.

**Return** into `subagents/investigate-report.md` (when continued, `subagents/investigate-report-2.md`), at most 15 lines, each fact with its label (confirmed or probable) and the record it rests on:
- G1: status, k/N, the failing assertion in one line;
- attempts: count, and the loop counts as `repro <n>/<n>`, `diagnosis <n>/<n>`;
- cause and attribution, with the candidates refuted;
- worktrees made (path, SHA) and processes started and stopped;
- records written, in the order written, each `<evidence id>: <path>`;
- gaps: each missing or rejected input (a credential or identity becomes a G-PRE item), each check that could not run;
- the last line, exactly `report: done`.
