# P3 Findings sheet (steps 7 and 8; G3.1)

Read when step 7 is next.

## P3 Findings sheet (G3.1)

7. **Error analysis** (standard §3). From the code pass summary, `evidence/p2-summary.txt` and the `first` notes of the verdict files (read them by a command that prints only the `first` lines):
    - **Group into categories.** Group the contract fails, the judges' fails and the `first` notes into failure categories, one name each. Reuse the names of the previous audit's Taxonomy table (`previous:` run, `report.md` §Taxonomy) when the failure is the same, so the counts compare. Add a category only for a failure none of them names. A failure that was not the agent's fault is its own category, marked so.
    - **Count** the runs per category and per playbook, and the change since the previous audit.
    - **Scorecard per playbook:** runs and how they ended; the contract fails; the judges' pass rate per criterion (advisory until calibrated, standard §7); the median tokens, minutes, owner turns and peak context, each against the previous audit; what to keep (the `good` notes that recur); what to improve (its top categories).
    - **Findings.** A finding is a category with at least 2 runs, or any single contract fail, gate bypass or outward action without an answer. Order them by count × cost (owner time, tokens, a wrong outward action). For each, write:
      - its evidence IDs;
      - the red case it proposes: what the case asserts, which grader (a contract check, or a rubric criterion) and which runs it comes from;
      - the smallest change it proposes: the playbook, the step, the change;
      - the estimate.

    Write the analysis to `work/analysis.md`, and the `evidence` line `E-P3`.
8. **Write the sheet.** Read `shared/sheets.md` §7 first. Fill `assets/findings-sheet.md` into `sheets/findings.md`. Every Facts line, scorecard row and finding line ends with its label (contract §7). Code facts are `confirmed` with E-P1. A judge's verdict is `probable` with E-P2, because the judges are advisory until calibrated. A category count is `confirmed` with E-P3, being a count over records.

    The sheet's **Calibration sample** has five pairs of run and criterion, drawn at random from the judged runs that no finding names, since a finding shows its runs' verdicts, and from playbooks with at least 3 judged runs, since a scorecard rate over fewer gives a verdict away. The seed goes on the step line. The criteria come from those whose judges are not yet calibrated. Each pair is shown with the run's path as `collect.json` prints it and the criterion's question, **never the verdict** (standard §7: blind labels). Run `checks.mjs labels` on the sheet before printing it.

    `G3.1 · human · pass: the owner answered each finding A, B or C, and the calibration sample or "skip" · on fail: an unanswered finding stays B (watch), is listed in the report, and nothing is drafted for it · record: E-G3.1, the answer lines`
