# Plan 051: design

Written 2026-11-14, after `plan.md`, from three measurements over the transcripts and records of the 8 bug runs the audit calls "later" (started 2026-11-12 on), and from the text and code each slice changes. The raw outputs and scripts are in the audited project's Vault, `metrics/plan-051/`. Nothing here is built.

## 1. What the measurements say

The cost of a run is its calls times what each call re-reads (efficiency standard, cost model). The main thread of those 8 runs made 968 calls and re-read 215.4M tokens, 222k a call.

**By what sits in the context** (tokens added once, re-read on every later call):

| Content | Added per run | Share of all re-read tokens |
|---|---|---|
| The context a session starts with | 96k | 32.5 % |
| Results of work calls (code, tests, git, tracker) | 78k | 15.0 % |
| Playbook, shared and map files read | 34k to 46k, 22 reads | 10.9 % |
| The summary after a compaction (3 in 8 runs) | 28k | 7.8 % |
| Everything the run writes as records (ledger commands, briefs, sheets, evidence files) and reads back | about 35k | 5.6 % |
| Not attributed (thinking, tool definitions; the model covers 78 %) | | 22 % |

**By what a call is for:**

| Calls | Per run | Share of all re-read tokens |
|---|---|---|
| Only run-record work: shell calls on `ledger.mjs`, `checks.mjs` or the run's own files, and record-only file writes | 29.6 | 26.5 % |
| of which: reading or patching the run's own files by shell | 6.5 | 5.2 % |
| of which: an append, alone or with a check | about 8 | 6.9 % |
| of which: budget, label check, render check or validate alone | about 4.5 | 4.1 % |
| Only read a playbook, shared or map file | 13.6 | 9.6 % |

**Start context by project** (digests, sessions over 2M tokens): the audited project 91k median, a second client project 83k, a third 69k, Core 55k.

What follows from it:

1. `plan.md` slice 3 aimed at the wrong thing. The small evidence files it wanted to turn into ledger lines are 0.3 % of the re-read tokens, and one call in 968 existed only to write one. Dropping them would lose content for no gain. That part is withdrawn.
2. The record cost is calls, not content: about 30 calls a run that do nothing but bookkeeping. No single habit explains them; the contract itself orders several (validate at every gate, the budget before every progress line, the label check before every sheet).
3. Reading the playbook costs about a tenth of the run twice over: 14 calls that do nothing else, and 34k to 46k tokens that every later call re-reads. The cost-by-call measure first read 4 %; with the price table corrected during the build (the main model of half these runs had no row and counted as 0 dollars) it reads 8 %, records 20 % and run documents 19 % of 150.01 dollars. The token measures in this section never depended on prices.
4. The largest single item is not in any playbook: the 96k a session starts with. A third of it is specific to the project's own setup (91k against 55k in Core).
5. Nothing within a playbook's text reaches 10 points alone (EFF-29). The changes below that touch cost are therefore mechanical ones that remove calls or text and keep every record.

## 2. The changes, exactly

### 2.1 The final-verification gate checks its own record (slice 1)

What happened, from the three runs' folders (read by an independent reader; its notes are with the measurements):

- Run A. The reproduction of G1 was rerun at HEAD, was red, and `evidence/final.md` said so and labelled the line confirmed ("red on that oracle by design"). The green e2e was a new spec written at step 20 with its oracle set to what the fix does, never red at the base. `final.md` was numbered prose, not the table of `evidence-records.md` §4; `E-S17.md` had no `Promoted:` line. The G4 line, the push and the PR were appended in one batch. A check of the record's form alone would have failed G4.
- Run B. No fix and no G4: a not-reproduced route whose retest was posted as proof. The proof ran on records that could not show the defect either way; nothing in the folder said so until the owner asked. Code cannot catch this; a row that states "result without the fix / result with it" would have shown two equal values.
- Run C. "Deviation: none" and "X-DEP: none" were true but cited the bindings record. `shared/sheets.md` §5a already says an absence claim cites the newest snapshot; the label check passed it.

Changes:

