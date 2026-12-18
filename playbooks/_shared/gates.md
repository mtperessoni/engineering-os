# Gates

Read when: a step evaluates or records a gate, or a playbook that keeps no run folder needs the contract's gate and outward-action rule (product reads only this file; alert-resolution, cron and housekeeping state that rule in their own `SKILL.md`).
Part of the run contract: §5. The rest of the contract is `shared/run-contract.md`.

## 5. Gates

A reference writes each gate as a paragraph opening with its ID and type (check, evidence or human) in bold, **G1 (evidence).**, then: what passes it, the outcome in one or two sentences; what grades it, by name (a tool, the owner's answer, or a named record; the tool's `--help` and refusal message hold its flags); what a fail does, in one clause; and its record (evidence ID, files). No delimiter syntax is required.

- Each evaluation appends one `gate` line. A human gate passes only on the owner's own answer in this session; an outward action only on the answer in the session that acts ([R-OUT-01]). An open item blocks only the steps that depend on it.
- **Human gates**: evaluation standing answers and the outward count are §5a, in `shared/sheets.md`; read it before the first human gate.
- **Honesty**: a gate passes only when every file it cites exists under `<run>` and is not empty, and every evidence ID it cites has its `evidence` line (an ID family `E-P1.9` is met by `E-P1.9-1`; `E-<gate id>` is that gate's line, whichever gate cites it; a range `E-X..E-Y` is met when both ends are); write them first, or record `fail`. A file that does not exist is never cited: prose says so ("no design inventory: no frame linked"), and `validate` reads "no X", "X: none" and "X absent" as prose. `validate` refuses the rest.
- **Not run**: a gate whose method cannot run here (no environment, no access) records `fail` with `not run: <reason>` and follows `on fail`, unless its predicate admits a not-run record ("the record exists with status confirmed or not run").
- Every run is closed with `node "$EOS_CORE/tools/run-state/ledger.mjs" close` (no gate line at Finish): read `shared/dod.md` at Finish and on any exit that ends the run.
- **Story**: the owner follows a task by its stages (reproduced, plan made, plan approved, fixed, retested, reviewed, shipped, done), not by step IDs. So a gate line that passes or waits carries `summary`: one plain sentence of what it established, for the owner, in English, redacted (§4a), with no evidence or step ID and at most 160 characters ("Reproduced: saving a draft drops the row; red test at the base"). The stage a gate means comes from the cockpit's gate map (`tools/cockpit/progress.mjs` `GATE_MILESTONES`); a step that reaches a stage no gate marks adds `milestone`, one key of `MILESTONES` there, and its own `summary` (the diagnosis that names the cause: `diagnosed`). The cockpit shows these lines as the task's timeline.
