# Plan 075: short changes pay for the change and its proof, not for what surrounds them

Status: approved by the owner on 2026-12-09 ("Implemente todas as fatias de ponta a ponta, em paralelo se possível ... Commit e mande para remote"), who also asked to commit and push. Scope of this delivery: the Core slices 1 to 10b; the project packages P1 to P5 are written for a session opened in the client project ([R-PROJ-01]), the owner's configuration C1 to C3 and the owner-decides items O1 to O15 are not part of it. Drafted 2026-12-08, after the owner said the skills still feel slow "even for short changes (two lines)" and asked for one plan from the seven audits of the 2026-12-07 and 2026-12-08 runs of the audited client project: the first audit's independent review, audits A (critical path), B (tests, stacks, processes), C (guidance), D1 (bug-resolution, e2e-kit), D2 (feature-development, product) and D3 (ticket-tester, PR playbooks, `_shared`). Their scripts and outputs stay outside Core, as plan 073's did. Size L ([R-DEL-05]): eleven Core slices, five project packages for a session opened in the client project ([R-PROJ-01]), and three items of the owner's configuration. Every slice stops and reports ([R-DEL-02]). A slice that changes only Markdown takes one review round; a tool slice takes the normal rounds ([R-REV-01]). Each claim below is labelled confirmed (counted or read) or probable (inferred or summed); every cited line of Core text was re-read for this plan, and claims that could not be re-read were dropped.

The owner's constraints, from the same request. Every item was checked against them (`plan-risks.md`, which stays outside Core as plan 073's did: it is in the owner's scratchpad):
1. **Do not stiffen the skills.** No new exact line, count, time or command as a rule. Efficient behaviour comes from intent at the step, a default with a recorded exception, facts a tool derives, and read-only audit after the fact. No new hook; nothing blocks a run.
2. **Core is agnostic** of project, repository, tool, vendor and machine. A project or machine fact goes to the Vault as a project package.
3. **Quality is not for sale.** Red at the base then green; the full suite once per delivery at the shipping HEAD (plan 073 decision 5); independent deep-tier reviews (owner memory "review cost accepted"); [R-EVID-01]; the safety rules; the fidelity stop of plan 056. Anything that lowers a proof bar is listed for the owner and not scheduled.

## Why (measured on the runs of 2026-12-07 and 2026-12-08)

