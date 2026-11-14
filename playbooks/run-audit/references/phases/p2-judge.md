# P2 Judge (steps 5 and 6; G2.1)

Read when step 5 is next.

## P2 Judge (G2.1)

The judges grade what code cannot: judgment, intent, quality (standard §4 and §5). They are independent agents with tools that read the trajectory, never the session that ran it, and never the main thread of this audit.

5. **Choose the runs to judge.** A run an earlier audit judged, with no ledger line since that audit started, carries those verdict lines and gets no judge, when the rubric is at the same rubric version: list it in `work/carried.txt` with the audit it comes from, and name the carried count on the sheet. Of the rest: with 20 runs or fewer in `collect.json`, every run. With more, every run that has a contract `fail` or `unknown`, a first failure, or more owner turns than its playbook's median; then a random draw of the rest up to 20, its seed written to the step line. Runs still open are judged on what they hold so far, and the sheet says so. Write the list to `work/judged.txt`, one run path per line.
6. **Dispatch the judges.** One judge per run, so its context holds that run's transcripts and its verdict lines fit its 15-line return. Type `eos-reviewer`, which only reads (standard §5: the judge changes nothing it grades), on the deep tier (model `opus`, reason: judging reasons from ambiguity, standard §5), at most two at a time. Each brief, written to `subagents/judge-<n>-brief.md` before the dispatch (contract §4), holds three paths: `references/judge-rubric.md`, `<run>/evidence/collect.json` and the run folder. It also holds:
    - the transcripts folder (`~/.claude/projects`) and the Core checkout (`$EOS_CORE`, to read the playbook at the run's commit);
    - the order to return only the verdict lines of the rubric's §3, then its closing line.

    When a judge returns, append its JSON lines as they are to `subagents/judge-<n>-verdicts.jsonl` (a quoted heredoc), then the `step` line with `agent` (its ID), `model`, `brief` and `closing` (its closing line). Nothing else is written for it: the verdict file and the step line are the whole record. Never change a verdict line. When every judge is back, `node -e` counts the verdict lines by `v` and lists the `fail` lines' run, criterion and note, into `evidence/p2-summary.txt`. That count and those lines are what step 7 reads.

    `G2.1 · evidence · pass: every run of work/judged.txt has a line for each J criterion, a U line for each contract `unknown` it has in collect.json, and its `first` and `good` notes, or is under Not checked with the reason · on fail: the missing runs go to Not checked · record: E-P2, evidence/p2-summary.txt`
