# Finish (step 9)

Read when the run closes.

## Finish

9. **Hand-off, report, closing message.**
    - **Case drafts.** For each finding answered A, write `work/cases/<n>-<category slug>.md`. It holds:
      - the component;
      - what the case asserts;
      - its grader (a contract check or a rubric criterion);
      - the runs it comes from;
      - the smallest change proposed.

      It is the start of standard §2, step 2 for that finding; making it red and changing the playbook is a delivery of its own, with its own sheet. A draft from a project's runs stays in that project's Vault: a Core case written from it later carries no ticket key, term or text of the project (R1-D5).
    - **Labels.** Each calibration pair the owner labelled goes to `evidence/labels.jsonl` as one line: `{"run", "criterion", "label": "pass | fail", "source": "blind", "weight": <its stratum weight from the step line>, "rubric": <the version of judge-rubric.md>}`, where `run` is the run path as `collect.json` prints it, the key the verdicts use. Each finding answered C adds a line per run it names, and each owner check answered adds its line, both `{"run", "criterion", "label", "source": "owner-after"}` (an owner check's criterion is `U:R-SCOPE-01` or `U:R-OUT-01`). A label made after seeing the verdict or the judge's reading is kept, but it never calibrates (standard §7). Then `node "$EOS_CORE/tools/eval/calibrate.mjs" --projects <Vault>/projects --project <id>` prints each criterion's development-set TPR and TNR. The report quotes that output. `--final` reads the test set; it is run once per rubric version, when the owner freezes the rubric, and only its output can mark a judge blocking.
    - **Lessons.** When the audited project's `inbox.md` holds entries, write them as one sheet, `sheets/lessons.md`: each entry numbered, with `promote` (to the project's knowledge, or to the promotion queue) or `drop` recommended and the reason. The run changes no entry and does not wait: the triage is the owner's ([R-LEARN-01]; `shared/knowledge.md`), offered in the closing message, and the report gives the count.
    - **Report.** Read `shared/dod.md` and run it, with these items before H-1 to H-5:
      - DOD-1: G1.1 passed.
      - DOD-2: G2.1 passed, or the runs not judged are under Not checked.
      - DOD-3: this run wrote nothing outside its run folder but the lessons and the run note of G-LEARN. Compare Core's `git status --short` now with `work/core-status-s0.txt`; a path new since then is checked against this run's own commands, and one another session wrote is named as such.
      - DOD-4: no ticket key, registered term or project text in a Core file, and none in the closing message beyond run folder names.

      `report.md` carries the period, the scorecard, the Taxonomy table (the next audit reads it), the first-failure pairs, whether the owner read first and how many notes a category matched, the findings with their answers and drafts, the owner checks with their answers, the calibration output, what was not checked, and this audit's own time and tokens.
    - **Closing message**, written from `shared/final-message.md`, labelled per contract §7, in the owner's language. It gives:
      - the counts;
      - the top three findings and what each answer started;
      - where the report is.

      Run the label check of contract §7 on it before printing. It ends with the numbered choices: start the delivery of a finding answered A (one per choice), the lessons triage when its sheet was written, or nothing.
