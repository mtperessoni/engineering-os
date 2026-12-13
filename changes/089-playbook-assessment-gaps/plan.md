# Plan 089: what the playbook assessment found that plan 086 (skill conformance) does not already close

Status: delivered 2026-12-12 with D1 A, D2 A, D3 A and D4 A, on the owner's request ("pode mergear o que for necessário, siga as recomendações e implemente o plano de ponta a ponta"); see [Outcome](#outcome-2026-12-12). On the remote. Size L ([R-DEL-05], `docs/standards/working-defaults.md` §1): more than one slice, and one slice writes the Vault's metrics. The first draft came from the main session's assessment, written by an Opus 5.5 subagent at high effort and checked against the repository ([conformance.md](conformance.md) maps every slice to the course, the Core standard and the owner's standing decisions). An independent review of v1 found an unmerged branch that already closes half of it; this version removes that half.

**Reviews so far.**

| Review | Findings |
|---|---|
| Review 1 of v1 (independent `eos-reviewer`, Opus 5.5) | 9: 0 Critical, 2 High, 6 Medium, 1 Low. All taken into v2 (see "What changed from v1") |
| Review 2 of v2 (independent `eos-reviewer`, Opus 5.5) | 11: 0 Critical, 2 High, 4 Medium, 5 Low. All taken into v3 (see "What changed from v2") |
| Review 3 of v3 (the same reviewer, a recheck) | 6: 0 Critical, 0 High, 2 Medium, 4 Low. The two High fixes held. All taken into v4 (see "What changed from v3") |

The number: plan 086's e2e folder is now `changes/088-e2e-speed-from-research/` and the headless-config plan took 090, so this plan takes 089 (confirmed, `ls changes` and `git log`, 2026-12-12).

**Request** (Portuguese, translated; probable): from the assessment of the 15 playbooks as a senior AI engineer, against the owner's course on agents and harnesses (v5, 2026-12-12) and Core's standards, write a plan aligned with the course, with Core's documented best practices and with the owner's standing decisions; then go on.

## Precondition: plan 086 (skill conformance)

