# Slice 4 measure: words printed on entry

Method: `node tools/playbooks/phase.mjs <playbook> <phase> | wc -w` per phase, `wc -w` per SKILL.md. Before = working tree at slice start (it holds the uncommitted slice 1 and 3 edits of other executors); after = working tree at slice end. Tests: `node --test tools/playbooks/*.test.mjs tools/run-state/*.test.mjs` 608/608 before, 609/609 after (one test added); cockpit tests that read playbooks (playbooks, sources/report, ticket-runs, web playbooks UI, audit, consumers) 88/88 after.

| Playbook | Part | Before | After |
|---|---|---|---|
| feature-development | SKILL.md | 2669 | 2732 |
| | S0 | 5878 | 5878 |
| | P1 | 1575 | 1588 |
| | P2 | 3790 | 2090 |
| | P3 | 2274 | 2271 |
| | P4 | 1495 | 1482 |
| | P5 | 1908 | 1934 |
| | P6 | 2221 | 2216 |
| | Finish | 0 | 1288 |
| | **Total** | **21810** | **21479** |
| bug-resolution | SKILL.md | 2341 | 2359 |
| | P0 | 6534 | 6550 |
| | P1 | 3753 | 3469 |
| | P2 | 1375 | 1375 |
| | P3 | 4887 | 4887 |
| | P4 | 1466 | 1483 |
| | P5 | 1706 | 1712 |
| | P6 | 1254 | 1237 |
| | P7 | 2855 | 2855 |
| | Finish | 2245 | 2220 |
| | **Total** | **28416** | **28147** |
| ticket-tester | SKILL.md | 1949 | 1971 |
| | S0 | 4665 | 4679 |
| | P1 | 3675 | 3679 |
| | P2 | 2457 | 2461 |
| | P5 | 6627 | 5891 |
| | P6 | 5414 | 4185 |
| | Finish | 2023 | 2025 |
| | **Total** | **26810** | **24891** |

