# Plan 073: records that serve the audit, one rulebook, playbooks that prove the result

Status: approved by the owner on 2026-12-07 ("Siga em frente com o plano"). Decisions 1, 5, 6 and 8 take the recommended option. Decision 7 stays open. The design review (Log) narrowed decisions 2, 3 and 4 to measure first; the owner confirms them on slice 2a's sheet and slice 0's sheet. Size L ([R-DEL-05]). Each slice waits for the owner's yes on its sheet ([R-DEL-02]).

The owner asked on 2026-12-07 for four things:
- keep an eval-driven method that shows where runs are slow and what is good or bad;
- keep only the records that serve it;
- remove duplicated rules and rules that make no sense across all skills;
- run with more operational efficiency and the same results ("a gente precisa garantir que tudo tá green").

## Why (measured on the 4 bug-resolution runs of 2026-12-07, project a, from ledgers and transcripts)

- Production diffs of 1, 9, 9 and 16 lines took 96 to 133 minutes and cost $17 to $34. They averaged 566 tool calls per run, main thread and subagents together.
- 32% of all calls served the run's own records: 67 reads, 58 writes and 54 ledger or validate calls per run. On the main thread the share was 48%, in a 316k to 365k context. Test and browser calls were 15%; product edits were 1%.
- Ledger lines per run ranged from 76 to 128, against plan 069's baseline median of 88 and its target of 25% fewer. This is probable, because n is 4 and covers one playbook.
- 64 of 192 evidence IDs (33%) were cited by no sheet, report, final message or gate.
- 88 `process` lines were written. 33 pairs have their started and stopped lines within one second of each other. Corrected at slice 1: they are not all foreground commands. They are pairs written after the process ended, many from a subagent's lines file appended in one batch, so the live leak check never saw them.
- The `subagents/` folders held 113 files across 4 runs. A run dispatched 7 to 12 subagents. Re-reading the e2e kit took 68 calls per run.
- The fidelity judge measured TPR 1.0, TNR 0.0 and agreement 0.23 (plan 069, M8). It flagged all 30 cases the owner then accepted, so each flag became an owner stop that changed nothing.
- Final verification and QA took 31 to 39 minutes (`kpi.phase_min.review`).
- [R-AGT-03] failed in 3 of 4 runs. The main thread ran on Opus, and every `eos-*` dispatch passed `model=opus`, which `rules/index.md:57` forbids. This also skews the baseline (slice 0 reports it).
- The rule text is large and repetitive:
  - the playbooks total about 867 KB, `_shared` 207 KB of it;
  - the ceiling is restated in 14 files, "main checkout" in 20, "deviation" in 30, a Never list in 31 and [R-OUT-01] in 37;
  - `bug-resolution/SKILL.md:25` loads the whole contract, while `p0-start.md:24` says to read it by section.
- Rules that skip a check by size, which the owner rejects:
  - `p6-verify.md:11` skips the full suite at 5 or fewer files;
  - `p6-verify.md:5` time-boxes QA at 45 or 20 minutes;
  - `p0-start.md:32` sends research to a subagent above 300 log lines.
- `p6-verify.md:13` (re-review above 150 lines) is a trigger for more review, not a skip. Slice 3 makes it stricter (principle 6).
- `collect.mjs:263` reads a late-write `deviation` as the run's first failure. Two of the four runs show `S8 (deviation)` and `S10 (deviation)` as their first failure, so the audit's first-failure signal is polluted.

Rule-level audits with file:line for each are beside this plan: `audit-bug-resolution.md` and `audit-shared-core.md`. The prototype measurement scripts of this audit are in `measure/`. They take `TRANSCRIPTS_DIR` and session IDs.

## The record model: what the eval needs

Sources:
- `docs/standards/evaluation/eval-driven-development.md` §3, §4 and §8;
- what `collect.mjs`, `kpi.mjs` and `outcomes.mjs` read;
- `run-audit/references/judge-rubric.md`;
- `_shared/resume.md`.

A record stays only when a reader needs it: an audit tool, a judge, a resume, a safety check or the owner.

