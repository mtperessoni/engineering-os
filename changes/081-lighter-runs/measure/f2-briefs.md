# F2 measure: words the main thread reads per phase, before and after briefs are rendered by a tool

Date: 2026-12-10. Command per row: `node tools/playbooks/phase.mjs <playbook> <phase> | wc -w` (what `phase.mjs` prints is the "Read on entry" column, and the main thread reads all of it). Before: at the base of this slice (the brief template or review-brief and closer-brief read whole). After: the templates are in parentheses (the subagent reads them, rendered by `tools/run-state/brief.mjs`), and the review brief is read as `shared/review-brief.md §1` only. Confirmed (counts by command).

| Playbook | Phase | Before (words) | After (words) | Change | % |
|---|---|---|---|---|---|
| feature-development | P1 | 1676 | 882 | -794 | -47% |
| feature-development | P3 | 2061 | 1241 | -820 | -39% |
| feature-development | P4 | 1501 | 807 | -694 | -46% |
| feature-development | P5 | 2142 | 1587 | -555 | -25% |
| feature-development | Finish | 2345 | 1283 | -1062 | -45% |
| bug-resolution | P1 | 4194 | 3537 | -657 | -15% |
| bug-resolution | P2 | 1192 | 659 | -533 | -44% |
| bug-resolution | P4 | 1151 | 262 | -889 | -77% |
| bug-resolution | P5 | 1733 | 1039 | -694 | -40% |
| bug-resolution | Finish | 2587 | 1525 | -1062 | -41% |
| ticket-tester | P1 | 3735 | 3263 | -472 | -12% |
| ticket-tester | P2 | 2442 | 1459 | -983 | -40% |
| ticket-tester | P6 | 4107 | 3099 | -1008 | -24% |
| ticket-tester | Finish | 2598 | 1536 | -1062 | -40% |
| total | 14 phases | 33464 | 22179 | -11285 | -33% |

Notes.

- The words that remain in the main thread per dispatch are the tool's output: the written path, the `tier:` line, the Return line, and an `unfilled: {slot}` line per slot the main thread still has to name (about 30 to 60 words), against 300 to 1,100 words of template before.
- Ticket-tester P6 also drops `shared/review-brief.md` whole for its §1 (the loop); bug-resolution and feature-development P5/P4 likewise. `fix-b-brief.md` was already read on one branch only and is not in the P6 count.
- Not measured here: the dispatch prompt itself, which was the whole brief (a full copy in the main thread's output tokens and again in its context) and is now the tier line and one sentence naming the file.