Reading the table:
- feature-development Finish 0 -> 1288 is accounting, not new reading: step 15 already read `shared/dod.md` (SKILL.md says so), and the column now lists it so `phase.mjs` prints it. The cut is P2 (-1700: `assets/plan.md`, `shared/ac-verify.md §1`, `shared/design-parity.md §5` only when the main thread drafts the plan). Net of the Finish accounting, FD falls by 1619 words on its phases.
- bug-resolution P1 -284 (reproducer-only steps 7 and 9 moved out of the first section); small rises in SKILL.md, P0, P4, P5 are the one-line rules that replaced what the records dropped (bindings on the go-ahead's Defaults line, `Promoted:` line).
- ticket-tester P5 -736 (`example-final-sheet.md` only when step 23 needs it), P6 -1229 (`fix-to-green.md` §intro, §1, §2, §5, §6 instead of the whole file; `fix-b-brief.md` only when G-FIX has passed). SKILL.md +22 is the longer cells.
- Record cuts (BR `final.md` hand-written rows, BR `E-S17.md` shrunk to its `Promoted:` line, BR bindings list, BR closing pointers, TT `E-S0.3.md` file, TT e2e console files, the Timeline / Deviations / H rows of the report) shrink what a run writes, which the phase reads here do not show; they cut little from the printed words because most were one-line rows.

Not done, with the reason:
- TT `evidence/checks.md` and `evidence/fix/round-<n>/checks.md` stay: `verify.mjs` classifies each failure against the baseline (`vs baseline` column) but prints no `flaky k/N`, and the `flaky` class is judged by rerunning a failing spec alone up to 5 times (`references/checks-and-proofs.md` §1), a judgment the block does not carry.
- BR `evidence/E-S17.md` cannot become only an `evidence` line: `verify.mjs` (line ~535) and `checks.mjs` (line ~258) read its `Promoted:` line. To drop the file, those two tools must read the claim of the `E-S17` evidence line, and `verify.test.mjs`, `checks.test.mjs` and `lean-records.test.mjs` change with them.
- BR SKILL.md continue-by-ID and shared-machine duplicates: SKILL.md of bug-resolution holds neither as a repeated rule (they live in the phase files and `shared/`); the G4 / `repro_open` rule is now stated once in Done when, and `p6-verify.md`'s gate line cites it. The review cap `review N/5` appears once in the phase table and once in Stops, kept as the cap and its use.

## Slice 6

Method as above (`phase.mjs <playbook> <phase> | wc -w`; `wc -w` per template). Before = working tree at slice 6 start; after = the end of this executor's part (slice 6a: run-contract core, `brief-common.md`, the investigate brief). Core = contract §intro + §1 + §2 + §4 + §6 as `phase.mjs` prints them.

| Item | Before | After |
|---|---|---|
| run-contract core (§intro, §1, §2, §4, §6) | 4951 | 3900 |
| feature-development S0 | 5878 | 4827 |
| feature-development P2 (reads §6a) | 2090 | 2572 |
| bug-resolution P0 | 6550 | 5499 |
| bug-resolution P3 (reads §6a) | 4887 | 5369 |
| ticket-tester S0 | 4679 | 4047 |
| ticket-tester P1 (reads §6a) | 3679 | 3742 |
| brief templates (FD 3, BR 4, TT 4, qa, review; qa-judge left out) | 9891 | 9659 |
| `_shared/brief-common.md` (new, read first by each subagent that adopts it) | 0 | 532 |

- Moved, not cut: §1a (several subjects, 173 words), §2d (missing-binding defaults, 318), §4e (folder, create, layout files, 297), §6a (snapshot, go-ahead estimate, clock, `stop_at_min`, 478) are sections of the same file, read on their trigger; every old anchor (`#4-run-state`, `#6-progress-line`, §4b, §4a to §4d) still exists. The three first-sheet phases read §6a, so a run that reaches its first sheet pays 478 words there instead of at S0, and a run with one subject and no missing binding never reads §1a, §2d or §4e.
- Not reached: the core is 3,900 words, not 1,800. The keep list alone (S0 order, resolver, roots, proxy, `new`, kinds table 647, Complete and current 270, §4b 538, Calls and the ledger bullet 324) is about 2,700; the rest is §2's kinds and adapter, §4 re-entry, evidence IDs, the side-effects check and redaction. A further cut needs a decision on which of those moves to a trigger (probable: evidence IDs and adapter to §2d and §4e).
- Briefs: only `investigate-brief.md` adopts `brief-common.md` so far (-232 words). The other briefs still carry their own Ledger lines, Never, Browser and Return blocks.

## Slice 6, briefs

Method: `wc -w` per template, before = after slice 6a (only investigate-brief adopted), after = slice 6b. `review-brief.md` untouched (owner decision: review cost accepted), 1264 words in both columns.

| Brief | Before | After |
|---|---|---|
| feature-development build-brief | 1037 | 890 |
| feature-development map-brief, plan-draft-brief (read-only, no ledger lines: not adopted) | 787 + 373 | 787 + 373 |
| bug-resolution diagnose-brief | 681 | 617 |
| bug-resolution fix-brief | 1218 | 1004 |
| bug-resolution investigate-brief, fidelity-judge-brief (judge: own return format, not adopted) | 726 + 435 | 726 + 435 |
| ticket-tester prove-brief | 1057 | 973 |
| ticket-tester fix-b-brief | 656 | 538 |
| ticket-tester fix-brief (part A) | 419 | 356 |
| ticket-tester plan-brief | 534 | 505 |
| `_shared/qa-brief.md` | 472 | 462 |
| `_shared/closer-brief.md` | 1189 | 1150 |
| Total, the 13 templates (no review brief) | 9584 | 8816 |

- Slice 6b alone: -768 words over the 13 templates (-729 over the 12 without the closer). With the review brief: 9659 + 1189 = 10848 -> 10080 at slice 6 end, against 9891 at slice 6 start (the closer brief is new in this slice's count).
- A subagent that adopts the common file reads 532 more words first, so a dispatched brief nets: build -147 + 532, fix BR -214 + 532, prove -84 + 532, fix-b -118 + 532. The cut is in the brief templates a reader audits, not in the tokens of one dispatch; each adopting brief now states only what differs. The gain per dispatch comes only when the common blocks are cached or read once per session; this was not measured here.
- Not adopted: map-brief, plan-draft-brief (read-only drafts with a one-line ceiling and return; the pointer would add 532 words to save about 40) and fidelity-judge-brief (a read-only judge with its own return line).

## Slice 6, wiring

Two pieces wired into the three playbooks' text: the AC matrix written by `checks.mjs ac <run> --write` from the model's `work/ac-map.txt` (`_shared/ac-verify.md` §4; FD `references/tests.md` §5; BR `p6-verify.md` step 20; TT `p2-p4-prove.md` step 19 and the base batch, `checks-and-proofs.md` §4), and `_shared/closer-brief.md` at Finish (the Finish row of each `SKILL.md`, FD step 15, BR `finish.md` step 23, TT `finish.md` step 31, `_shared/dod.md` §1, §3, §5, `run-contract.md` §4's who-writes-Markdown line). Method as above (`phase.mjs <playbook> <phase> | wc -w`). Before = slice 4 table (and the working tree before this part for the others); after = this part.

| Item | Before | After |
|---|---|---|
| feature-development Finish | 1288 | 2431 |
| bug-resolution Finish | 2220 | 2745 |
| ticket-tester Finish | 2025 | 2884 |
| feature-development P5 | 1934 | 1953 |
| bug-resolution P6 | 1237 | 1265 |
| ticket-tester P2 (reads `p2-p4-prove.md`) | 2461 | 2407 |
| `_shared/ac-verify.md` (whole file, read at P3 of BR and at P2 to P4 of TT) | not measured | 3438 (the map format and its example added; the matrix example stays as the rendered shape) |

- Finish rises because the main thread now reads `closer-brief.md` (1150 words) to render it, in place of `dod.md §3` and the report template (BR `assets/closing.md`, TT `assets/report.md`, now `only when no closer ran`, so left out of the printed words). The words are the one-time cost of a dispatch; what it buys is not in this table: the 10 to 20 main-thread calls of the tail (report, label fixes, final message, run note) run in a subagent at a small context. Not measured: the calls and tokens of a real Finish with the closer.
- The matrix: the P5, P6 and TT P2 rises are one sentence each; the matrix text they replace was one sentence too, so the gain is in the calls (no hand-written table, no statuses typed, no counts to match) and is not measured here. `ac-verify.md` §4 drops the `Last review round read` line from its example, since the tool does not render it and `checks.mjs review` reads the ledger.
- Tests: `node --test tools/playbooks/*.test.mjs tools/run-state/*.test.mjs tools/doc-audit/*.test.mjs` 657/657; cockpit tests that read playbooks (playbooks, sources/report, ticket-runs, consumers) 67/67. `tools/playbooks/phase.test.mjs` changed in two places: the bug-resolution and feature-development Finish columns it asserts.
- Still hand-written: the design record's parity-spec column (a `D-n` line names no screen or state). BR `assets/fix-brief.md` step 20 and TT `assets/prove-brief.md` item 2 still say the matrix is a file the subagent writes rows into; they belong to the brief executor.