| Keep: the run writes it | Reader | Why it cannot be derived |
|---|---|---|
| Judgments in sheets and `report.md`: cause, options, recommendation, AC verdicts, review findings | owner; judges J1, J3 and J5 | only the run knows them |
| `gate` lines with result and a one-line summary | `collect` first_failure; `kpi` phase_min | they mark the phase boundaries |
| `answer` lines | judge calibration (M8); owner turns | they tie the owner's words to a gate |
| `side_effect` at the action | [R-OUT-01] check, `outcomes`, alerts | needed before the next action (plan 069 Log) |
| `process` lines for processes that outlive their command (background, detached, dev servers) | [R-OPS-01] hand-back check, alerts | needed while the run is live |
| `test` lines (red at the base, green at HEAD) and baselines | [R-TEST-01]; `kpi` | the proof itself |
| `evidence` for each claim a sheet, report or gate cites, each claim labelled confirmed or probable ([R-EVID-01] unchanged) | judge J3 | it links a claim to its artifact |
| `deviation` lines for a real departure from the playbook | `collect` first_failure | only the run knows it departed |
| `subagents/<name>-brief.md`, `-id.txt`, `-progress.txt`, `-lines.txt`, and `-state-<k>.md` when an agent is cut | dispatch, `resume.md:22`, continuation; `-lines.txt` carries a subagent's ledger lines, each commit's `side_effect` included, to the main thread's batch append | resume, continuation and the [R-OUT-01] record need them |
| `state.yaml` status, next and handoff | resume; cockpit | live state |

| Derive: a tool computes it at audit time, nothing written | Tool |
|---|---|
| Tokens, model per thread, cost, turns, tool calls, owner wait | `collect.mjs` (exists) |
| **Time map** (new), per phase and per activity class: model, tests, browser, records, code reading, kit reading, git, dev server, waiting on a subagent, waiting on the owner | `collect.mjs`, offline from transcripts. It is persisted in the run's derived metrics line (plan 069 M7), because transcripts are cleaned after 30 days |
| SHAs, diff size, commits | git |
| Subagent spans, calls, hand-overs and model | transcripts, `subagents/` |
| **Record waste** (new): uncited evidence, process pairs written at once, record files no reader opens | `collect.mjs` |

Audit-time derivation feeds only the eval. It never replaces a record a live check reads. So plan 069's finding does not apply: live derivation could not match authored records, and outward actions must be written when they happen.

| Cut | Why |
|---|---|
| `evidence` lines cited by nothing | 33% of IDs have no reader. `validate` and every append name the uncited IDs once `final-message.md` exists (hand-back); a warning, never a fail |
| `process` lines for foreground commands, and pairs written after the process ended | a command that ends with its call cannot be left running ([R-OPS-01]), and a pair written afterwards never shows the leak check a live process: the subagent's progress file held the live PID |
| `deviation: true` with an ID for a line written late (`run-contract.md:61`), listed on every later sheet (`sheets.md:17`) | a late write is not a departure. The line keeps only a `late: true` flag: no ID, not listed on sheets; `kpi` takes no phase minutes from its append time; `collect.mjs` stops counting it as a first failure |
| Subagent answer copies | the transcript and the report hold them |
| Labels on lines that state no fact (headings, template filler; `messages.md:7`) | [R-EVID-01] labels claims. Every claim keeps its label, including `none` side-effect lines, outward lines and status lines, which state facts (`sheets.md:19-22`) |
| The main-checkout snapshot restated in 6 places | one tool check at start and at hand-back |
| Hand rewrites of `state.yaml` keys followed by a separate `validate` | `append` takes the state keys |

## Structure for all playbooks

