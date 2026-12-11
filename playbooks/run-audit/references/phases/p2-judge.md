# P2 Judge (steps 5 and 6; G2.1)

Read when step 5 is next.

## P2 Judge (G2.1)

The judges grade what code cannot: judgment, intent, quality (standard §4 and §5). They read the trajectory and took no part in it, nor in this audit's reading.

5. **Choose the runs to judge** (standard §8 step 2: every run, or a sample when the period holds more than about 20). A run an earlier audit judged at the same rubric version, with no ledger line since that audit started, has nothing new to judge: it carries those verdict lines, is listed in `work/carried.txt` with the audit it comes from, and the sheet names the carried count. When sampling, the default keeps every run with a contract `fail`, a first failure, or more owner turns than its playbook's median, then draws the rest at random from each playbook in proportion to its runs, about 20 in all, its seed on the step line, so the sample can be redrawn. A run with only an `unknown` is drawn, not kept: an unknown on most runs would otherwise put nearly every run in the sample (plan 083: 52 of 54). Runs still open are judged on what they hold so far, and the sheet says so. Write the list to `work/judged.txt`, one run path per line.
6. **Dispatch the judges.** The default is one `eos-reviewer` per run, so its context holds that run's transcripts and its verdict lines fit its return; at most two at a time, the width [R-AGT-01] sets for parallel subagents (plan 040). Each brief, written to `subagents/judge-<n>-brief.md` before the dispatch (contract §4), names `references/judge-rubric.md`, `<run>/evidence/collect.json`, the run folder, the transcripts folder `collect.mjs` read and the Core checkout (`$EOS_CORE`, to read the playbook at the run's commit), and asks for only the verdict lines of the rubric's §3 and its closing line.

    When a judge returns, append its lines unchanged to `subagents/judge-<n>-verdicts.jsonl` (contract §4b for how), then the `step` line with `agent` (its ID), `brief` and `closing` (its closing line): the verdict file and the step line are the whole record. When every judge is back, count the verdict lines by `v` and list the `fail` lines' run, criterion and note into `evidence/p2-summary.txt`; step 7 reads that file.

    `G2.1 · evidence · pass: every run of work/judged.txt has a line for each J criterion, a U line for each contract `unknown` it has in collect.json, and its `first` and `good` notes, or is under Not checked with the reason · on fail: the missing runs go to Not checked · record: E-P2, evidence/p2-summary.txt`