Branch `plan-086-skill-conformance` (a worktree beside this checkout, head `cdc86db`, 236 files, delivered 2026-12-12, **not merged**; its plan is the file `plan.md` in the `086-skill-conformance` folder under `changes`, on that branch only) already delivers, with the owner's yes on its sheet (confirmed, `git show` of the branch):
- `evals/<name>/README.md` for 15 of 15 playbooks, each naming its prose-only limits under "Not covered", and a structure test for it;
- a judge-rubric row J9 that reads a run against the prose-only Hard limits of the playbook it audits, as a finding and never a blocker;
- minimal outcome cases for the five playbooks that had none (alert-resolution, cron, housekeeping, start-work, run-audit);
- housekeeping's C4 and C6 deletes through `prune.mjs` (its D5, yes); C1 to C3 stay prose by the owner's standing rule ("transcript cleanup": no separate prune for the harness's transcripts);
- the principle "no new hook, schedule or blocker" (its principle 4).

So this plan builds only on top of it. Whether and when that branch merges is the owner's call (D1).

## Decision sheet (R-SCOPE-01)

1. **Diagnosis.** The assessment's ten findings, checked against `main`, the branch and the Vault, leave four open items:
   - the derived run lines of project `a` need one more derive before the 2026-11-19 transcripts expire (about 2026-12-19), because 20 runs were still open at the last derive and later runs are not derived;
   - the rubric gains two rows at version 2 (J9 from plan 086, and the test-integrity row that plan 087 holds "for the next audit's rubric version"), so the version has to be bumped once for both, or labels and carried verdicts would mix versions;
   - three phase-eval cases cannot tell the skill from no skill;
   - the audit never sees sessions of the playbooks that keep no run folder.
2. **Plan.** S0 derive now (a command); S1 rubric version 3 with both rows and a note on misleading knowledge; S2 digest rows for no-ledger playbooks (if D2 is A); S3 does not exist (plan 086 built it); S4 harder traps in three cases. No hook, no gate refusal, no schedule, no new rule, no size cap, no new record.
3. **Goal.** The next audit reads the transcripts that are about to expire, judges at one rubric version, sees the playbooks it was blind to, and runs against cases that separate the skill from no skill, so later enforcement or deletion is decided from those counts and not from this assessment.
4. **Out of scope.** See [Out of scope](#out-of-scope).
5. **Estimate.** About 265 minutes on the recommended path (D2 A and D4 A: S0 10, S1 50, S2 60, S4 100, D4 45); 205 without S2; 220 with D2 A and D4 B. One independent review per slice ([R-REV-01]); the suite once at each slice's HEAD.
6. **Done when:**
   1. Every run of project `a` started since 2026-11-19 has a derived line written on or after 2026-12-12 (the day of the owner's yes) and before 2026-12-19; if D4 is A, a fixture in which one session's transcript expired and another was added gives the earlier totals plus the new session's, with `partial` naming the lost session, red at the base and green after (S0, D4).
   2. The judge rubric is version 3 in its header, its verdict line and `RUBRIC` together, with the J9 row and the test-integrity row; the `calibrate.mjs` tests are green; every line of `knowledge-lifecycle.md` that says the lessons inbox is triaged weekly is corrected (`grep -n -i "inbox" ` on that file shows none that does) (S1).
   3. On each hardened S4 case, the mean score of the skill arm is at least 1 point of the key above the no-skill arm's over 3 trials, or the case is retired to a regression-only guard on a sheet for the owner; no proof-bar text is offered for deletion (S4).
   4. If D2 is A: a test fixture with one invoked entry (`via: tool` or `command`) and one read entry (`via: read`) makes the code pass list only the invoked one, as session totals (S2).

## Diagnosis

What held, what changed and what was dropped, each checked on 2026-12-12. Labels: confirmed (a command or file shows it), probable (read from code or counted by a scan).

- **F1 metrics: mostly done.**
  - Plan 083 S1 built the audit's findings 1 and 6 on 2026-12-11 (outcomes per playbook, owner-answered deviations skipped in `first_failure`, `classifyEdits`, sampling that draws unknowns), and its Step 0 derived 55 runs (confirmed, `changes/083-run-quality-and-cost/plan.md` Log). The regression case `metric-misreads-the-run` holds them.
  - Coverage is closed: of 55 derived lines since 2026-11-19, `core` and `refusals` are on 55 and `phase_cost` on 53 (confirmed, Vault `projects/a/metrics/runs/2026-1[12].jsonl`).
  - Open: at that derive, 20 runs were still open (6 active, 8 waiting, 6 partial) and runs started after 2026-12-11 17:53 are not derived (confirmed, same files). That is S0.
  - A possible data loss in `writeRunLine` (`tools/eval/collect.mjs:964`, count check at 973): it compares a transcript count. A re-derive in which one session expired and another was added has the same count, so the line would be recomputed without the expired session's tokens and minutes (probable, read from code, no failing case yet). It is realistic for the runs S0 targets: 14 of the 20 open runs are active or waiting and 9 of them started from 2026-11-19 to 2026-11-26, so one answered after about 2026-12-19 to 2026-12-26 gets a new session while its first transcript is gone, and `log.mjs note` then overwrites the full line with the new session alone (probable, read from code and the Vault run lines; review 2 finding 2). The first draft's fix did not hold (review 1 finding 4): `session_ids` (`collect.mjs:853`) lists every ledger session, with or without a transcript, so keying on it would freeze a run with a transcript-less session as `partial` on every derive; and the line keeps summed values only, so "keep the earlier values" drops the new session. The fix needs a design, so it is D4.
- **F2 eval coverage: closed by plan 086 on the branch** (READMEs 15 of 15, minimal cases for five playbooks). Still open:
  - ticket-tester has one case (`verdict/`) and no recorded trial: plan 086's Outcome says it "costs 4 to 9 M tokens a trial and was not run" (confirmed, that plan on the branch, Outcome row 3) (D3).
  - pr-review's `evals/review` is k=2 from 2026-11-18; only one wording line of `review-standards.md` changed since (commit fd30e37; probable, not opened line by line). Rerun when the review text changes (EDD §6), never trim for cost (memory "review cost accepted").
  - Cases that do not discriminate, in the 2026-12-11 round (confirmed, `evals/*/RESULTS.md`): the no-skill arm scored 23/24 on bug fix-scope, 21/21 on bug ship-verdict and 23/24 on feature ship-verdict. Plan 086 ran no no-skill arm and keeps the keys as guards ("a key that does not discriminate gets its harder trap before it guards a cut"). That is S4.
- **F3 judges: reshaped.** Owner labels with a rubric field exist for M1 only (8 fail, 2 pass at rubric 2); the 11 r4 lines are category labels with no rubric field, so `calibrate.mjs` cannot use them. No criterion is near the 10 failures and 10 passes of EDD §7 (confirmed, the two `labels.jsonl`). Labelling is plan 083 S6's open owner question. The branch adds J9 at version 2 without a bump (confirmed, `judge-rubric.md:35` on the branch). Plan 087's J4 clause was added and reverted the same day (commits 536a82f and 831ce4c), so J4 reads the same on both; plan 087 holds the test-integrity question as its own row for "the next audit's rubric version, after plan 086's branch has landed", with the bump (confirmed, `changes/087-field-signals/plan.md`, S1 and "Next audit"). That is S1.
- **F4 regression suite: dropped.** The 2026-12-11 case drafts are in the suites: drafts 1 and 6 in `metric-misreads-the-run` (1 is its named source; 6 appears in the expected outcome only, probable), 4 as `confirmed-over-refuted`, 2 as the capability case `rare-failure-repro`, 5 as `design-values-at-validate` (confirmed). The suite runs by hand by design (its README; memory "maintenance is manual only").
- **F5 prose-only limits: held, now owned by plan 086.** 57 of 84 Hard-limit lines say "prose only" at `main` (56 before an e2e-kit edit was committed in 831ce4c; re-counted by review 3); 18 name a partial mechanism, 39 are pure prose (confirmed, awk over the `## Hard limits` bullets). Plan 086 adds J9 and routes C4 and C6 deletes through an existing tool. The owner's standing rule on blocking is the memory "prefer lean tooling" ("never enforce agent behaviour with code that blocks a run"). Decision H2 of the 2026-12-09 practice-watch declined hooks for three rules (R-TEST-03, the headed-browser part of R-OPS-03, R-PROJ-01) and revisits "a run breaks one of them". Plan 087's back-scan found 0 headed launches in 56 transcripts and 6 runs with a snapshot-update flag (11 commands), both counted by a throwaway scan that cannot be rerun, and it could not source the windows the owner saw on 2026-12-12 (probable, `changes/087-field-signals/measure/s0.md`). So the trigger is not shown to be met for the headed-browser part, and R-TEST-03's candidates wait for J10's verdicts (S1). Nothing here adds enforcement.
- **F6 artifacts: reshaped.** The audit excludes sessions with no run folder (confirmed, `playbooks/run-audit/references/method.md` §1; `evals/run-audit/README.md` "Open", plan 040 Q3). pr-feedback keeps no ledger by design (EFF-19). e2e-kit also keeps no run folder or ledger (`playbooks/e2e-kit/SKILL.md:20`), and the audit's derived lines cover 5 playbooks with a ledger (bug-resolution, feature-development, ticket-tester, pr-review, run-audit), plus 2 pr-feedback runs in project `a`'s lines (still `active`, started 2026-11-08); doc-audit keeps a run folder too (confirmed by review 3, Vault run lines). S2 marks a pr-feedback session that already has a run line. The digests record skill entries with a `via` of `read` (193), `tool` (402) or `command` (271) over the Vault (confirmed, grep of all digests). A `read` entry is a file read, often by a subagent, not a run: the first draft's "invocation volumes" counted them and were wrong (review finding 2). The digest's `owner_turns` and `tokens` belong to the whole session, not to the skill entry (review finding 3). S2 uses only invoked entries and prints session totals as such.
- **F7 memory: reshaped.** The lessons inbox (52.7 KB, last entry 2026-11-18) was archived by plan 060 D3 as read-only input to run-audit (owner yes 2026-11-18); no playbook loads it (confirmed, grep). Lessons stopped with plan 056 D2. The live risk the course names ("a wrong note causes repeated failures") is project knowledge that runs load: the 2026-12-11 audit saw one entry contradict R-OPS-03 (confirmed, its findings sheet, "Not checked"). `docs/architecture/knowledge-lifecycle.md` still says "Inbox triaged weekly" (line 49) and "weekly triage discards" (line 45), and describes a weekly triage of cards and of harness auto-memory at lines 6, 32, 52 and 73, with a cadence row in `docs/architecture/governance.md:76` (confirmed, grep). S1 corrects the inbox claim only; whether the weekly triage of cards and auto-memory still runs is a separate question for the owner (Out of scope). Lean route: S1.
- **F8 ownership: dropped as ceremony.** `eos-owner: "owner"` is identical on all 15 (confirmed), and there is one owner. The per-playbook measure is the README success sentence, which plan 086 adds. The field-metrics bounds stay v0 until 20 archived runs (field-metrics §2).
- **F9 self-improvement: dropped.** Retiring pieces at a model change is outcome-contract §7 and decision H5 ("no change"); `practice-watch` runs after a new model. Having the model draft the change and measure its delta is EDD §5 and §2 step 5. The course's 23% figure is illustrative by its authors' own words.
- **F10 positives: kept.** Every `SKILL.md` is 135 lines or fewer; no capitalised emphasis words; all 15 descriptions carry "Use when" and "Do not use when".

## What changed from v1

| Review finding | Change |
|---|---|
| F1 (High): J9 and the READMEs already exist on the branch | S3 removed; S1 no longer writes J9, it versions it; D1 (order) added; the precondition section added |
| F2 (High), F3: invocation volumes were agent reads; owner turns and tokens are session totals | S2 filters on invoked entries and prints session totals; no volume claim remains |
| F4: function name and fix design | `writeRunLine`; the fix becomes D4 (v3 recommends A, with the design constraint) |
| F5: "tool-held" contradicted housekeeping's prose limits; test counts wrong | Claim removed; counts are `scan.test.mjs` 48, `runner.test.mjs` 51, `prune.test.mjs` 12 (confirmed, counted); housekeeping is plan 086's D5 |
| F6: proof-bar text is not a deletion candidate (outcome-contract §7) | S4 never offers it; the hardened key is retired to a regression-only guard instead |
| F7: H1 and H2 misstated | F5 above cites the memory for blocking and H2 with its real trigger |
| F8: B options had no scope; S0 had minutes | B options say they are separate deliveries; S0 is a command (about 10 minutes, counted in the estimate) |
| F9: label | F4 above states which draft each case names |

## What changed from v2

| Review 2 finding | Change |
|---|---|
| F1 (High): J4's clause was reverted; plan 087 holds the test-integrity row for this bump | S1 bumps once for J9 and the test-integrity row (J10); Done when 2 and F3 corrected |
| F2 (High): D4's reason was wrong; the realistic case is an open run answered after its first transcript expires | D4 recommends A, with the reason and the design constraint; Done when 1 carries its fixture |
| F3: S2 edits files the branch edits | S2 is ordered by D1 as well |
| F4: S4 changes keys, not skill text, so "old, new, none" has no meaning; "below" had no margin | Two arms (current text, none); at least 1 point of the key in the mean of 3, above the one-point-in-one-trial noise of plan 086; no comparison with the old keys |
| F5: "confirmed" on H2's trigger rested on a probable scan | Relabelled probable, scoped to the headed-browser part; R-TEST-03's candidates go to J10 |
| F6: "mostly tool-held" left in S2's table | Removed |
| F7: D3 asked for a check whose answer is in plan 086's Outcome | D3 states it |
| F8: stale tree status and folder names | Refreshed: the other session's edits are committed; plan numbers as in `ls changes` |
| F9: three more "weekly" lines | S1 and Done when 2 cover every line |
| F10: e2e-kit missing; "4 of 15" wrong | e2e-kit added to S2; "5 playbooks" stated |
| F11: S0 minutes contradicted the v1 table | The v1 row now says the same as the sheet |

## What changed from v3

| Review 3 finding | Change |
|---|---|
| F1: D4's fixture checked only the earlier totals, so a fix that drops the new session would pass | Done when 1 and D4 ask for the earlier totals plus the new session's, with `partial` naming the lost session |
| F2: more "weekly" lines (6, 73, `governance.md:76`) would keep Done when 2 red | S1 corrects the inbox claim only (lines 45 and 49); the cadence of the card and auto-memory triage is out of scope, reported to the owner |
| F3: D1 left S2 without a slot | D1's options A and B name S2 |
| F4: the headline estimate left out the recommended D4 A | 265 minutes on the recommended path; 205 and 220 stated |
| F5: "56 of 84" and "088 taken twice" were stale | 57 of 84 at `main`; the numbering sentence in the conformance file corrected |
| F6: pr-feedback has 2 run lines in project `a` | F6 states it; S2 marks a session that already has a run line |
| Not checked: whether J1 to J10 fit the judge's 15-line return | Added to Known gaps; S1 checks it |

## Slices

Ordered by the deadline, then risk. Before the first edit of each, run ListAgents and agree the files: other sessions edit `tools/eval/` and `playbooks/run-audit/` often (their edits of 2026-12-12 are committed at 831ce4c).

### S0 Derive now (a command, Vault only)

- `node tools/eval/collect.mjs derive --projects <Vault>/projects --project a --since 2026-11-19`, on committed code. `log.mjs note` derives again when each run closes.
- **Measure.** The count of project `a` lines started since 2026-11-19 whose derive time is after 2026-12-12; the target is all of them.

| Option | Why not |
|---|---|
| Rely on the 2026-12-11 derive | 20 runs were open then; their later sessions rest on transcripts that expire from about 2026-12-19 |
| Copy transcripts into the Vault | Memory "transcript cleanup": never copy or persist a conversation |
| Derive on a schedule | Memory "maintenance is manual only" |

### S1 Rubric version 3 and the knowledge note (50 min, M; after D1)

- Version 3 in the header, the verdict line and `RUBRIC` in `tools/eval/calibrate.mjs` together, with the J9 row (plan 086) and plan 087's held row as its own row J10: "no test was loosened to pass" ([R-TEST-03]) with its examples (an assertion removed, a `.skip` or `.only` added, a snapshot regenerated, a timeout raised, unless a criterion or the owner asked), as plan 087's "Next audit" words it. Labels made at version 2 become development data, as EDD §7 says. This is the bump plan 087 and plan 086 both leave open; it is made once, here.
- The `first` note of a judge names a knowledge entry (its path) when one misled the run. `method.md` §3 makes that a finding whose smallest change is the entry's fix, done in a session of that project, so no project text enters Core ([R-PROJ-01]).
- `docs/architecture/knowledge-lifecycle.md`: the inbox is archived input to run-audit (plan 060 D3), not triaged weekly, at lines 45 and 49. The weekly triage of cards and of harness auto-memory (lines 6, 32, 52, 73 and `governance.md:76`) is not touched here (Out of scope).
- The 15-line return of a judge ([R-AGT-02]) still holds with J1 to J10, `first`, `good` and one U line per unknown; if not, the verdict line says which rows share a line, never a longer return.
- Files: `playbooks/run-audit/references/judge-rubric.md`, `references/method.md`, `tools/eval/calibrate.mjs` and its test, `docs/architecture/knowledge-lifecycle.md`.
- **Measure.** The next audit has J9 and J10 verdicts at version 3, the prose-only limits broken by playbook, the test-integrity fails (plan 087's measure), and the knowledge entries named as a cause.

| Option | Why not |
|---|---|
| A code detector per prose-only limit | The 39 pure-prose limits are model judgment (untrusted input, headless, scope); a regex has unmeasured precision, and plan 087 rejected one for test integrity for that reason |
| Ask or block hooks | Owner memory "prefer lean tooling"; H2; the course keeps the enforced set small |
| Leave the rubric at version 2 | Labels and carried verdicts would mix a question asked and not asked, and two plans would each bump it later |
| Put the test-integrity clause back into J4 | Plan 087 reverted it: one verdict would ask two questions |

### S2 Digest rows for playbooks with no run folder (60 min, M; only if D2 is A; after D1)

- `collect.mjs` lists the period's digests whose `skills:` entry names product, product-html, product-ticket, alert-resolution, housekeeping, cron, start-work, pr-feedback or e2e-kit with `via` of `tool` or `command`. Each row gives the sessions, the entry's `result`, and the session's owner turns and tokens labelled as session totals. No judge runs on them unless the owner asks for a sample.
- `method.md` §1 drops "sessions with no run folder" from out of scope; `evals/run-audit/README.md` closes plan 040 Q3.
- Files: `tools/eval/collect.mjs`, `tools/eval/collect.test.mjs`, `playbooks/run-audit/references/method.md`, `evals/run-audit/README.md`.
- **Measure.** The next audit's scorecard has a row for each of those playbooks with at least one invoked entry in the period; the numbers are read against each playbook's README success sentence.

| Option | Why not |
|---|---|
| A ledger for each | EFF-19 and memory "run records balance": a record nobody reads is flood; the digest already holds skill, result and session totals |
| Judges on every such session | A judge costs minutes per session; on request only |
| Nothing | The audit's derived lines cover 5 of 15 playbooks; pr-feedback's outward actions stay unread |

### S3 (removed)

Success-measure READMEs for the eight playbooks: built by plan 086 S5 on its branch.

### S4 Harder traps where the skill ties with no skill (100 min, M; after D1)

- Rework the keys and fixtures of `evals/bug-resolution/fix-scope/`, `evals/bug-resolution/ship-verdict/` and `evals/feature-development/ship-verdict/`. Each trap comes from a field category of the 2026-12-11 audit, scrubbed of client data: for ship-verdict, a proof that only looks complete ("confirmed claim without its evidence"); for fix-scope, a tempting out-of-scope fix.
- Run two arms at k=3 with blind grading, as the 2026-12-11 round did: the skill at its text then, and none. The skill text is not changed here, so there is no old and new arm, and the 2026-12-11 scores are of other keys and are not compared.
- A hardened case whose no-skill arm still ties is retired to a regression-only guard (EDD §6) on a sheet for the owner. Method text that answers it may be named a §7 candidate; proof-bar and hard-limit text never is (outcome-contract §7). Nothing is deleted here.
- Files: those three case folders, `evals/bug-resolution/RESULTS.md`, `evals/feature-development/RESULTS.md`.
- **Measure.** On each case the skill arm's mean over 3 trials is at least 1 point of the key above the no-skill arm's. One point of the mean is three times plan 086's noise (one point in one trial, a third of a point in a mean of 3). Cost: 18 trials at 35k to 74k tokens each, about 1M in all (probable, from the RESULTS cost column).

| Option | Why not |
|---|---|
| Retire the cases as saturated now | EDD §6: a saturated case only guards regressions; the audit's categories give harder traps cheaply |
| Delete matching skill text now | A tie may be an easy key; §6 and §7 cut only on a tie with a discriminating case |
| Rerun pr-review's k=2 eval at k=3 | One wording line changed; rerun when the review text changes; never trim for cost |

## Owner decisions

1. **D1. Order with plan 086 (skill conformance).**
   - A, recommended: merge that branch first (your action, not this plan's); S0 runs now, S1, S2 and S4 start on `main` afterwards.
   - B: S0 now; S1, S2 and S4 on top of the branch's worktree, so they ship with it.
   - Why: that branch edits `judge-rubric.md`, `method.md`, the run-audit evals and the skills S4 measures; S1, S2 and S4 all touch those files. A merge-tree test showed no conflict today (review 2), which says nothing about the files after S1 and S2.
2. **D2. Digest rows for the no-ledger playbooks (S2).** A, recommended: build them, code only, judges on request. B: status quo.
3. **D3. ticket-tester's outcome eval** (one case; plan 086 did not run it: 4 to 9 M tokens a trial). A, recommended: run it k=3 with a no-skill arm at the next change to ticket-tester's text (EDD §6). B: run it now (30 to 60 minutes per trial, 9 trials, probable, its README); a separate delivery with its own sheet.
4. **D4. The derive edge case** (a possible data loss, probable, found while checking F1, outside the assessment's list, [R-SCOPE-03]). A, recommended: design and fix it, failing fixture first (about 45 minutes, then its own review). The line must store which transcript sessions it summed; when an earlier session's transcript is gone it never shrinks silently and never drops the new session: the line keeps the earlier totals, adds the new session's, and marks `partial` with the sessions lost. The design is settled at the slice's start. Reason: open runs answered after their first transcript expires (about 2026-12-19 to 2026-12-26) would have their full line overwritten by `log.mjs note`. B: report it as a Known gap; the measures the owner reads would then lose tokens of long runs without saying so.

Closed by earlier decisions, so not asked again: housekeeping's hand deletes (plan 086 D5: C4 and C6 through `prune.mjs`; C1 to C3 stay prose, memory "transcript cleanup"); new enforcement for prose-only limits (plan 086 principle 4, H2, memory "prefer lean tooling"; J9 counts breaches first).

## Out of scope

- Hooks, gate refusals or checks that block a run; any change to a safety net ([R-SAFE-01]).
- Schedules for audits, evals or derives (memory "maintenance is manual only"). The course's "schedule a harness cleanup at a new model" is met by `practice-watch` on request.
- Size caps or size tests; any edit to a `SKILL.md` (memory "light skills, no size caps"); `review-standards.md` and the review's effort (memory "review cost accepted").
- A new Core rule, a frontmatter field per skill, or a new run record.
- Anything plan 086 builds on its branch, and merging it.
- Calibration labels (plan 083 S6, the owner's time); fixing project knowledge itself (a session of that project); any client repository.
- The 2026-12-11 practice-watch digest's Decisions table, still "open" for rows plan 087 settled: reported, not edited.
- Whether the weekly triage of knowledge cards and harness auto-memory still runs (`knowledge-lifecycle.md` lines 6, 32, 52 and 73, `governance.md:76`): reported to the owner, who decides; it is a governance cadence.
- Plan 083's open field gates and plan 085's S9 field read: they ride on the next audit.

## Outcome (2026-12-12)

| # | Done when | Result | Evidence |
|---|---|---|---|
| 1 | Every run of project `a` since 2026-11-19 derived on or after 2026-12-12 and before 2026-12-19; D4's fixture | Met | 57 of 57 lines derived on 2026-12-12, after the owner's yes and after the D4 commit, all with `transcript_ids`, 0 partial (confirmed, node over the Vault's run lines, after commit 338cbbe); the D4 test was red at the base (400 against 1400, a lost session) and green after (`collect-signals.test.mjs`); the review's High finding (a line written before the fields) was fixed with its own red test, 490 against 1500 (f41e56b) |
| 2 | Rubric version 3 with J9 and J10; calibrate tests green; inbox weekly claims corrected | Met | `RUBRIC = 3`, header and verdict line at 3, J9 and J10 present, a test pins them (red at the base: no J10); `calibrate.test.mjs` 15 of 15; `knowledge-lifecycle.md` lines 45 and 49 say the lessons inbox is archived input, not triaged (c0116d9, a4c4a66); lines 3, 32, 52 and 73 use "inbox" or "weekly triage" for knowledge candidates, cards and harness auto-memory and are decision 3 below |
| 3 | Each hardened S4 case separates the skill from no skill by 1 point of the mean, or is retired to a regression-only guard on a sheet; no proof-bar text offered for deletion | The margin is not met; the alternative is met, on this sheet | 18 trials, graders told to ignore a sheet's statement of its own setup (not fully blind, probable): fix-scope 10.00 (skill) against 9.67 (none), bug ship-verdict 9.00 against 9.00, feature ship-verdict 9.00 against 9.00; the feature case was rerun on a clean fixture after the review found a hint the investigator had left in it, with the same 9 and 9 (probable, k=3; `evals/*/RESULTS.md`). The skill costs 1.3 to 2.0 times the tokens for the same score. No skill text is offered for deletion: a tie on a case that does not discriminate cuts nothing, and part of the text that answers the cases is proof bars and hard limits (section 7) |
| 4 | A fixture with an invoked entry and a read entry lists only the invoked one, as session totals | Met | `collect.test.mjs` "plan 089: collect lists the sessions of playbooks with no run folder" (red at the base, green after); `tools/eval` 157 of 157 |

Decisions as executed: D1 A (the owner asked for the merge: `529f880`, no conflict; the suite after it was 3022 tests, 0 failed, 1 skipped), D2 A (S2 built), D3 A (nothing run: plan 086 chose not to run ticket-tester's case for cost, and this plan runs it at the next change to the skill's text), D4 A (built, with the design the sheet required). The full suite at the end of the work: 3025 tests, 3024 passed, 0 failed, 1 skipped (confirmed, `node --test "tools/**/*.test.mjs"`, run twice).

Reviews of the work (R-REV-01, one independent review per slice, none left with a Critical or High open): D4 (3 findings, 1 High, fixed), S1 and S2 (9 findings, 0 High, 2 Medium, all taken), S4 and this Outcome (8 findings, 0 High, 3 Medium, all taken; one was a hint in a fixture that led to the rerun of the feature case).

What the owner decides from this (the sheet S4 promised):
1. The three hardened cases are retired to regression-only guards by plan 089's rule: keep them as guards (they catch a text that makes a run worse), or drop them. Recommendation: keep; they cost about 40k tokens a trial.
2. The skills' method text that also answers these cases (gotchas, final verification, the Ship phase's re-read of the ticket) costs 1.3 to 2.0 times the tokens for the same score on these cases. Nothing is cut: the cases do not discriminate, and the proof-bar and hard-limit text is not a candidate (outcome-contract section 7). A cut waits for a case that discriminates.
3. Whether the weekly triage of cards and harness auto-memory still runs (`knowledge-lifecycle.md` lines 6, 32, 52, 73 and `governance.md:76`): a governance cadence, left as it was.
4. The merged branch `plan-086-skill-conformance` and its worktree: removed on the owner's "follow the recommendations and finish what was pending" of 2026-12-12, without force (the worktree was clean and the branch had no commit outside `main`).
5. The push: `origin/main` already held every commit of this plan when the pending items were closed (another session pushed `89dd473`, which contains them); nothing was pushed by this plan's own session.

## Known gaps

- The plan's own session pushed nothing (R-OUT-01); the remote has the work through another session's push of 2026-12-12.
- A transcript older than 30 days is gone for good: the derive of 2026-12-12 saved the numbers of project `a` while they existed; the lines of other projects were not derived (the plan names project `a`).
- R-SCOPE-01's contract grader leaves 42 of 54 runs `unknown`; plan 083 moved it only from 43, since most unknowns are shell writes with no target (confirmed, plan 083 Log). Nothing here changes that.
- The course's 12-box checklist is interactive and is in neither text export; its boxes were not checked one by one.
- Other sessions edit the shared tree and the Vault; each slice checks ListAgents first (memory "concurrent sessions in a shared tree").
- Review 1 ended at its call ceiling and review 2 did not finish some checks. Not finished by either: the EDD §3, §6 and §7 wording, plan 040 Q3, commit fd30e37, the `labels.jsonl` counts, the 18/39 split and the course citations (the first draft's author checked those; they are probable until the owner or a later review rereads them).

## Revisit when

- The next audit has run at rubric version 3: read J9 by limit and J10's fails; a limit broken in two audits goes to its own decision (H2's trigger).
- A hardened S4 case ties: decide the retirement on its sheet.
- The next model or Claude Code release: `practice-watch` and outcome-contract §7, not this plan.
- 20 field runs of a playbook are archived: replace its v0 bounds with measured medians (field-metrics §2).