- **The change is a small part of a short run.** In the smallest bug run (a one-argument product change, 3 unit tests added), making and judging the change took 26 of 166 minutes and $7.5 of $25.2; proving it 33 minutes and $6.5; process overhead 12 minutes and $6.8; waiting 77 minutes (owner 53, machine 24); rework from tool bugs 18 minutes and $3.2. The edit itself took 5 seconds, red to green 16 seconds. (confirmed: transcript, audit A.1)
- **The main thread is the dearest executor.** It was 64 to 72 % of bug-run money. It ran on the deep tier in 15 of 16 bug runs since the tier line was added, started at about 89k tokens before its first tool call and averaged 216k to 223k; its cache reads alone were 41 % of the money of three bug runs. A main turn cost $0.072 against $0.030 in the fix subagent. The tier line (`_shared/run-contract.md:12`) was acted on in 1 of 33 deep-tier session-runs; plan 073 slice 2a found the cause outside Core, in the launcher's model flag. (confirmed)
- **The full suite took 22 to 36 minutes against 13 to 14 clean.** Causes: a project binding never verified (31 files failed to load: project configs and environment), and two tool defects: `tools/run-state/verify.mjs:545` compares the 40-character HEAD of the base tree with a 12-character base SHA, so the base rerun always throws; `verify.mjs:193-205` keeps the last failing file as current and turns every console-block bullet after it into a failure ("133 failing"). The suite found no failure caused by a change in 6 runs; it stays. (confirmed)
- **Final verification re-proved what was already proven.** Step 20 reran red, green, related checks, typecheck and lint at a HEAD the fix agent had proven 26 minutes earlier: 9.3 minutes on the critical path (EFF-08 regressed; plan 064's reuse by tree never landed). QA re-ran criteria already green N of N at the same HEAD (25 seconds to 3.9 minutes). `verify.mjs checks` fills only `<path>`, `<files>` and `<url>` (`verify.mjs:125-126`) and refused bindings with other placeholders; each run hand-wrote a filled copy and reran (4 to 7 minutes). (confirmed)
- **Waits a recorded fact would have removed.** A stack-ready line this dev server never prints (waits of 14.5 and 10 minutes, of which about 8 and 9 were waits on the missing line, probable); a port and memory held by another session on the same machine (a 9-minute queue; a 20-minute crash at 29 of 36 GB committed); attachments named but not opened at intake (about 46 minutes of reproduction in one run, three rounds where the answer was in an attachment). (confirmed waits; probable shares)
- **Text that mandates what the model would not choose.** "The map is always a dispatch, however small the ticket" (`feature-development/SKILL.md:66`); G-VALIDATE stops on any "file or defect outside the plan" (`SKILL.md:89`, `_shared/hyper.md:57`): it stopped 5 of 16 feature runs, and one session ended there; the go-ahead's fresh-session sentence (`bug-resolution/references/phases/p3-go-ahead.md:9`) was printed on 34 sheets and taken 0 times; the ticket comment is rendered every run and was posted in about 1 of 3, declined in 5 of the last 6. (confirmed)
- **What the models follow.** Lines that name a concrete action at the moment the model takes it were followed (one invocation with a repeat flag, one stack per commit, chained ledger lines, the fresh-session offer at the feature plan). Lines that ask the model to report on or interrupt itself were not (the tier line 1 of 33; the context suggestion 0 of 3). Mandatory text is executed literally. (confirmed on these runs; probable as a general claim)
- **The owner asks what a verdict means.** 13 of 41 bug runs that reached the go-ahead had an "are we sure / make sure it works" turn; 9 such turns in 7 ticket-test runs. One cost 21.8 minutes and $6.2 of re-verification. (confirmed)
- **Context every run pays.** bug-resolution P0 prints the whole run contract (40.5k characters, §4 alone 21.9k) although `p0-start.md:24` reads it by section; ticket-tester, pr-review and doc-audit load it whole too (their SKILL tables). `tools/playbooks/phase.mjs` already prints single sections. (confirmed)
- **Records the tools could write.** 59 to 73 main calls per bug run touch the ledger tools, 10 to 24 of them only to record; 26 of 67 files of the one-argument run were read back by no model (probable, heuristic). A deviation check written by hand on every late sheet (`_shared/sheets.md:17`) was done in 0 of 17 ticket-test runs. (confirmed counts)
- **Core names one project's facts and tools in about 30 places**: one project's medians of active minutes in `_shared/estimating.md:13-22`, a mobile width in `ticket-tester/references/checks-and-proofs.md:35`, a PR host's status string at `:8`, the owner's IDE host in `_shared/workspace.md:10-15`, a component library in `e2e-kit/references/ui-traps.md:29`, one machine in `feature-development/references/tests.md:27`. (confirmed by grep)
- **The kit loses what runs build.** All three bug runs closed `partial` at the ship sheet, so their Kit retro never ran and their ticket specs stayed untracked; one ticket's helper is imported by 12 specs of two later tickets. (confirmed)

## Decisions this plan takes where the audits disagree

| # | Conflict | Decision | Why | What would change it |
|---|---|---|---|---|
| 1 | Main tier: the contract's "say so once" line, the owner's launcher, or a tool that prints the mismatch | The launcher (configuration C1). Core deletes the self-report clause and its copy; no new tool line now | The line was acted on 1 of 33 times; the cockpit's tier alert fires and was not acted on; plan 073 slice 2a measured the cause in the launcher flag | After C1, `collect.mjs` still shows main threads off their tier: then `ledger.mjs new` prints the session's model beside the skill's tier, a tool fact |
| 2 | Under hyper, fold non-credential pre-flight items into the fidelity question | Owner decides (O1), not scheduled | It changes plan 072's decision and `hyper.md:49`; no proof bar falls (the judge still reads the pre-flight items), but a wrong tenant wastes a reproduction | The owner's yes; more runs in which every such item is answered as recommended (5 of 5 so far) |
| 3 | The plan sheet carries decisions only | Scheduled as presentation (slice 6): every open question stays, owner-decides and build-changing ones first; per-AC files, tests and rows are cited from the map. Turning questions into a list of defaults stays the owner's (O11) | No question is removed ([R-ASK-01], "never a silent default"); sheets doubled after the plan draft moved to a subagent; 10 of 13 answers took every default | An answer at the plan that needed a detail the sheet no longer shows |
| 4 | Map and plan as one dispatch (C) against the call ceiling (D2) | A default with an exception: one investigator maps and drafts only when the ticket names its files and links no design frame | Map agents used 51 to 74 calls; merged, most first runs would reach the ceiling and pay a hand-over; the gain is in 2 to 4 of 13 first runs | Merged dispatches returning `ceiling` (slice 1 counts them), or a replay where more runs qualify |
| 5 | Start the full suite earlier (D2 in feature, B in an idle bug window) | Owner decides (O2). Scheduled instead: suite surprises leave the main thread (slice 4), and facts that let a run order its waits (package P2) | Decision 5's words are "at the HEAD that ships, after the e2e and the dev server have stopped"; the feature variant claims equivalence across spec-only commits | The owner's yes |
| 6 | Mobile runs as a project fact | Scheduled (slice 10b and package P3): Core names no width; viewports come from the project maps and the design's frames; a silent map is an open question at the plan | A width in Core is one product's fact; plan 074 slice 3 already moved viewports for layout | Dropping phone runs where a product has phone users stays the owner's (O10) |
| 7 | Ticket comment: render always (D3) or only when asked (D1, D2) | Only when asked, or when the project's conventions say the team comments; otherwise one line offers it; nothing posts without the request; an unanswered offer holds no run open (slice 5) | Posted in about 1 of 3, declined in 5 of the last 6; runs stayed open 12 to 15 minutes on it; [R-OUT-01] is unchanged | The owner wants the body shown every time |
| 8 | Verdict first: D1, D3, A and EFF-31 overlap | One sentence in the shared owner-message rules, and each template's first slot becomes the verdict slot (slice 5) | EFF-31 exists for ship sheets and final messages, yet the templates place item 0 and "Safe to ship" lower, and templates are executed literally | The re-verification turns do not fall (slice 1, question 6) |
| 9 | A compaction or fresh-session offer at the go-ahead (C) against the existing line taken 0 of 34 (D1) | Delete the go-ahead line; add no offer. The feature plan's offer (taken when offered) stays without its dated percentage | The moment-tied offer already exists at G2 and the owner never took it; the cockpit's context alert is the signal ([R-CTX-01] unchanged) | The owner asks for the offer back |
| 10 | A general efficiency rule in `rules/delivery.md` (C's R-COST-01) | Rejected; each "always" line that becomes a default carries its own intent at its step | EFF-29 asks a measured gain before a new rule; C's own data shows concrete lines at the step are followed and general lines are not | An eval or replay where a general line changes the model's choices |
| 11 | Ledger bookkeeping worth $1.3 (review) or $0.5-1 (C) | C's count (10 to 24 pure record calls); the lever is fewer lines to write (slice 7), not batching text | EFF-06 already exists and is followed | — |
| 12 | Compile "about 15 minutes" (review) or a wait on a line the server never prints (B) | B: the ready signal is a project fact (P2); Core loses its "about 10 minutes" | Log times show the server ready in under a minute and the bundle served within 6 minutes | A log showing a real compile of that length |
| 13 | Drop the second knowledge look-up (D3) or add one at an unexpected failure (review) | Replace the fixed second moment with the unexpected failure: the same count of look-ups, aimed where the cause was written | 2 entries named the exact load-failure cause and no run opened them; the pre-sheet look-up used 1 entry in 18 | Look-ups at failures that never find an entry |
| 14 | feature-development's Run records as a pointer to the contract (D2) or kept (plan 073) | Kept; only "Verify first" and "Evaluation only" leave the always-read text | A pointer loads contract §4 (21.9k) into the main thread, which plan 073 kept free of the contract | — |
| 15 | Continue an agent by its ID instead of a ceiling hand-over (D1, D2) | Rejected | Plan 073 slice 2a measured a hand-over cheaper in 26 of 28 cases | A new measurement on today's agents |
| 16 | The QA judge only on a Critical or High (D1, D3) | Owner decides (O4), not recommended | Plan 074's review dropped it: a mis-rated High could pass | — |
| 17 | Reuse another session's suite baseline at the same SHA (review, C) | Owner decides (O3), not scheduled | A tool can check SHA, command and lockfile, not the environment: two runs at one base SHA recorded 31 and 16 load failures | A baseline line that records its environment's fingerprint |

## The findings, merged and ranked

By minutes and dollars per run times the runs affected; "bug" is a short bug run. Gains are probable sums of measured parts.

| Rank | Finding | Min / run | $ / run | Runs affected | Goes to |
|---|---|---|---|---|---|
| 1 | Main thread on the deep tier over a large context | 0-3 | 7-9.5 bug; about 4 per ticket-test lot; main threads are 47 % of feature spend | every session launched on the deep tier | C1; slices 8, 5, 6 shrink what it carries |
| 2 | Full suite under an unverified binding, and the two `verify.mjs` defects | about 15 (8-22) | 1-1.5 | every run with a suite | P1; slice 2 |
| 3 | Owner waits at the stops kept by decision | 15-70 | 0 | all | not fixed by Core (see the end); O1; slice 5 cuts the re-verification part |
| 4 | Attachments named but not opened | 60-90 in one run; 10-20 on average | 2-6 | tickets with attachments | P3 |
| 5 | Final verification re-proves at the same HEAD; unit rows wait for the stack | 9.3, up to about 20 with the compile overlap | 1-2 | every bug run | slices 2 and 4 |
| 6 | Parallel sessions share one machine's memory and port | 9-20 on parallel days | 0 | parallel days | P2, C2, slice 1 counts it |
| 7 | Waiting on a ready line the server never prints | 9-12 in 2 of 3 runs | 0 | runs with a local stack | P2 |
| 8 | G-VALIDATE stops on a file the change needs | about 20 of owner wait when it fires; once the rest of a run | 0 | 5 of 16 feature runs | slice 6 |
| 9 | The verdict sits below the fold, so the owner asks | 5-20 when it fires; 2-5 on average | 1-6 when it fires | 1 in 3 bug runs; 7 of 17 ticket tests | slice 5 |
| 10 | Bindings with placeholders the verify tool does not fill | 4-7 | 0.3-0.6 | every bug run of the project | P1 |
| 11 | Records written by hand that a tool can derive | 3-6 | 1-2 deep, half on balanced | every ledger run | slice 7 |
| 12 | The run contract printed whole at entry | 0 | 0.3-1.4 per session | every bug, ticket-test, pr-review, doc-audit run | slice 8 |
| 13 | Suite surprises investigated on the main thread at 250k to 367k | 2-5 | 1.5-2.5 when it surprises | runs whose suite surprises | slice 4 |
| 14 | QA re-proves rows already confirmed at the HEAD | 0.5-4 | 0.1-0.5 | every QA layer | slice 4 |
| 15 | Ticket comment rendered every run; the run held open on it | 1-2, plus 12-15 open | 0.3-0.5 | about 2 of 3 shipping runs | slice 5 |
| 16 | Kit specs untracked after `partial` closes; shared helpers unpromoted | 3-7 per later proof (kit eval, probable) | small | later runs on the area | slice 9, P5 |
| 17 | Feature map and plan as two deep cold starts | 3-4 | about 1 | 2 to 4 of 13 first runs | slice 6 |
| 18 | Estimates from stale Core tables | indirect | indirect | 13 of 13 ticket tests; 4 of 4 PR reviews | slice 8 |
| 19 | Equivalence written five times | 0 | about 3k characters per proof agent | every proof agent | slice 4 |
| 20 | Related checks run at the base before the first edit | 1-3 | small | every fix | slice 4 |
| 21 | Hyper stop check written as a file when no stop holds | about 1 | 0.1-0.3 | 20 of 23 hyper runs | slice 5 |
| 22 | Project, tool and vendor facts in Core text | 0 | 0 | constraint 2 | slices 10a and 10b |

## Slices

Order by gain over risk: the owner's configuration C1 and package P1 first (the largest money and minutes, no Core risk); then slice 1, because the baseline must be derived before the transcripts of these runs are cleaned; then the tool fixes before the text that relies on them ([R-TEST-01]). Slices 1 to 10 belong to a session opened in Core; packages P1 to P5 to a session opened in the client project ([R-PROJ-01]).

For each text edit: the intent of the new wording in one sentence, what it deletes, and the net change in words (negative is fewer). Word counts were measured for the deletions and estimated for the additions.

### Slice 1: measure first, read-only (Core session, 120 min)

Counters computed after the fact by `tools/eval/collect.mjs` over transcripts and ledgers, per run window (`windowCost`, `collect.mjs:409`). No hook, nothing blocks. Each starts from a failing fixture test.

1. `same_proof_same_head`: a check call whose normalised command equals an earlier passing call of the session with no edit or commit between them; count, minutes, pairs.
2. `refused_calls`: hook denials and tool refusals by signature, with the seconds to the next call; denials of commands that only mention a runner (no runner invocation) counted apart.
3. `suite_runs_per_head`: suite runs per shipping HEAD, and whether a quick refusal preceded an extra one.
4. `stack_starts_and_idle`: stack starts per commit, restarts after a crash, start to ready, ready to first use, last use to stop.
5. `wait_ended_by_timeout`: waits whose notification says expired, or whose loop ended without a match.
6. `heavy_overlap_machine` and a `parallel_sessions` flag per run window: suites and stack lifetimes of different sessions of the machine that overlap, with the memory-failure signatures the project's environment map lists (Core ships only generic ones).
7. `owner_turns_per_gate`: owner turns between a waiting gate and its answer line beyond the first; the re-verification signal without matching any language.
8. Beside every comparison: the main thread's model per run window (exists: `main_models`), the subject's size from git (product files and lines; reported, never a cap), and `knowledge_hits` named "cited knowledge", since it counts only cited evidence (`tools/run-state/kpi.mjs:50`).
9. The baseline of the audited project's runs since 2026-11-24, persisted in its Vault metrics as plan 073 slice 0 did; a generic summary in this plan's log.

Text edits: none (net 0 words).

Done when:
- each counter has a fixture test that failed before it and passes now;
- a run over the 2026-12-08 sessions reproduces the audits' counts (two runs with a second suite at one HEAD; one wait ended by timeout in each of two runs; one cross-session overlap with one memory failure);
- the baseline is in the project's Vault metrics, and `node --test tools/eval/` passes.

Guard: none touched; read-only.

### Slice 2: the verify tool proves once and stops throwing (Core session, 120 min)

Tool fixes in `tools/run-state/verify.mjs`, each from a failing test in `verify.test.mjs`:

1. The base rerun accepts the base SHA by prefix, as `baselineOf` already does (`:236` against `:545`).
2. Console blocks are not failures: the current file resets at every file line of the runner's output, and a console bullet names no test (`:193-205`).
3. The test file put into the base tree for one run is restored byte for byte (`readIf` at `:37` normalises line endings before the restore at `:429`; the run notes found the base tree left changed).
4. A base SHA missing from `state.yaml` is taken from git (the fix branch's merge base with the PR base) and printed, and the base tree must match it, instead of a refusal the run works around (EFF-07, [R-ART-02]).
5. `checks` reuses a row recorded passing at the same HEAD, with a clean tree and the same command, and prints `reused <evidence id>`; the regression's red at the base is reused from G1's record when the test file is unchanged and the base SHA is G1's (`bug-resolution/references/phases/p4-fix.md:14` already says that record holds). The tool checks the equality; the model never claims it.

Text in the same commit (plan 073: a tool change removes its restatements): none restates items 1 to 4; item 5's equality is written once in slice 4. Net 0 words.

Done when:
- each fix has a test that failed before it;
- a fixture with a console block after a passing file reports only the real failures, and a base tree is byte-identical after a run;
- `checks` run twice at one HEAD prints `reused` the second time and reruns after a commit;
- `node --test tools/run-state/ tools/playbooks/` passes.

Guard: [R-TEST-01] (red then green kept; reuse only where the tool proves equality), [R-TEST-03], plan 073 decision 5 (the suite is unchanged), [R-GIT-01] (the base tree is left as found).

### Slice 3: the fix agent's checks become the record (Core session, 30 min)

| # | File | Intent of the new wording | Deletes | Net words |
|---|---|---|---|---|
| 1 | `bug-resolution/references/phases/p4-fix.md` step 18 | By default the related checks run through the verify tool, so the record step 20 reuses is the tool's from the start; a check the tool cannot run is run by hand and named on the `step` line | the list of commands the step names one by one | +6 |
| 2 | `p4-fix.md:13` and `_shared/workspace.md` §3 | A related check runs at the base only when it fails at HEAD, in the base tree already kept | the run of every related check at the base before the first edit | −10 |

Done when:
- a replay of the one-argument run's step 18 through the verify tool leaves a row that step 20's `checks` prints as `reused`;
- `bug-resolution-skill.test.mjs` passes with any pin on step 18 rewritten in the same commit, and `node --test tools/playbooks/` passes.

Guard: [R-TEST-01], [R-TEST-02], workspace §3 (a failure at HEAD is still compared with the base).

### Slice 4: final verification without re-proof (Core session, 75 min; after slices 2 and 3)

| # | File | Intent of the new wording | Deletes | Net words |
|---|---|---|---|---|
| 1 | `p6-verify.md:5` | Rows that need no stack are settled by the tool as soon as HEAD stops moving, beside the review; only the e2e rows wait for the stack | the coupling of all of step 20 to "the dev server's pid and URL" | +12 |
| 2 | `p6-verify.md:5` | A suite failure outside the baseline, or a load failure, is classified by the fix agent continued, which never reruns the whole suite; the main thread waits and evaluates G4 | nothing; today the main thread investigates by default | +22 |
| 3 | `_shared/qa.md` outcome item 2 and `_shared/qa-brief.md` | A criterion the AC matrix already confirms at this HEAD by its method, the served tree included, is cited, not re-proved; QA's time goes to the affected flows | the re-proof of every criterion | +25 |
| 4 | `_shared/ac-verify.md`, then `workspace.md` §3 item 3, `qa.md:42`, `checks-and-proofs.md` §1-§2, `test-plan.md` | The equalities that let an earlier result stand (same file, same commit, or a base whose diff of the changed files is empty) are written once, in `ac-verify.md`; the others cite it ([R-SSOT-01]) | four restatements | about −120 |
| 5 | `p5-review.md:7` | The stack warms during the review | "about 10 minutes on two audited runs" | −8 |
| 6 | `_shared/knowledge.md:3,9` | Look the area up at the mapping step, and again when a check fails for a reason the run did not expect | "and again before the first human sheet" | 0 |

Slice net: about −69 words.

Done when:
- the text tests pass with their pins rewritten in the same commit, and a test pins that only `ac-verify.md` states the equalities;
- the QA brief template carries the already-proven rows, and a test pins it;
- `no-size-skip.test.mjs` and `one-rulebook.test.mjs` pass.

Guard: plan 073 decision 4 (QA covers the affected flows, unchanged) and decision 5 (the suite at the shipping HEAD, unchanged), [R-TEST-02], [R-TEST-03], EFF-08, EFF-22.

### Slice 5: what the owner reads, and the ship (Core session, 60 min)

| # | File | Intent of the new wording | Deletes | Net words |
|---|---|---|---|---|
| 1 | `_shared/sheets.md` §7, first bullet; the first slot of `bug-resolution/assets/ship.md`, the fidelity sheet, feature `assets/ship.md`, ticket-tester `assets/final-sheet.md` | A hand-back opens with the answer to the decision it asks for and the evidence ID behind it; each template's first slot is that answer | the placement hints that put item 0 and "Safe to ship" lower | about −15 |
| 2 | `ticket-tester/references/phases/p5-verdict.md` step 23 | Each finding says whether it is a defect, whether the change causes it (the judged field) and the fix recommended, and the recommendation follows that attribution | the restated order of the Facts block | +10 |
| 3 | `p7-ship.md:5`, `p2-diagnose.md:13`, feature `assets/ship.md`, `hyper.md:53,58` | The ticket comment is offered in one line; its body is rendered when the owner asks for it or the project's conventions say the team comments; an unanswered offer holds no run open | the render "shown above the choices" on every run | +5 |
| 4 | `p3-go-ahead.md:9` | — | the fresh-session sentence (taken 0 of 34) | −32 |
| 5 | `p3-go-ahead.md:8` | When no hyper stop holds, the G2 gate line says so; a stop check file is written only when one holds | the per-stop file on every hyper run | −13 |
| 6 | steps 11, 14, 15 and Finish of bug-resolution | Stop, print and wait is said once, in `references/messages.md`; the steps cite it | three copies | −20 |
| 7 | `sheets.md` §7 | Outside the project appears when it has an item | the `none` line on every sheet (119 of 138) and its mention in the label list | −10 |
| 8 | `run-audit/references/phases/p3-sheet.md:23` | The judges' unknown owner checks are one Facts line with their count and where they are | the per-item list nobody answered (39 left unknown in 4 audits) | about −30 |

Slice net: about −105 words.

Done when:
- `bug-resolution-skill.test.mjs` (it pins "fresh session"), `ticket-tester-skill.test.mjs` and `run-audit-text.test.mjs` pass with their pins rewritten in the same commit;
- a test pins the verdict slot as the first slot of each template and the comment offer in one canonical place;
- `lean-records.test.mjs` and `one-rulebook.test.mjs` pass.

Guard: [R-OUT-01] (nothing posts without the request; the body is still shown before posting), [R-EVID-01] (labels unchanged), EFF-28, EFF-31.

### Slice 6: feature-development and product defaults (Core session, 75 min)

| # | File | Intent of the new wording | Deletes | Net words |
|---|---|---|---|---|
| 1 | `feature-development/SKILL.md:89`, `hyper.md:57` | A file the change needs inside the plan's modules is listed on the validate sheet; a file that adds behaviour, another module, another repository or a contract is the choice that stops (EFF-16) | "a file or defect outside the plan" as a stop by itself | +12 |
| 2 | `SKILL.md:66` | The map is a dispatch; when the ticket names the files it changes and links no design frame, the same investigator also drafts the plan, said on the `step` line | "The map is always a dispatch, however small the ticket." | +20 |
| 3 | `SKILL.md:112`; `product/references/phases/p3-build.md` step 10 | A follow-up run and product's size-S route each still get their one review ([R-REV-01], cited) | nothing: 3 of 4 small follow-ups had no independent review | +13 |
| 4 | `assets/plan.md`, `assets/plan-draft-brief.md` | The owner decides from the top of the sheet (goal, scope, slices, estimate, Done when, every open question with the owner-decides and build-changing ones first); per-AC files, tests and rows are cited from the map by item | the per-AC slots that restate the map | about −50 |
| 5 | `SKILL.md:72` | One `answer` line names the items it answers (`items`, which `ledger.mjs` already accepts) | "an `answer` line per item" | −3 |
| 6 | `SKILL.md:59`, `:72`, `:77`; `references/tests.md:27` | — (the rules stay) | the tier sentence copied from the contract (35 words), "(5 to 14 % cheaper on 2026-11-09)", the dated ceiling anecdote, "on this machine: the saturated machine fails them" (workspace §3 item 6 is cited instead) | −64 |
| 7 | `SKILL.md:55`, `:62` | "Evaluation only" and "Verify first" are read when their trigger holds | both paragraphs, moved to references | 0 in Core; about −270 in the text every turn carries |

Slice net: about −72 words in Core.

Done when:
- `feature-development-skill.test.mjs` (it pins "always a dispatch"), `model-tiers.test.mjs` and `hyper-mode.test.mjs` pass with pins rewritten to the defaults in the same commit;
- a test pins that a file inside the plan's modules is not a validate stop by itself, and that a follow-up names its review;
- `one-rulebook.test.mjs` passes.

Guard: [R-SCOPE-03] (an out-of-scope change still stops), [R-REV-01] (raised for follow-ups), [R-AGT-03] (the same deep tier), [R-ASK-01] (no question removed).

### Slice 7: records the tools derive (Core session, 120 min)

| # | Tool, then text | Intent of the new wording | Deletes | Net words |
|---|---|---|---|---|
| 1 | The gate snapshot `E-<gate>-snap` carries the count of `deviation: true` lines since the go-ahead; `sheets.md:17` | "None" deviations cite the snapshot | "labelled with the check that found none (`ledger.mjs has ...`, recorded as an `evidence` line)" | −25 |
| 2 | `ledger.mjs validate` prints the DoD H rows it already computes; `_shared/dod.md` §2 | The run writes its own DOD-n rows; the H rows come from `validate` | the hand-written H rows | about −50 |
| 3 | The ledger's gate times printed as report.md's phase rows, from the existing story derivation (`tools/run-log/`); `dod.md` §3 | The run adds rework and deviations to the printed rows | "one row per phase from the step lines" written by hand | −15 |
| 4 | Fidelity calibration rows derived at audit time from the judge's file and the `answer` lines; the reproduce step's append | — | the hand append to the calibration file (its history stays) | about −30 |
| 5 | `p3-go-ahead.md` | The go-ahead writes an estimate line only when it changes the scope line's estimate | the restating `E-S15-estimate` when unchanged | about −15 |

Slice net: about −135 words.

Done when:
- each tool output has a test that failed before it;
- `validate` on a replayed ledger prints H rows equal to that run's hand-written table, and `calibrate.mjs` gives the same results on the existing history and on the derived rows;
- `lean-records`, `learning-at-audit`, `collect` and `ledger` tests pass.

Guard: [R-ART-01], [R-ART-02], [R-EVID-01] ("none" still carries a label, from a tool fact).

### Slice 8: load what the phase needs (Core session, 120 min)

| # | File | Intent of the new wording | Deletes | Net words |
|---|---|---|---|---|
| 1 | Phase tables of `bug-resolution/SKILL.md:25`, `ticket-tester/SKILL.md:26`, `pr-review/SKILL.md:45`, `doc-audit/SKILL.md:43`; `p0-start.md:24` | Each entry phase reads the contract parts it uses (its intro, §1, §2, the core of §4, §6, "Before the first sheet", §8, §9), never the whole file | the whole-file entries, and "from the P0 load that prints it whole" | +10 |
| 2 | `_shared/run-contract.md` §4 | The parts a short run never reads (the evaluation override, the older run-name forms, re-entry detail, §4a's pattern list) live in the files read on their trigger (`resume.md`, the evaluation brief); §4 keeps a pointer to each | — (moved) | 0 in Core; about −25k characters in every main thread that loads §4 (probable) |
| 3 | `run-contract.md:12` | The main thread runs on the skill's tier, which the session's launcher sets | "when the session runs another model, the first progress or scope line says so once, with the switch ..." | −22 |
| 4 | `_shared/estimating.md:11-34` | The field median from `collect.mjs` is the base; with too few runs, name the phases this run will run and mark the estimate probable; a review or refuter round is added only when a candidate needs one | the one-project medians table, the fixture numbers, "a ticket test has no median yet", "+10 each" per refuter round | about −250 |

Slice net: about −262 words.

Done when:
- `phase.mjs` output for bug-resolution P0 is smaller, and a test pins the listed parts, the intro, §8 and §9 included (plan 073's review found a P0 that loaded only §1);
- `budget.test.mjs` prints the load before and after, as plan 059 asks (a reported target, never a cap);
- every test that names the contract passes, with pins on moved text rewritten in the same commit.

Guard: [R-ART-01] (resume reads the moved parts at its trigger), [R-SCOPE-01] (an estimate is still required), [R-AGT-03].

### Slice 9: the kit keeps what runs build (Core session, 60 min)

| # | File | Intent of the new wording | Deletes | Net words |
|---|---|---|---|---|
| 1 | `e2e-kit/references/retro.md`, `_shared/dod.md` §1, `bug-resolution/references/phases/finish.md` | A run that closes `partial` or parks at its ship sheet also runs the retro's spec-commit and catalog parts; a change that needs the code gate waits for a retro with a stack, as a harvest item | nothing | +25 |
| 2 | `retro.md` §2 | Helpers imported across ticket folders and ticket folders still untracked are harvest items, read from what the kit's check prints | — | +15 |
| 3 | The kit template's check script | It prints, never fails on, cross-ticket imports and fixed-time waits in specs (the template's own docs forbid them) | — | 0 |
| 4 | `retro.md:41` | — | "Why: on 2026-12-08 four ticket tests found ..." (the plan is cited) | −15 |

Slice net: about +25 words.

Done when:
- `e2e-kit-retro.test.mjs` pins the partial-close trigger;
- the template check prints both findings on a fixture and exits 0;
- the kit template's tests and `node --test tools/playbooks/` pass.

Guard: owner memory "continuous kit improvement", plan 068 D13; the retro's gates and [R-OUT-01] unchanged; no stack is started for a partial close.

### Slice 10a: one project's numbers and dated stories leave the rule text (Core session, 90 min)

Each sentence keeps its one-clause intent; the story stays in its plan's log. Measured by pattern (probable): about 912 words of dated or "Why:" sentences in 11 `_shared` files.

| Where | What goes | Destination |
|---|---|---|
| `p5-review.md:10` | "a field run spent 14 min making one for a Low fix" | plan log |
| `p6-verify.md:11` | "a hunt took 10 minutes for one row"; "requests over about 30 seconds" | plan log; the request timing becomes the environment map's fact, as plan 074 did for waits |
| `p1-reproduce.md:16` | "about 39 calls over 27 items" | plan log |
| `bug-resolution/references/reproduction.md:63` | "27 and 46 minutes", "about 2 minutes" | plan log |
| dated "Why:" and "on <date>" sentences in `_shared` | the stories | plan logs |

Slice net: about −600 words (probable).

Done when:
- a grep of `playbooks/` for dated incident sentences finds only plan citations (the grep's output is kept in the slice's evidence, not in Core);
- the text tests pass with their pins rewritten in the same commit, and `no-size-skip.test.mjs` passes (numbers removed, none added).

Guard: none of the rules changes; only their stories move.

### Slice 10b: tools and vendors in Core text (Core session, 120 min)

| Family | Places (re-read for this plan) | Decision |
|---|---|---|
| The owner's IDE host and launcher | `_shared/workspace.md:10-15`, `feature-development/SKILL.md:76`, `pr-feedback/SKILL.md:38`, `start-work/SKILL.md:30`, `alert-resolution/references/idle-sessions.md:9` | Generic sentence ("the owner's workspace tool"); its behaviour stays in `tools/playbooks/session-tree.mjs` and the cockpit, which are tools |
| A tracker vendor named in shared or playbook text | `bug-resolution/assets/ticket-comment.md:3`; `ticket-tester/references/test-plan.md:21` | Generic sentence ("the tracker's own formatting"; "a linked document through the tracker connector") |
| A PR host's status string | `ticket-tester/references/checks-and-proofs.md:8` | Generic ("every status the host adapter reads as green"); the string stays in `_shared/host-*.md` |
| The e2e runner and its flags | `feature-development/references/tests.md:19`, `assets/plan.md:22`, `assets/validate.md:15`, `checks-and-proofs.md:35`, `run-contract.md:38` | Generic ("the e2e runner's spec, a reporter that names each test, its repeat option"); the runner lives in the binding and the kit |
| One language ecosystem written as universal | `run-contract.md:37` (a gates script and a manifest's scripts), `feature-development/SKILL.md:38,59`, `workspace.md:18,20,26,35,47`, `qa.md:26`, `ac-verify.md:36,38`, `dod.md:22`, `ticket-tester/assets/plan-sheet.md:19`, `ticket-tester/references/phases/s0-start.md:8`, `test-plan.md:114`, `example-final-sheet.md:25`, `reproduction.md:54`, `agents/eos-executor.md:22`, `agents/eos-investigator.md:23` | Generic wording with the ecosystem as one example; the project's own command or service lives in its map. The gates-script default is one project's convention: it moves to that project's binding (P1) |
| One machine | `feature-development/references/tests.md:27` | Done in slice 6 (workspace §3 item 6 cited) |
| A mobile width | `checks-and-proofs.md:35` | Viewports from the project maps and the design's frames; a silent map is an open question at the plan (package P3 records this project's) |
| A component library and an API protocol | `e2e-kit/references/ui-traps.md:29`; `e2e-kit/references/api-kit.md:3,15,29,37`, `architecture.md:34`, `e2e-kit/SKILL.md:48` | Generic ("a component library that renders an offscreen copy"; a query-language API as one example); the library's locator goes to the project's kit catalog (P5) |
| One product's domain word | `e2e-kit/references/harvest.md:15,17`, `ui-traps.md:53` | "tenant" |
| The owner's personal tool paths | `test-plan.md:20` | Where the project's map names the grooming state |
| An example command of one stack | `product/references/orchestration.md:32` | Placeholders (`<acceptance command>`, `<owned glob>`) |
| Adapters by design | `_shared/host-*.md`; `_shared/browser-testing.md`; the kit template; `product-ticket/references/tracker-*.md` and `product-ticket/SKILL.md:4,31`; `cron/SKILL.md`; `housekeeping/SKILL.md`; the harness's closed-option question tool named in `e2e-kit/SKILL.md:50`, `ticket-tester/SKILL.md:50`, `assets/fix-sheet.md:35`, `assets/plan-sheet.md:24`, `run-contract.md:69`; the vendor names in `rules/index.md:19,21,65` (they document this machine's permission rules) | Kept; listed for the owner (O12), because the variance model (`docs/architecture/project-isolation.md` §5) has no adapter kind |

Order, because the text is pinned (173 assertions in `tools/playbooks/bug-resolution-skill.test.mjs` alone; 23 test files name the run contract):
1. Before each family, grep `tools/**/*.test.mjs` for its words.
2. One family per commit: the text and the tests that pin it in the same commit. A pin on a behaviour keeps the behaviour and changes only the word; no safety assertion is loosened ([R-TEST-03]).
3. Families pinned by no test first (the protocol, the component library, the domain word, the example command); then those in the feature and bug text tests; the IDE host last, because its name also lives in tools that stay.
4. `node --test tools/playbooks/` after each commit; the full Core suite once at the slice's end ([R-TEST-02]).

Detector, read-only: `tools/doc-audit/check.mjs`'s term check already reads a machine-local term list (`tools/terms-derive.mjs`); it gains a second machine-local list of tool and vendor terms, with the adapter files the owner keeps as allowed paths, and reports findings only. Core names no vendor in it.

Slice net: about −60 words (replacements).

Done when:
- the family grep, kept in the slice's evidence, finds those names only in the adapter files the owner keeps;
- the doc-audit term check reports the vendor list's findings and fails nothing, with a test;
- the full Core suite passes.

Guard: [R-SSOT-01]; no rule changes, only its wording.

## Project packages (a session opened in the client project, [R-PROJ-01])

Each is a set of Vault facts or bindings for that project; nothing goes into Core.

| # | Package | Items | Estimate | Done when |
|---|---|---|---|---|
| P1 | Suite and check bindings | the full suite per project configuration with each suite's environment loaded (the two learnings that name the cause); a worker cap on the unit test command; bindings without placeholders the verify tool does not fill; the gates-script default from Core moved here; the "verify on the first field run" note resolved | 45 + one suite run | one suite run at a base SHA has no load failure from configuration or environment; the unit command runs with no resource-gate denial; `verify.mjs checks` runs on the project file as it is |
| P2 | Machine and stack facts | one heavy job (a full suite or a stack compile) at a time on the machine across sessions, checked against other sessions' `process` lines; one local stack; the stack's ready signal and its cold first route; the start form that works on this platform; the measured suite and ready durations; the memory-failure signatures for slice 1. Reported, not fixed: the build configuration's crash on this platform's paths (a client repository defect, [R-SCOPE-03]) | 30 | the environment map holds each fact with its measured source |
| P3 | Intake and test facts | the attachment fetch path by env-var name; CI statuses unreadable with the agent's credentials; the deployed test environment serves the subject only; typecheck known-noise baselines per library at a base SHA; the identity variables a suite needs in a worktree; the default tenant and identity per area; the phone surface and widths; the flag service; the design link's URL shape (from `feature-development/SKILL.md:61`) | 30 | each fact is in the map, the attachment path proven by one read |
| P4 | Conventions | ticket comments only when asked; PRs open ready, not draft; a defect a test run finds is fixed in its own PR even when the tested change did not cause it; tracker transitions only on request | 15 | the conventions map holds each line with the owner's words it came from |
| P5 | Kit harvest (e2e-kit harvest mode, the owner's yes on its sheet) | the untracked ticket folders and the changed identities file committed or promoted; the shared capture helper moved to `support/` with a catalog entry; the fixed-wait specs; the component-library locator trap and the substring-grep trap as catalog lines | 60 | the kit's `git status` is clean; its check passes; the catalog names the helper |

## Configuration the owner sets

- **C1. The main thread's model** for bug-resolution, feature-development and ticket-tester sessions, in the launcher: the skill's balanced tier (plan 065; plan 073 decision 7). The largest money item: about $7-9.5 per bug run (probable, list price), with diagnosis, reviews and judges still on deep-tier subagents.
- **C2. Parallel sessions on one machine.** Stagger the heavy phases or start fewer at once. Owner attention was the shared resource too: three sessions were answered within the same minute.
- **C3. Guardrails** ([R-SAFE-01], the owner's only): the user-level resource gate denies commands that only mention the test runner's name (32 false denials in 22 of 42 sessions since 2026-12-01); its memory threshold sits above the point where the parallel crash happened; the account guard blocks a commit whose message file it cannot read (5 times since 2026-12-01).

## Owner decides (lowers a bar or touches an owner decision; not scheduled)

| # | Option | Gain | What it lowers or changes | My read |
|---|---|---|---|---|
| O1 | Under hyper, a pre-flight item that is not a credential and has a recommended value from the maps is assumed and shown on the G1 fidelity question | one owner round trip in about 1 of 3 runs (G-PRE wait median 7-17 min) | plan 072's "every high-risk default too" (`hyper.md:49`) | worth asking; the judge still reads the pre-flight items |
| O2 | The suite's order: in a bug run, the suite may run before the e2e at the same final HEAD when the run waits anyway; in a feature run, it starts at the build HEAD and stands across spec-only commits | 0-14 (bug, when idle); 12-17 in about half the feature runs | plan 073 decision 5's wording; the feature variant claims equivalence | bug: no bar falls; feature: only once a tool proves the later diff is tests only |
| O3 | Reuse another session's suite baseline at the same SHA, command and lockfile | 5-15 when runs share a base | the environment is not compared (31 against 16 load failures at one SHA) | not before a baseline records its environment |
| O4 | The QA judge only for a Critical or High, or a disputed cause | about 2-3 min, $0.4 in about 5 of 17 ticket tests | an independent check of Low and Medium severity | not recommended (plan 074's review) |
| O5 | The fidelity stop passes under hyper on item 0 with evidence; or setup reached by the saved login counts as performed | about 15 min of owner wait | plan 056 | not recommended: the flags are substantive, 8 of 20 runs asked rewrites |
| O6 | An existing adjacent spec passes once instead of N of N in bug runs | 2-5 | AC-r stability | the owner's call; AC-1 stays N of N |
| O7 | "Base not run" as a recorded default for a ticket test's own specs where the environment serves no base | 15-20 | red at the base | not recommended |
| O8 | Skip or narrow the suite for small changes; CI as the suite source while unreadable | 13-36 | plan 073 decision 5; [R-EVID-01] | not recommended |
| O9 | The unit regression in place of the reproduction green at HEAD for G4 | about 24 (compile and e2e) | the user-visible proof | not recommended |
| O10 | No phone runs where the product has phone users | 2-5 | coverage | not recommended |
| O11 | Open questions as a list of defaults | owner reading | "never a silent default" | the owner's format |
| O12 | Adapters: whether host, tracker, browser, kit-template, scheduler and machine adapters may name vendors in Core, as a fifth kind of the variance model | 0 | constraint 2 | an adapter kind keeps vendors in one named place |
| O13 | The ticket-tester plan agent on the balanced tier, or planned inline when the context is small | $1.5-2 per ticket | [R-AGT-03] classes plans as deep | only after an eval of two or three tickets both ways |
| O14 | Which file says Not done and Next: `_shared/dod.md:48` (final message only) or ticket-tester's `report.md`, which the cockpit reads | 0 | a contradiction | one of the two is stale |
| O15 | run-audit builds its first read and calibration sample only on the owner's yes | 3-5 per audit | the evaluation standard's calibration | 0 answers in 4 audits; the owner's call |

## Rejected

| # | Proposal (audit) | Why |
|---|---|---|
| R1 | A general efficiency rule in `rules/delivery.md` (C) | EFF-29: no measured gain; general lines are not followed; each default carries its own intent instead |
| R2 | Continue an agent by its ID instead of a hand-over (D1, D2) | measured cheaper as a hand-over in 26 of 28 (plan 073 slice 2a) |
| R3 | feature-development's Run records as a pointer (D2) | it would load contract §4 into the main thread |
| R4 | Estimate from the median of the same size class (A) | indirect gain; a tighter estimate adds budget stops with no proof gain |
| R5 | Batch-the-ledger text (review) | EFF-06 exists and is followed; slice 7 removes lines instead |
| R6 | A compaction or fresh-session offer at G2 (C) | the same moment's line was taken 0 of 34 |
| R7 | `--hyper` in the first message (review) | about 0 minutes: the waits were at stops hyper keeps |
| R8 | The ticket-tester plan agent as a read-only type with the connector reads moved to the main thread (C) | the connector reads would enter the main context (one ticket read was 128.6k characters); needs an eval |
| R9 | Fewer dispatches (B, C, A) | inline work costs more on the main thread |
| R10 | A change to per-slice reviews (C, D2) | they overlap the next build and found real Highs |
| R11 | One step line per phase (D3) | lines are batched; resume and the cockpit read them |
| R12 | G-LEARN folded into the run note (D3) | the story derivation and ledger tests read it; small gain |
| R13 | Brief slots filled by a tool (D1) | deferred until slice 1 shows the main-side minutes per dispatch (EFF-29) |
| R14 | No ticket re-read at ship (D1, D3) | one call; it guards the approved scope |
| R15 | One regression invocation through a repeat placeholder (C) | fixed start-up is 13 % of e2e wall time; new binding vocabulary |
| R16 | A generated cost card (B) | two measured facts in the environment map (P2) do the same (lean tooling) |
| R17 | A shorter doc-audit description (D3) | below EFF-29's bar |
| R18 | The owner's quoted phrase in `p3-go-ahead.md:7` (D1) | the owner's words, not a project or vendor fact |
| R19 | A wider hyper trigger phrase (review) | a consent parser that fails safe today; about 0 minutes |
| R20 | Lift the tier line into the contract (review) | it is there and ignored |
| R21 | The bindings list in the intake printed by a resolver (D1) | 1-2 min, probable; deferred until slice 1 measures it |
| R22 | The read-only footing rechecked by the ledger tool (D1) | dropped: plan 073 lists "one tool check at start and at hand-back", and what it already does could not be confirmed for this plan |
| R23 | Tool source read to learn a tool's usage, about 42k characters in one main thread (A) | EFF-05 already asks for field formats where the step uses them; deferred until slice 1 counts these reads per run |
| R24 | A tracker read of 128.6k characters at a feature intake (A) | a connector's payload is the tracker adapter's matter (O12); EFF-04 exists |
| R25 | P6 read by both the main thread and the fix agent (A) | each thread needs its own part; small |
| R26 | The 89k-token start of the main thread (A) | its make-up is not in the transcripts (cannot verify); it is session-level, not playbook text |
| R27 | The flag-off sentence written four times (D3) | no speed gain; left to the next one-rulebook pass ([R-SSOT-01]) |

## Measurement: how the next run-audit reads this plan

Questions, never thresholds; nothing fails a run. Each answer states its confounders: the main thread's model, parallel sessions, the subject's size, the run windows, and whether the fixed suite binding was in use.

1. In a short bug run, how many minutes lie between the final HEAD and the ship sheet, and how many of them are waits ended by timeout, refused calls and extra suite runs?
2. Does `same_proof_same_head` show any tool-driven repeat at one HEAD after slice 2, and does `checks` print `reused` where the audits saw reruns?
3. How many suite runs per shipping HEAD, and did a refusal precede any extra one?
4. Which tier did each main thread run on, and what share of a bug run's money is main-thread cache reads? Compare runs only on the same main tier.
5. How many runs overlapped another session's heavy job on the machine, with which memory failures and port queues?
6. How many owner turns per gate beyond the answer, at the fidelity, go-ahead, ship and verdict sheets?
7. How often did G-VALIDATE stop, and on which item?
8. Did a merged map-and-plan dispatch return `ceiling`?
9. How large is the main thread's context at its first tool call and on average, per playbook, and how large is each entry phase's load?
10. How many main-thread calls only record, and what share of evidence is uncited?
11. How many feature follow-ups had an independent review?
12. How many kit ticket folders are untracked after their runs closed, and did retros run on `partial` closes?
13. How many tool or vendor terms does the doc-audit term check find outside the adapter files?
14. How many hand-backs were followed by an owner request to verify again, and how long did it take?

## A two-line change after this plan

The path, as intents, with the minutes measured in the audited runs (each part confirmed in its run; the sum probable):

1. Intake with its attachments opened (P3): about 3 min.
2. The pre-flight only when an input is missing (the rule today): owner time.
3. Reproduce red at the base, by a balanced-tier executor: 3.5 min (9-15 on a harder path).
4. The fidelity judge, and its stop (kept by decision): 1 min plus owner time.
5. Diagnose, by a deep-tier investigator: 8-11 min.
6. The go-ahead; hyper passes it: 1-3 min.
7. The fix: red, edit, green, related checks through the verify tool, so the record is the tool's (slices 2, 3): about 3.5 min.
8. One review round, with the stack warming beside it and the unit rows reused by the tool (slices 2, 4; P2 makes the ready signal known): about 5 min, the compile off the critical path when it is shorter than the review.
9. The e2e rows at HEAD in one invocation; QA on the affected flows, citing the rows already proven (slice 4): about 7-8 min.
10. Stop the stack; the full suite once with a working binding (P1): about 13.5 min.
11. A ship sheet that opens with the verdict; the comment only if asked; push and PR (slice 5): about 1.5 min.

Active critical path: about 49 min when the compile hides behind the review, about 59 with the compile seen under load, against 114 active minutes in the measured one-argument run. Money: about $10-12 against $25.2, of which $7-9.5 comes from C1, $1-2 from slices 2 and 4, $1-2 from slice 7 and the deletions on a deep-tier main (half on balanced), $0.3-1.4 from slice 8. All probable: the parts are measured, the sums are arithmetic, and no bug run on a balanced main thread exists yet.

## What this plan will not fix, and who acts

- **Owner waits at the stops kept by decision** (the fidelity stop, the pre-flight when an input is missing, the ship sheet): 53 minutes in the measured run, 15 to 70 across three. The owner acts: O1, and launching runs when available to answer.
- **Parallel sessions on one machine.** P2 makes a run see another session's heavy job; it cannot add memory or a second login origin. The owner acts: C2.
- **The model the session runs on.** Core cannot set it; the launcher does. The owner acts: C1.
- **The client's dev-server compile and its crash on this platform's paths.** A client repository defect, reported to the owner ([R-SCOPE-03]).
- **The full suite's own duration** (13 to 14 minutes clean). It stays by the owner's decision; O2 is the only lever, and it is the owner's.

## Out of scope

- The safety rules and guardrails ([R-SAFE-01], [R-OUT-01], [R-ACCT-01], [R-GIT-01]); C3 lists the ones for the owner.
- Product's review per wave against [R-REV-01]'s one review per delivery: a consistency gap, reported.
- Owner-decides plan questions taken as assumed under hyper in feature runs: a fidelity gap for run-audit.
- Untracked crash logs in Core's tree: housekeeping runs on request only.
- The client project's flake and kit defects beyond P5.

Estimate: Core slices 120 + 120 + 30 + 75 + 60 + 75 + 120 + 120 + 60 + 90 + 120 = 990 min; project packages 45 + 30 + 30 + 15 + 60 = 180 min, plus one suite run; about 19.5 hours in all. Net words in Core: about −1,280 (probable): slice 3 −4, slice 4 −69, slice 5 −105, slice 6 −72 (and −270 out of the always-read text), slice 7 −135, slice 8 −262, slice 9 +25, slice 10a −600, slice 10b −60; slices 1 and 2 change no text.

Done when (the plan):
- every slice's Done when is met or reported as not met, with its evidence;
- the next run-audit answers the fourteen questions with their confounders;
- the owner has answered C1 to C3 and each O item he chose to take up.

## Log

- 2026-12-08: draft written from seven read-only audits. Every cited line of Core was re-read; one audit claim was corrected (`ledger.mjs` already takes one `answer` line with an item list, so that item is a text edit). The adversarial pass is in `plan-risks.md`, the map of every finding in `plan-traceability.md`; both stay outside Core, as plan 073's did (the owner's scratchpad). Waiting for the owner's yes.
- 2026-12-09: the owner approved the Core slices and asked for a commit and a push. Work runs on branch `plan-075-short-change-speed`, with one worktree and one executor per disjoint file set; text slices follow the tool slices they cite.
- 2026-12-09: review round 1 (independent reviewer) found 0 Critical and 5 High; the text fixes are in the "review round 1" commits on `plan-075/shared`.
- 2026-12-09: the owner said "Siga em frente, implemente tudo": O1 (hyper assumes a map-recommended high-risk default), O2 (bug part only: the suite may run first at the final HEAD when the run would wait) and O14 (Not done and Next as report.md sections) were implemented on branch `plan-075-owner-decisions`; the other Owner-decides items stay with the owner.
- 2026-12-09: O6, O11 and O15 were implemented on the owner's 2026-12-09 instruction ("deliver everything, not part"), on branch `plan-075b/owner`; O13 needs an eval and stays open; the seven options that lower a proof bar (O3, O4, O5, O7, O8, O9, O10) wait for the owner's explicit yes per item.
- 2026-12-09: completion of the plan on the owner's "deliver everything, not part". Core: the agnosticism residuals, the adapter and dated-record kinds in the variance model (`docs/architecture/project-isolation.md` §5, path globs only), the check-binding defaults removed from `verify.mjs` (an unbound check is `not run: no <check> bound`; an unbound regression test or suite fails G4), the kit check split (a fixed-time wait fails the kept shelf, prints under `specs/tickets/`), R-OPS-03 and R-TEST-05 reworded without the browser tool, vendor and tool words read from machine-local lists (`counter-signatures.txt`, `check-signatures.txt`, `skill-kinds.txt`, `scan-signatures.txt`, `tool-terms.txt` in the Vault's `local/`) with one `no <list>: generic shapes only` line when a list is absent, and the process scanner listing no stray process without its list. Independent reviews: three rounds over the follow-up ended with 0 Critical and 0 High; the High found in round 2 (silent loss of classification without the lists) is fixed. Project packages P1 to P5 and the baseline were delivered in the project's Vault and kit (status in that project's `metrics/efficiency-075/README.md`); P1 validated: the 31 former load failures pass and the whole per-project suite has no suite that fails to run. Left to the owner: C1 (the launcher's model flag lives in the launcher's own storage; a skill's `model` field applies for the turn only and its precedence over the flag is not documented), C2 and C3 (guardrails, R-SAFE-01), O3, O4, O5, O7, O8, O9, O10 (each lowers a proof bar), O13 (needs an eval). Known open: 44 assertion failures in one client tree, identical under the old binding, not investigated; fixed-time waits of 16 kit ticket specs listed as debt (needs live runs); one project (prontwise) relied on the removed check default and needs a bound `lint_cmd`.
- 2026-12-10 (plan 080 session): C1 is still open. The derived run metrics of December show the main thread on the deep tier in 19 of 22 runs (all runs to 2026-12-08 but the last three ticket-test runs), while the profile's `settings.json` names the balanced tier: the launcher's model choice wins over it (confirmed for this session, probable for the runs). The same metrics show record-writing calls as 109 of 226, 130 of 256, 112 of 252 and 111 of 274 main-thread calls in the bug runs of 2026-12-07 and 2026-12-08, before plan 077's cuts; the next runs' derived lines show whether that share fell. The account connectors were turned off by default in the owner's profile on the same day ([context-loading §6](../../docs/architecture/context-loading.md#6-token-efficiency-mechanisms) item 2).
- 2026-12-10 (tier-check session): C1 answered by a question, not a block, on the owner's request. `tools/hooks/tier-check.mjs` records the session's model at SessionStart (`model`) and after a `/model` switch (PostModelSwitch, `to_model`), both read from Claude Code 2.1.326; when the prompt invokes a playbook whose `eos-main-tier` is balanced and the session is on the deep tier, it adds context that makes the agent ask the owner first: switch with `/model sonnet`, open a new session with `claude --model sonnet`, or continue. It asks once per session and model, and stays silent for deep-tier playbooks and other prompts. `tools/hooks/install-hooks.mjs` registers it per profile beside the guard. Why a question: the passive line was acted on 1 of 33 times and ALR-TIER was not acted on. The field check is the next runs' derived tier lines (`collect.mjs`) against 19 of 22 on the deep tier. The rest of the draft plan 082 of that session was dropped: its slices repeated plans 075 to 081 or decisions of 2026-12-10 (the harness review's H1 to H3, plan 077 decision 2).
- 2026-12-10 (tier-check session, live probe): SessionStart arrived without `model` on a `claude -p --model` start (a dump hook passed through `--settings` printed its keys), no model variable reaches a hook, and the transcript does not exist at the first prompt. So on a fresh session the hook cannot see the model. In that case its context asks the agent, which reads its model in its system prompt, to ask only on the deep tier and to ignore the line otherwise. Live results, `/start-work` in Core with the owner marked present: on Opus the agent asked the three-option question before any step; on Sonnet it ignored the line and started. Without the owner marked present (`-p` alone), Opus took the non-interactive clause and went on.
