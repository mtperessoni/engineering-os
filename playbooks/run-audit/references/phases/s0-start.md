# S0 Period and project (steps 0 to 3)

Read when the run starts.

## S0 Period and project

0. Read `shared/run-contract.md` by section: §1 now, §4 at step 2, §5 and §6 when a step names them. The steps below add only what is specific to an audit of runs.
1. **Project.** Resolve it as contract §1 says. The runs audited are the project's: `<artifacts>*/runs/`. From the Core checkout, the project is the one the owner named, by its repository name (SKILL.md Hard limits and Stops); say which and why in the scope line, and read nothing before it is named. The run folder and every output live in that project's `<artifacts>` root, never in Core.
2. **Run state** (contract §4): subject `run-audit`. Resume an open `run-audit-r*` at its `next:`; otherwise start the next `N`, with `previous:` set to the last closed audit. The run folder holds:
    - `evidence/collect.json` (the code pass) and `evidence/labels.jsonl` (the owner's labels);
    - `subagents/`: the judges' briefs and verdict files;
    - `work/taxonomy.md`: a copy of the previous audit's, else of `assets/taxonomy.md` (under `work/`, where `ledger.mjs validate` accepts it); step 7 labels against it and Finish updates it, so the counts compare across audits (standard §8: the audit writes only into its run folder);
    - `sheets/findings.md` and `report.md`: what the owner reads;
    - `work/cases/`: the case drafts.
3. **Period and scope line.** Take the period from the request ("last two weeks", "October", two dates); else from the day after the previous audit's period to today; else the last 14 days. Write `intake.md` (contract §4, Layout): one summary line, then the project, the period, and the reason when the project was named from Core. Save Core's `git status --short` to `work/core-status-s0.txt` (DOD-3 compares against it). Append the `evidence` line `E-S0` with the period, the estimate and the `checks.mjs budget` output. Print the goal, the period, what is out of scope (other projects, sessions with no run folder) and the estimate as the first progress line (contract §6), each fact labelled. Default estimate, until audits recalibrate it: 2 minutes for the code pass, about 4 minutes of judge time per run judged, 15 minutes for the first read, the analysis and the sheet. The request is the owner's yes for a read-only audit ([R-SCOPE-01]).
