# P3 Findings sheet (steps 7 and 8; G3.1)

Read when step 7 is next.

## P3 Findings sheet (G3.1)

7. **Error analysis** (standard §3).
    - **On request only.** The first read, the calibration sample and the owner checks are built only when the owner asks for them, never as a gate; the sheet says they are available on request, and the report says "not requested".
    - **The first read**, when asked, comes before any code or category is shown, so the owner's judgment is not anchored on the AI's (standard §3). Pick three judged runs: the one with the most owner turns, one with a contract fail (else the next by owner turns), one at random (its seed on the step line). Print only their paths and one question: "Read each run and write one line on what failed first in each, or skip." The answer is an `answer` line (`sheet: first-read`).
    - From the code pass summary, `evidence/p2-summary.txt` and the `first` notes of the verdict files (read them by a command that prints only the `first` lines):
    - **Label against the taxonomy.** Label the contract fails, the judges' fails and the `first` notes with the categories of the project's `taxonomy.md`, by each one's definition and near-miss, so the counts compare across audits. Add a category, with its definition and near-miss, only for a failure none defines. A failure that was not the agent's fault is its own category, marked so. Each first-read line the owner gave is matched to a category or makes one of its own, and the count that matched is recorded (standard §3). The period's note `candidate:` lines and the `inbox.md` lessons, kept as archived input, are leads: each is matched to a category or dropped, never a finding alone.
    - **Count** the distinct runs per category and per playbook by a command over the run paths, never by hand (a run in both the code and the judged evidence counts once), and the change since the previous audit.
    - **Scorecard per playbook:** runs and how they ended; the contract fails, and the R-SCOPE-01 and R-OUT-01 unknowns the judges left for the owner, never shown as no issue; the judges' pass rate per criterion (advisory until calibrated, standard §7); the median tokens, minutes, owner turns and peak context, each against the previous audit; the outcome signals (escaped defects per done run, from `outcomes.mjs`; owner corrections outside an answer, an upper bound, and gate refusals by gate and check, from the derived line) and the cost per phase (calls, tokens by class, minutes), each against the previous audit, and for a change shipped in between, the field gate's verdict on it (standard §2, step 5); what to keep (the `good` notes that recur); what to improve (its top categories).
    - **Findings.** A finding is a category with at least 2 runs, or any single contract fail, gate bypass or outward action without an answer. Order them by count × cost (owner time, tokens, a wrong outward action). For each, write:
      - its evidence IDs;
      - the red case it proposes: what the case asserts, which grader (a contract check, or a rubric criterion) and which runs it comes from;
      - the smallest change it proposes: the playbook, the step, the change;
      - the estimate;
      - the (run, criterion) pairs it cites, the list step 8 keeps out of the sample.

    Write the analysis to `work/analysis.md`, and the `evidence` line `E-P3`.
8. **Write the sheet.** Read `shared/sheets.md` §7 first. Fill `assets/findings-sheet.md` into `sheets/findings.md`. Every Facts line, scorecard row and finding line ends with its label (contract §7). Code facts are `confirmed` with E-P1. A judge's verdict is `probable` with E-P2, because the judges are advisory until calibrated. A category count is `confirmed` with E-P3, being a count over records.

    The R-SCOPE-01 and R-OUT-01 checks the judges left `unknown` are one Facts line: their count and where they are (the verdict files), not a list. An owner check, when asked, is answered pass or fail (standard §4), and a fail joins the findings.

    **Calibration sample**, only when asked: 20 pairs of run and criterion, for one or two criteria, those furthest from blocking in `calibrate.mjs` (fewest blind labels first). A pair comes only from judged pairs no finding cites (step 7's list) and from playbooks with at least 3 judged runs, since a finding or a small scorecard rate shows the verdict. Half come from runs with a contract `unknown` or a first failure, half from the rest; a pair's weight is its stratum's pairs divided by the pairs drawn from it, so the rates hold over all runs, and a stratum with fewer pairs gives what it has. The seed and the weights go on the step line. Each pair shows the run's path as `collect.json` prints it and the criterion's question, **never the verdict** (standard §7). Run `checks.mjs labels` on what is printed.

    `G3.1 · human · pass: the owner answered each finding A, B or C, and each owner check or sample pair the owner asked for · on fail: an unanswered finding stays B (watch) and an unanswered owner check stays unknown; both are listed in the report, and nothing is drafted for them · record: E-G3.1, the answer lines`