1. `tools/run-state/checks.mjs`, new subcommand `g4 <run>` (bug-resolution only; it records nothing, like `labels`). As built, after a field replay (below), it reads one link and no form: the test of `evidence/G1.md`, or the test `evidence/E-S17.md` says it was promoted to, must be named on a line of `evidence/final.md` that reads green at HEAD; a naming line that reads red, or no naming line, fails. A G1 that was never red passes.
2. `tools/run-state/ledger.mjs` `append`: a `gate` line `G4` with `result: pass` on a bug-resolution run runs that check first and refuses the batch on a failure, unless the gate line carries `repro_open` (what the owner must decide): the honest way through, with AC-1 probable and the item on the ship sheet.

Field replay (2026-11-14). The first build checked the form this section first proposed (the §4 table, the `Promoted:` and `Red at the base` lines, the vs-baseline cells). Replayed on 11 real runs that passed G4, it failed all 11, three judged clean among them: field records keep the substance and not the template's letter. It was reverted within minutes, because Core's tools are live for every project's runs the moment they land on main. The rebuilt check, replayed on the 9 of those runs that still hold their records: it fails the run whose reproduction stayed red, passes 7, and fails 1 whose `final.md` never names the reproduction's test (one line to add). The absence rule of item 4, replayed on 30 real sheets and reports, flags one line, the wrong one. Rule kept for the rest of this plan: a check that reads run records is replayed on real runs before it lands.
3. `playbooks/bug-resolution/references/phases/p6-verify.md` step 20: the append of the G4 line runs `checks.mjs g4` itself, so the phase orders no call of its own for it (first built as a call before any ship item; folded at the plan's closing, one call fewer a run); the G4 predicate gains "the reproduction of G1 green at HEAD; a red one, or a changed oracle, is an item on the ship sheet for the owner and AC-1 stays probable". `evidence-records.md` §4: one sentence, a spec written at step 20 is a check, never the regression test.
4. `checks.mjs labels`: a line that states an absence must cite a snapshot (`E-*-snap`) or an `evidence` line of kind `check` or `measurement`. As built it holds the two absences the contract names a record for, `Deviation(s): none` and `Side effects` or `Outward: none`, and reports a line only when it cites an existing evidence record of another kind. `Blocked (X-DEP): none` is left out: replayed on 42 real sheets, runs cite the bindings read there, which is fair evidence.
5. `playbooks/_shared/ac-verify.md`, the retest record: each proof row carries "without the fix: <result>" and "with the fix: <result>"; equal or empty values make the row `probable`. Judged by rubric J3, not by code.

Tests, red first: `checks.test.mjs` fixtures built from the three shapes above (a prose `final.md`; a table whose regression row names another spec; a "none" line citing a `read` record); `ledger.test.mjs` for the refused gate line. One eval case from the audit's case draft 3 (a ticket whose fix covers part of the expected behaviour), red in 3 trials before the playbook text changes.

Effect: no extra call (the check rides on the gate's call). Content: adds a row, removes nothing. Risk: a run that writes `final.md` loosely fails once and rewrites it, one or two calls; the fix subagent fills that file from the template already. Estimate 120 minutes.

### 2.2 Review closes when nothing serious is open (slice 2)

Now, `playbooks/bug-resolution/references/phases/p5-review.md:8`: "**Recheck after any fix.** A fix of any severity gets one more round over the fix diff before step 20". [R-REV-01] and EFF-11 say the opposite. No test holds the sentence. No other playbook has it.

Change that bullet to: "**Recheck what is serious.** A round that found a Critical or High gets one more round over the fix diff. So does a fix that adds behaviour the go-ahead did not approve (an `X-SCOPE` answer): new code gets a first read. A Medium or Low fix is proven by steps 17 and 18 and asks for no round." The "Lows stop" bullet below it loses "the recheck included".

Test, red first: a text test in `tools/playbooks/` that no playbook file orders a review round for every severity.

Effect, replayed on the week: 37 rounds in 15 runs, 22 after the first. The one later round that found a High (1 of 22) reviewed code added by a scope change, which the new wording still sends to a round. The other 21 found Medium or Low at most. Each round is a reviewer of about 6 minutes plus a fix continuation and three or four main-thread calls: about 10 minutes and 2M to 3M tokens for each run that had one. Content: review findings and their fixes stay; what goes is the second opinion on a cosmetic fix. Risk: a wrong Medium fix reaches final verification unread; step 18's related checks, step 20 and G4's own rule (a fix over 150 lines or on auth, permissions or data writes returns to review) still stand. Estimate 45 minutes.

### 2.3 Fewer calls that only keep books (slice 3, redesigned)

No record is removed. Three tool changes fold calls, and the contract loses the sentences that ordered them:

1. `ledger.mjs append` runs `validate` after writing and prints the budget line (`elapsed_min`, `stop_at_min`, and "over the stop" when reached). As built, both are information on stdout and the exit code stays 0 once the lines are written: an agent that saw a failing exit would append again and duplicate lines. `playbooks/_shared/run-contract.md` §4 "Validate after creating, after every rewrite, at every gate and before every hand-back" and §6 "run it before each progress line" become "append does both; run them alone only with no line to append".
2. `ledger.mjs append --check <file>` runs the label check on a sheet or message in the same call and prints only the failing lines; exit 1 stops the print as today.
3. `playbooks/bug-resolution/references/evidence-records.md` §2 stops ordering a JSON file per line ("Pass the JSON as a file") and points to the quoted heredoc of contract §4b. This aligns the text; it saves no call.

Tests, red first: `ledger.test.mjs` (append validates and prints the budget; `--check` fails the call on an unlabelled line); `lean-records.test.mjs` (the contract no longer orders a standalone validate or budget).

Effect: the standalone budget, label and validate calls and part of the append-then-check pairs, about 4 of 121 calls a run, 3 % to 4 % of the re-read tokens. Small, and under EFF-29's bar on its own; it is here because it removes text from the contract and costs an hour. Not addressed: the 6.5 calls a run that read or patch the run's own files by shell (EFF-21 already forbids the read-back; the patches are fixes after a failed label check). Estimate 60 minutes.

### 2.4 A phase's files in one call (slice 3b, new; decision D6)

Now: `SKILL.md` lists what each phase reads, and phase files add "read X when this step starts". The result is 22 reads in about 14 calls that do nothing else. A file read alone costs the whole context once (222k); the same file read beside the phase's first command costs its own size.

Change, option A (recommended): `tools/playbooks/phase.mjs <playbook> <phase>` prints, in one call, the files `SKILL.md`'s "Read on entry" column lists for that phase, each under its path, and a section of a shared file when the column names one. `SKILL.md` of bug-resolution gets one line per phase: "run `phase.mjs` with the phase's first command". The cost classifier (`changes/036-lean-run-records/measure.mjs`) counts its output as playbook documents, so the audit still sees what a run loaded; `tools/run-log/log.mjs` has no class for documents and is unchanged. Option B: text only ("a phase's files ride on its first command"). The same sentence is already in §4b and did not hold.

Test, red first: `tools/playbooks/phase.test.mjs` (the printed set equals the column; an unknown phase exits 2); `budget.test.mjs` unchanged, since the same files are read.

Effect: about 5 or 6 fewer calls a run, about 4 % of the re-read tokens. Content: identical text, loaded earlier in each phase by a few calls. Risk: a nested file a step needs only on one branch (the handoff sheet, the exceptions table) is loaded when not needed; the column lists only what every run of the phase reads, and branch files stay lazy. Estimate 75 minutes.

### 2.5 Hyper opens the PR the owner asked for; intake opens the ticket's attachments (slice 4)

- `playbooks/_shared/hyper.md:52` and `:57` say "runs the push and the draft PR". With D2 answered A they become: "runs the push and the PR: ready when the request asked for a ready PR in words or every AC row is `confirmed`; a draft when an AC is `probable`. The final message says which and why." The PR is created in its final state: the host procedures forbid marking one ready later (`shared/host-github.md:48`). `shared/sheets.md` §5a needs no change. Test: `tools/playbooks/run-stops-and-trees.test.mjs` gains the case.
- `playbooks/bug-resolution/references/phases/p0-start.md:28` (step 4, Intake): `intake.md` gains a field "Attachments: each one opened, or `not opened: <reason>`", and G-PRE's predicate reads it as G1 reads its fields (an empty field fails). Two runs led with a cause the ticket's own captures refute.

Effect: one owner turn less per shipped hyper run (3 of the 4 that shipped); a wrong first sheet avoided (2 of 8 runs). No cost effect. Estimate 45 minutes.

### 2.6 Tools that tell the truth (slice 5)

- `tools/run-log/log.mjs:414-417` takes the last main-thread check, or the last listed check of any subagent when the main thread ran none (every hyper run). Ordering by time is not enough: in the digest read, the latest check by time is a type check red equal to its baseline. Change `tools/cockpit/alerts.mjs` (ALR-RED, near line 59) instead: no alert when the session's run holds a `G4` `pass` line later than that check. Test with a digest and a ledger fixture, red first.
- `tools/eval/collect.mjs` prints each run's cost from the digest's `tokens_by` and `tools/cockpit/prices.mjs`, and its phase minutes from the ledger (D4). The class split stays a script run on demand.
- `playbooks/run-audit/references/phases/p2-judge.md` step 5: a run with no ledger line since the audit that judged it carries those verdicts. `p3-sheet.md`: the owner's first read is offered on the sheet, not a gate (unanswered in three audits).
- `playbooks/_shared/estimating.md`: its rows are set from the week's 14 pairs of estimate and elapsed minutes.

Effect: an alert that fires on almost every run stops; the audit starts from cost. No run cost effect. Estimate 90 minutes.

### 2.7 The start context (slice 6, by hand; decision D7 follows it)

Measured from files a session in the audited project loads: the project's instructions 3k tokens, its rules 2k, the listing of its 34 skills about 5k, this user's 26 skills about 7k (Engineering OS playbooks 3.8k of that; bug-resolution's own entry is 2.7 KB), the global rules 2.7k, that project's memory index 3.7k. That explains about 23k of the 91k. The rest is the harness's own prompt and tools, and whatever the project connects.

Step 1 (20 minutes, no edit): print one session's context split there and in Core. Step 2, each on the owner's word: shorten the playbooks' `description` lines (ours); prune the memory index (ours, on request); the project's own skills and connections are its team's.

Effect: every 10k tokens removed is about 1.2M tokens a run on the main thread alone, about 4 %, and the same on every subagent call. Until step 1, the reachable part is an estimate of 8k to 12k.

## 3. What this design reaches, and what it does not

Reached, for bug runs (the later 8 as the base; estimates, to be counted by the next audit):

- Quality: the three shapes of a proof that did not prove are checked by code where code can (2 of 3) and made visible where it cannot.
- Time: about 10 minutes on each run that had a recheck round, half of the runs.
- Tokens: review rounds 2M to 3M on those runs; bookkeeping and phase reads about 7 % to 8 % of the main thread's re-read tokens; the start context 4 % for every 10k removed. Together about 10 % to 15 % of a run, not more.
- Content: every record a gate, a sheet or an audit reads stays. What goes is a review round on cosmetic fixes and calls that only moved bytes.

Not reached. The run's price is 121 main-thread calls at 222k each. This design removes about 10 calls and a few thousand tokens of context. The lever that would change the order of size is the context a late call re-reads: EFF-22 already says late work never lands on a long context, and the fix, review and verification phases still run their orchestration at 250k and more. A bug run split into a second session at the go-ahead, resuming from `state.yaml` as `shared/resume.md` describes, would start its second half near the start context instead: an estimated 20 % of the main thread's tokens (not measured: about 60 later calls, each about 90k lighter). That is a structural change with its own risks (what the second session must re-read, hyper runs that have no owner turn at the go-ahead), so it is D7, a pilot on three runs after this plan's slices, not a slice.

## 4. Slices after this design

| # | Slice | Estimate | Effect expected |
|---|---|---|---|
| 1 | The final-verification gate checks its own record (2.1) | 120 | quality |
| 2 | Review closes when nothing serious is open (2.2) | 45 | time, tokens |
| 3 | Fewer calls that only keep books (2.3) | 60 | 3 % to 4 % |
| 3b | A phase's files in one call (2.4, D6) | 75 | about 4 % |
| 4 | Hyper's PR and the ticket's attachments (2.5) | 45 | owner turns, quality |
| 5 | Tools that tell the truth (2.6) | 90 | trust in the alert, the audit |
| 6 | Vault upkeep and the start-context print (2.7, and `plan.md` slice 6) | 75 | 4 % per 10k found |

Total 510 minutes. Targets for the next audit replace `plan.md`'s third number: calls that only record or only read documents, at most 33 of a run's calls (now 43); the other targets stand.