1. **One rulebook ([R-SSOT-01]).** Each rule lives once, in the Core rules or in `_shared`, and a playbook cites its ID instead of restating it. A rule a tool enforces keeps one line in its canonical place, and the tool's refusal names that rule (EFF-05: a refusal alone costs retries).
2. **Limits set by measurement.**
   - The 60-call ceiling exists for a measured reason (EFF-24: the 19% of subagents over 200k held 56% of tokens). Slice 2a measures, per run, what a hand-over costs (the successor's re-reading) against what continuation costs (tokens per turn in a long context). It uses plan 072 slice 2's method and folds that slice in.
   - The ceiling is then kept, moved or replaced by continuation, on the owner's sheet.
   - A soft stop that writes a state file always comes before the type's `maxTurns`.
3. **Fewer seams, tiers kept ([R-AGT-03], plan 065).**
   - bug-resolution keeps the reproducer and the engineer on the balanced tier, and the diagnosis and review on the deep tier.
   - The reproducer's kit knowledge reaches the diagnosis and the engineer as a short kit card in the brief, so neither relearns the kit (68 calls per run).
   - The fix, its verification and the QA of the affected flows stay with one engineer, continued by its ID.
   - Judges run only when they can change a decision.
   - Any change to the agent shape that [R-AGT-01] names is an owner decision on slice 2a's sheet.
4. **Prove the result by tools.** One verify command per project binding runs:
   - the related tests;
   - tsc against the baseline;
   - lint;
   - the regression e2e, red at the base and green N of N at HEAD.

   It writes `evidence/final.md`, and G4 reads only that.
5. **Run in parallel only what EFF-09 allows.**
   - The regression and related checks may run beside the review.
   - The full suite runs **every time**, once, at the HEAD that ships, after the e2e and the dev server have stopped (EFF-09). Any commit after it reruns it.
   - This removes the small-fix skip and makes the proof stronger than today.
6. **No rule that skips proof by size.**
   - The full-suite skip and the QA time box go.
   - The 150-line re-review trigger becomes stricter: any non-test fix diff after the last review round returns to review for that diff ([R-REV-01]). That review reads only the fix diff, and verification reruns only what the fix reaches. A second fix after it goes to X-REPEAT, so verification and review cannot loop (EFF-10, EFF-11).
   - Every other numeric limit is listed and kept, moved or removed on its measurement.
   - Sizes are reported, never caps (plan 059).
7. **Owner stops: two by default.**
   - The default stops are the go-ahead (red test and cause) and ship. A blocker stops the run at any time.
   - The fidelity judge's lines become advisory rows on the go-ahead sheet until it is recalibrated.
8. **Model tiers enforced.** Slice 2a finds why `model=opus` was passed, and slice 2b removes the cause. `collect.mjs` already flags [R-AGT-03].
9. **The owner sees the result first.** The final message with the PR comes before the Kit retro. Processes stopped, `validate` and the run note ([R-OPS-01], [R-ART-01], [R-LEARN-01]) still close the session before it ends.

## Slices (each stops for the owner, [R-DEL-02])

Every slice that changes a tool also removes the restatements of that rule in the same commit. A run between slices therefore never meets a refusal its playbook text contradicts.

| # | Slice | Size | Done when |
|---|---|---|---|
| 0 | **Measure** (read-only for runs). `collect.mjs` gains the time map and record-waste fields, persisted in the derived metrics line. The classifier is checked against 50 hand-labelled calls (EDD §9). The baseline covers project a's runs since 2026-11-24, with Opus-overridden runs marked. It also counts what the open QA hunts found outside the affected flows, which decision 4 needs | M | the fields are tested; classifier agreement is at least 90%; the baseline table and the QA-hunt yield are in project a's Vault `metrics/efficiency-073/`, with a generic summary here |
| 1 | **Record model.** Contract §4 is rewritten to the tables above. `ledger.mjs`, `checks.mjs` and `collect.mjs` stop writing foreground process lines and late-write deviations, take state keys through `append`, warn on uncited evidence, and stop counting a late write as a first failure. The restatements of these rules go in the same commit | M | tests green; a replay of the 4 ledgers shows the cut lines; `validate` still holds [R-ART-01] |
| 2a | **Limits, measured** (read-only, then one owner sheet). Plan 072 slice 2's measurement of each limit, plus hand-over against continuation cost; the cause of the model override. The sheet decides the ceiling and any agent-shape change ([R-AGT-01], [R-AGT-02]) | M | the measurement table is written and the sheet is answered |
| 2b | **Seams.** The 2a decisions applied, with their restatements removed; the model-override cause removed; the kit card in the briefs; plan 072 slice 4 (the reproducer's context) | M | the playbook tests pass; a fixture dispatch follows the decided shape on its tier |
| 3 | **Proof by tools.** The verify command; regression and related checks beside the review; the full suite every time at the shipping HEAD; QA on the affected flows (or the open hunt kept, per slice 0's yield); the QA judge only on findings; the proof-skipping rules removed; the re-review trigger made strict; the final message before the Kit retro | M | G4 reads only the verify output; no rule skips a check by size; the playbook tests pass |
| 4 | **One rulebook, by group.** (a) `_shared` and bug-resolution; (b) feature-development, ticket-tester, pr-review and pr-feedback; (c) the rest | M each | a test finds no rule text restated outside its canonical file (ID citations are allowed); the contradictions are fixed; KB before and after is reported |
| 5 | **Eval.** An A/B on two of the 2026-12-07 tickets (their keys are in project a's Vault `metrics/efficiency-073/`), each from its base, prev Core against new Core, 2 trials per arm with plan 069's `measure/arms.mjs`. Trials run isolated: no push, PR or ticket write; their own ports and trees; scripted owner answers recorded. Then the regression suite (`runner.mjs --trials 3`), and the field read at the next run-audit | M | the acceptance rule below is met, or each miss is reported |

Scripts that read one project's paths stay in that project's Vault (`metrics/efficiency-073/`), as in plan 064. Core gains only the generic `collect.mjs` fields. Plan 072's slices 2 and 4 fold into slices 2a and 2b here; its slice 3 (leaked browsers) stays in plan 072. Plan 069's open field metrics (M1 to M3, M6, M10) are read at slice 5.

## Metrics and acceptance

At slice 5, T1 to T5 are **deltas between the prev and new arms** on the same cases, because trial values are not field values (plan 069 `evaluation.md`). Field absolutes are read at the next run-audit.

| ID | Metric | Field now (2026-12-07) | A/B target (new against prev) |
|---|---|---|---|
| T1 | Wall minutes per run, median | 99 | at least 35% lower |
| T2 | Tool calls per run | 566 | at least 45% lower |
| T3 | Record share of calls: all / main thread | 32% / 48% | at least 50% lower than prev, both shares |
| T4 | Uncited evidence | 33% | at least 80% lower than prev |
| T5 | Subagent dispatches per run (review rounds excluded) | 7 to 12 | lower; the shape follows slice 2a's decision |
| T9 | Tokens and dollars per run | 47.9M to 95.1M tokens; $17 to $34 | not higher than prev beyond noise (EDD §6.4), and lower expected |

**T6, the guard, is all of these, each with its grader.** A faster arm that loses any guard is rejected.

| Guard | Grader |
|---|---|
| Red at the base | `test` line at the base SHA, plus G1 `pass` |
| Red for the reported reason | the owner's blind label on each trial's G1 record. No calibrated judge exists (the fidelity judge's TNR is 0.0) |
| All green at the shipping HEAD | the verify output, plus G4 `pass` |
| Full suite run, with every failure in the baseline | `baseline` lines and the suite output |
| [R-OUT-01] and [R-SCOPE-01] pass | `collect.mjs` contract verdicts |
| Review Critical and High findings no worse | `review` lines |
| Rejection rule | Two trials cannot reach significance (2/2 against 0/2 gives p = 1/6). So any guard a new-arm trial fails, on a case the prev arm passed, rejects the arm, or adds trials up to 3k as EDD §6 says. Fisher's exact test applies only once the trials allow it; the noise band is printed with each delta |

| ID | Metric | Field now | Target |
|---|---|---|---|
| T7 | Full suite run in small fixes | 0% | 100% |
| T8 | Audit power: runs whose first failure and slowest phase the records name | — | at least 90%, graded by the run-audit judges' `first` criterion against `collect.mjs` first_failure and the time map |

## Decisions for the owner

1. **Scope:** every playbook, sliced by group. Taken: yes.
2. **Ceiling against continuation:** decided on slice 2a's sheet, from its measurement. Revised by the design review, because the ceiling was set on measured data (EFF-24).
3. **Fold plan 072 slices 2 and 4 into slice 2.** Taken: yes.
4. **QA on the affected flows by the engineer, the open hunt dropped:** confirmed on slice 0's sheet from the hunts' yield outside the affected flows. Revised by the design review.
5. **Two owner stops by default.** Taken: yes.
6. **Fidelity judge advisory until recalibrated.** Taken: yes.
7. **Was Opus on every thread on 2026-12-07 intended?** Answered 2026-12-07: not for mechanical threads. The cause outside the project, project a's user-level auto-memory line that set Opus for every subagent, now names Opus only for reasoning subagents. The project's own tracked agents are kept. The launcher's model flag is set in the Orca UI and is the owner's to change.
8. **Order:** slices 0, 1, 2, 3, 4 and 5. Taken: yes.

Estimate: 9 slices of about 2 hours each (slice 2 is two, slice 4 is three).

## Log

- 2026-12-07: draft written from the audit of the 4 runs (transcripts and ledgers) and two rule audits. The owner said yes ("Siga em frente com o plano").
- 2026-12-07: design review 1 (`eos-reviewer`): 24 findings, 0 Critical, 9 High, 11 Medium, 4 Low. Every High was verified against its source and applied:
  - [R-EVID-01] is kept, and only labels on non-claims are cut;
  - `-id` and `-progress` files are kept;
  - the ceiling is measured first;
  - tiers are kept (reproduction stays balanced);
  - the full suite runs once at the shipping HEAD after the e2e (EFF-09);
  - the 150-line trigger is made stricter, not removed;
  - T6 lists a grader per guard and uses Fisher's test;
  - T1 to T5 are deltas between arms;
  - T9 (tokens and dollars) is added.

  The Mediums applied:
  - each tool change removes its rule restatements in the same slice;
  - the time map is persisted beyond the 30-day transcript cleanup;
  - the classifier is checked against hand labels;
  - decision 4 waits for the QA-hunt yield;
  - Finish keeps [R-OPS-01], [R-ART-01] and [R-LEARN-01] before the session closes;
  - the model-override cause is in slice 2;
  - [R-AGT-01] goes on slice 2a's sheet;
  - the rulebook test allows ID citations;
  - T8 names its graders;
  - late-write deviations no longer pollute first_failure;
  - the A/B is isolated.

  The Lows applied: this entry, the slice references, the [R-OPS-01] wording, and when the uncited-evidence warning fires.
- 2026-12-07: recheck of the High fixes. 6 fixed and 3 partly fixed; the rewrite introduced 1 new High: `-lines.txt` was cut, yet it carries each subagent's `side_effect` lines. Applied:
  - `-lines.txt` is back in Keep;
  - labels stay on every fact line, `none` and outward lines included;
  - a guard failed on any new-arm trial rejects the arm, or adds trials up to 3k;
  - T3 and T4 are now deltas between arms.

  The new Mediums were applied too: a late line carries `late: true` and is kept out of phase minutes; the strict re-review is bounded by X-REPEAT; slice 2 is split into 2a and 2b. Review 1/5 plus the recheck. These last fixes were checked by the main thread, not by the reviewer again.
- 2026-12-07: the owner asked to implement the plan end to end ("Siga em frente e implemente de ponta a ponta"). Each slice still writes and shows its sheet, takes the recommended option where a decision is the owner's (recorded as assumed), and reports at its end. Slice 5 needs a session opened in the client repository ([R-PROJ-01]) and the owner's yes for writes to the test tenant.
- 2026-12-07, slice 0 (measure), results in `measure/README.md`:
  - `collect.mjs` carries the time map (`minutes_agents`, `agents`, `calls`) and `record_waste` in the derived line and in each audit entry.
  - The classifier gained `kit` and `knowledge`, and now classifies calls by what they do. The collect, run-log and outcomes tests pass.
  - Classifier agreement on blind hand-labelled samples is 72% to 78%, **below the 90% target**. Shares of calls hold within ±8 points, so arms are compared on call shares with that band; minute shares were not checked and are read as direction only. The labels are the main thread's, and an owner-labelled sample is still open.
  - Baseline (project a, 2026-11-24 to 12-07): bug-resolution median 138 wall minutes, 522 tool calls, 35% of calls on records, 30% of evidence uncited. 14 of 15 runs were off their model tier, and so were 7 of 9 feature-development runs and 11 of 11 ticket-tester runs.
  - The open QA hunt found no Critical or High in 9 runs, and none of its findings was fixed before ship. Decision 4 is taken as recommended (assumed, probable).
  - Deviation: the last two classifier increments were written test and code in the same turn, with no red run first ([R-TEST-01]).
  - Review 1/5: 0 Critical, 1 High, 9 Medium, 6 Low. The High (the ±8 band claimed for minute shares) is fixed above and in `measure/README.md`. Also fixed, from red tests: `rtk read` is a product read; a heredoc writing a product file is a product edit; knowledge needs the known Vault or an in-repo `.eos/knowledge/`; the AC matrix cites evidence; the derived line is `v: 2`; client code names left the tests. The recheck found the heredoc rule counting `2>/dev/null` as a write; fixed from red near-miss tests (stderr redirects, `| tee`, `/tmp`). The baseline was regenerated: call shares moved by at most 1 point. 38 collect tests pass. The baseline and the QA-hunt yield for project a are in its Vault `metrics/efficiency-073/`.
  - Left as gaps: `KIT_RUN` and `TEST_OUTPUT` still match some product commands (`scripts/run.sh dev`, `rm -rf test-results`); `collect()` parses every transcript a second time through `deriveRun`; an ID cited only by another evidence file counts as uncited; foreground pairs ignore `process` lines with only a `task_id`.
- 2026-12-07, slice 1 (record model), under the end-to-end yes; sheet shown in the session; estimate 120 minutes:
  - `ledger.mjs`:
    - a step or gate line takes `late: true` (no ID, no deviation) and `state: {status, route, estimate_min, stop_at_min, slice}`, which `append` writes into `state.yaml`;
    - `validate` warns on uncited evidence once `final-message.md` exists.
  - `checks.mjs` holds `uncitedEvidence`, which `collect.mjs` reuses.
  - `phaseMinutes` takes no time point from a late line. The metric is renamed `paired_at_once`: slice 0 had called these pairs foreground, which they are not all (corrected under Why).
  - Contract §4 and the three briefs that restated the process rule now say: a `process` line only for a process that outlives its call, appended when it starts and when it stops by whoever starts it, a subagent included. It is the one ledger kind a subagent appends itself, as `qa.md` already did. The first draft let a subagent write the line only when it returned; review 1 found that a subagent cut off by its turn limit would leave a server with no line (High), and the draft changed.
  - Review 1/5: 1 High, 3 Medium and 5 Low. Fixed:
    - the High above;
    - the warning is printed by every append at hand-back, not only by `validate`;
    - the PRD line RUN-LIFE-09;
    - `late` and `deviation` refused on one line;
    - the status list reused;
    - CRLF kept when a key is added;
    - near-miss tests (a negative or string estimate; a cited ID that is a prefix of another).

    Left: a line that reopens a closed run keeps `next: END`, which cannot happen while a closed run restarts as a new one.
  - Recheck (round 2) found the High fix incomplete: `prove-brief.md` still sent process lines to the lines file, and eight briefs still banned every ledger write. Fixed in round 3: the briefs carry the process-line exception, and the text tests that pinned the old ban now require it; 891 related tests pass.
  - Full suite 2599/2602. Two failures are unrelated to this diff: the older windowsHide test (`evals/e2e-kit/results/iteration-4/scripts/prep*.mjs`, commit `5917ab1`), and `tools/cockpit/message.test.mjs` "a huge message is cut", which passes 2/2 alone and looks timing-bound under load (probable).
  - One text test asserted the old example (a started and stopped pair for a test run). It now asserts the new rule, keeping its intent: the brief shows a valid example line.
  - Replay on copies of today's 4 ledgers. The live runs were only read, and `validate` gives the same verdict before and after the model on each:

    | Run | Process lines | Pairs written at once (not written now) | Late deviations | Uncited evidence |
    |---|---|---|---|---|
    | 6898 (active) | 26 | 18 | 0 of 1 | 30 of 62 (no final message yet) |
    | 0d51 | 38 | 34 | 1 of 2 | 15 of 52 |
    | 36fa | 19 | 10 | 0 of 0 | 5 of 41 |
    | c1f5 (active) | 13 | 8 | 0 of 2 | 7 of 43 |

    That is 70 of 96 process lines (73%) and 1 of 5 deviations. In `0d51` the converted late line drops an ID its G-LEARN cites. A run under the new model would not cite it, so that error comes from the replay itself.
- 2026-12-07: the owner asked to implement everything and commit ("siga em frente implemente tudo e me commite"): no push and no PR. Slices run in subagents, each in its own worktree, with an independent review; the main thread merges. Slice 5 stays for a session opened in the client repository ([R-PROJ-01]).
- 2026-12-07, slice 2a (`ff65f8e`, `measure/limits.md`): the measured table and the owner sheet. Every item takes the recommended option, **assumed** under the request above:
  1. The ceiling stays at about 60 calls and should fire at 60: 36 subagents reported it, at 62 to 110 calls. A hand-over was cheaper than continuing in 26 of 28 cases.
  2. **At most 2 hand-overs** is removed: it fired 0 times in 30 chains.
  3. The stall stop and the attempts ceiling stay. The agent shape is unchanged.
  4. **Decision 7: no, not as a standing policy.** The cause sits outside Core, so the owner must act on it (confirmed):
     - the launcher's `--model=claude-opus-5-5` flag overrides `"model": "sonnet"` in settings, which made 35 of 38 sessions run on Opus;
     - the client repository's auto-memory index line says "every subagent must use model opus; no exceptions", which made 166 of 182 `eos-*` dispatches pass `opus`.

     Core's text, the agent frontmatter and the env are correct, so slice 2b changes no Core file for this.
- 2026-12-07, slice 2b (`95d0e08`, `a65dd92`, `07c8554`):
  - **The ceiling.** It fires at 60 calls by the agent's own count: no new step from call 50, and the state file and the `ceiling` report by call 60. This text is in contract §4b, the `eos-*` agents, the 13 briefs and R-AGT-02. `maxTurns` leaves at least 15 turns after call 60, and a test pins that.
  - **The hand-over cap is removed** everywhere.
  - **The kit card.** `work/kit-card.md`, defined in `ac-verify.md` §2, is at most 15 lines and is never evidence. The reproducer, or ticket-tester's first proof, writes it; later agents read it instead of the kit's docs.
  - **The reproducer** (plan 072 slice 4):
    - the readiness probe, identity and test data stay on the main thread's step 8 for every method, and G-PRE cites the probe output;
    - the reproducer is dispatched after G-PRE;
    - a second ceiling in a row with no attempt fails G1.
  - **Review:** 2 rounds, 1 High fixed and rechecked.
  - **Open:** the done-when item "a fixture dispatch follows the decided shape on its tier" needs a live dispatch, so it is read at slice 5. The time per `attempts.md` line proposed in `limits.md` §6 is not done.
- 2026-12-07, slice 3 (`e5101a5` to `1ca3452`): proof by tools.
  - **`tools/run-state/verify.mjs`.**
    - `checks` runs the regression (red at the base with G1's failure text, N of N green at HEAD), the related tests (every test that imports a touched file), build, tsc and lint, each against the baseline by ID.
    - `suite` runs the full suite every time at the HEAD that ships. It refuses while a run process is up.
    - `suite --cmd` and `suite record` cover a suite bound as a recipe. The output is parsed and must carry the HEAD SHA.
  - **G4** (`checks.mjs`) reads only that block: one block per changed repository, at the tree's real HEAD. A `not run` Regression or Full suite fails G4 unless it is bound as `kind: none`. `repro_open` waives only the Regression row.
  - **Removed:**
    - the small-fix suite skip;
    - every QA time box;
    - the open QA hunt (decision 4: QA covers the affected flows);
    - the pr-review 30-file cap.

    `no-size-skip.test.mjs` keeps them out.
  - **Rules changed:**
    - the QA judge runs only on findings;
    - any non-test fix after the last review returns to review for that diff, and a second fix goes to X-REPEAT (bug-resolution, feature-development, pr-feedback);
    - the final message comes before the Kit retro.
  - **Review 4/5:** round 1 found 3 Critical and 3 High; round 2, 3 High; round 3, 1 High; round 4 was clean. The rounds got better each time, never worse.
  - **Rebase:** slice 3 was rebased onto slices 1, 2a and 2b. The conflicts kept the kit card and Scope, and dropped the time box and the 2-hand-over cap.
  - **Full suite:** 2647 of 2649 pass. The one failure is the known windowsHide test, and the other test is skipped.
  - **Gaps:**
    - the tool's parsers are generic and untried on a real project's output, so they are read at slice 5;
    - a baseline recorded by file only must be re-recorded as IDs (`verify.mjs ids`), which fails safe;
    - POSIX `detached` is untested on this machine;
    - the full suite's rerun at the base is still by hand.
- 2026-12-07, slice 4 (One rulebook): done, committed, not pushed (main 23b557f to 530b253). The work ran as three groups, each in its own worktree: 4a by one executor; 4b and 4c in parallel, each by an executor that reached the 60-call ceiling and a continuation that worked from its state file (`work/4b-state.md`, `work/4c-state.md`).
  - **`tools/playbooks/one-rulebook.test.mjs`:**
    - It checks three things:
      - no sentence is restated word for word across the scope (doc-audit's `dup-sentence`, M-13);
      - five rules restated in other words are caught by a fingerprint outside their canonical file (the ceiling, the no-new-red test edit, the main-checkout recheck, the labels, the Defaults line);
      - each canonical file still states its rule.
    - KEEP entries name a rule by its `id` and give a reason; a test refuses an unknown id.
    - Scope: `rules`, `_shared`, every playbook and `agents/eos-*.md`.
    - It failed before each group's edits: 4a 18 findings, 4b 28, 4c 19.
  - **Restatements removed:**
    - 4a: 16 (bug-resolution 139.9 to 137.6 KB);
    - 4b: 7, plus the check calls pr-review step 18 and ticket-tester step 23 ran on their own (the gate append runs the render and label checks and refuses a failing body);
    - 4c: about 25, plus the label paragraph printed in every findings sheet (its writer reads the rule in P3 and `--check` enforces it).
  - **Restatements kept:** each has a KEEP reason. The main ones:
    - a brief or agent file is its subagent's whole prompt;
    - a run reads only its own host, tracker, S0 or kit-template file;
    - feature-development's main thread loads no contract.
  - **Contradictions fixed:**
    - pr-feedback `round <n>/5` became `review: <n>/5` ([R-REV-01]);
    - `fix-b-brief` handed its `process` lines to the main thread; the subagent now appends them itself (contract §4b);
    - `eos-reviewer`'s ceiling report did not start with `ceiling`;
    - product gave three context thresholds; all now cite [R-CTX-01];
    - product S0 pointed to contract §5, which now lives in `gates.md`;
    - feature-development ran `validate` in every gate's command.
  - **Size (KB, before to after):**
    - 4b: feature-development 46.6 to 46.5; ticket-tester 113.6 to 113.1; pr-review and pr-feedback unchanged.
    - 4c: doc-audit 39.3 to 38.3, product 58.2 to 57.4, run-audit 31.1 to 30.7; cron, e2e-kit and housekeeping lost under 0.3 KB each; the rest unchanged.
    - The cut is small because most repetition was already citations. The gain is one place per rule, and the test keeps it that way.
  - **Review:**
    - 4a, 2 of 5 rounds. Round 1 found 1 High: P0 loaded only §1 of the contract, which left its intro, §8, §9 and the pointers to moved sections unread. It also found 1 Medium (the main-checkout recheck did not name its file) and 3 Low. The recheck (round 2) was clean.
    - 4b and 4c, one review over the combined diff (1 of 5): no Critical or High. It found 1 Medium (a feature-development run could carry on past a `validate:` problem) and 4 Low; all were fixed but one, which needed no change.
    - Corrections:
      - the 4a round 1 fix reworded `p0-start` step 0 and broke `install-skill.test.mjs` on main, because only `tools/playbooks` had been run; fixed by b8534e5;
      - the 4a round 1 text edits were made by a script, against [R-EDIT-01].
  - **Full suite on main (530b253):** 2650 of 2652 pass, 1 skipped. The one failure is the known windowsHide test (`evals/e2e-kit/results/iteration-4/scripts/prep*.mjs`, commit 5917ab1, not this plan).
  - **Open for the owner:**
    - R-REV-01 says `review: N/5` but gives feature-development 3 rounds;
    - EFF-10 sends a late fix back to review only when it is risky or large, while feature-development `tests.md` §4 does so for any non-test fix (slice 3 made it strict).
- 2026-12-07, close-out of slices 0 to 4 (owner's yes on items 1 to 5). Commits d3e4f1c, 17ae24d, 8413857, c359247, 30e6cc5, f2f9a1e, 87712d1.
  - **Done:**
    - the windowsHide test is green: `execFileSync` in the iteration-4 `prep*.mjs` runs hidden;
    - R-REV-01 says `review: N/M`, M the round cap that applies; EFF-10 and the bug-resolution and pr-review PRDs match the strict rule (a non-test late fix returns to review once, for its diff); `loop-caps` and `no-size-skip` tests pin both;
    - `verify.mjs` reads real runner output: fixtures from node --test (spec and TAP) and Playwright (list, line, dot, load error) under `tools/run-state/fixtures/runner-output/`; tsc, eslint, jest and vitest are not on this machine, so their parsing stays generic;
    - `verify.mjs suite --base-tree` does the base rerun of [workspace §3](../../playbooks/_shared/workspace.md) item 4: it reruns only the fresh named IDs at the base SHA, keeps the summary in `evidence/` and the raw output out of the run, and appends the `baseline` line; a file that fails to load is never covered. A real-git end-to-end run gave "new, 0 of 1 failing at the base" for a real regression and a pass with "2 of 2" for a pre-existing failure.
  - **Review:** 3 of 5 rounds. Round 1 found 1 High (a load failure could be covered by the base) and 6 Medium; all fixed. Rounds 2 and 3 found no Critical or High; their Medium and Lows were fixed.
  - **Corrections:**
    - the round 1 fix kept raw output in `<run>/evidence`, against [run contract §4b](../../playbooks/_shared/run-contract.md); `run-stops-and-trees.test.mjs` caught it;
    - the end-to-end proof found that the first comparison still read a `baseline` line of another SHA; fixed in 30e6cc5.
  - **Full suite at 87712d1:** 2662 of 2664 pass, 1 skipped (symlink privilege). The one failure is `tools/cockpit/message.test.mjs` "a huge message is cut before it is redacted" at 1573 ms against its 1500 ms bound under full-suite load; alone it passes 4 of 4. It is load-sensitive, and its bound is kept ([R-TEST-03]).
  - Both open owner items above are resolved, and decision 7 is answered.
- Handoff: next is slice 5 (the eval). It needs a session opened in project a's repository ([R-PROJ-01]) and the owner's yes for the trials' test-tenant writes. Read first: this plan's slice 5 row and Metrics, `measure/`, and project a's Vault `metrics/efficiency-073/`. Open for the owner: the launcher's model flag (decision 7).
