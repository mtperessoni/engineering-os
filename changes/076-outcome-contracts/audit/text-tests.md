# Text tests of tools/playbooks: classification

Scope: the 38 `tools/playbooks/*.test.mjs` files of `C:\Projects\engineering-os` (4,957 lines). Read-only audit, 2026-12-09, against `criteria.md` (outcome contracts). Every `test(` block was read and classified by hand; assertion counts are static `assert.*(` calls in the source (an assertion inside a loop counts once), so they total the 1,648 the brief quoted. Tests generated in a loop are one source block each; the run-time instance count is given where it differs.

Classes: **TOOL** runs real code (a tool of `tools/`, or the e2e kit template's own scripts under `playbooks/e2e-kit/assets/kit-template/`). **STRUCTURE** checks something mechanical a tool, the cockpit or the harness reads. **GUARD** pins text that carries a hard limit or a proof bar. **METHOD** pins how the agent works. **MIXED** does both: its reason names which source lines are which (Lnn are file line numbers).

Conservative rule applied: a doubt between GUARD and METHOD was marked GUARD. Owner stops (the plan, the ship, a blocker asked at once) were treated as GUARD.

## 1. Totals

| Class | Test blocks | Run-time tests | Assertions (whole blocks) |
|---|---|---|---|
| TOOL | 47 | 47 | 193 |
| STRUCTURE | 47 | 79 | 125 |
| GUARD | 41 | 41 | 136 |
| METHOD | 158 | 162 | 559 |
| MIXED | 98 | 98 | 635 |
| **All** | **391** | **427** | **1,648** |

MIXED blocks split by the line ranges in their reasons (approximate: an unlisted line goes to the class the reason marks `rest`, else METHOD):

| Part | Assertions | Share |
|---|---|---|
| TOOL | 202 | 12% |
| STRUCTURE | 187 | 11% |
| GUARD | 305 | 19% |
| METHOD | 954 | 58% |

So about 954 of 1,648 assertions (58%) pin method and are candidates for deletion; about 305 (19%) carry a guard that should move to the contract text or to a tool or hook check; about 389 (24%) exercise code or structure and stay.

## 2. Files that can go whole

All their tests are METHOD (confirmed by reading every block):

| File | Tests | Assertions | Runner impact |
|---|---|---|---|
| `audit-record.test.mjs` | 4 | 9 | none (named only in `changes/053-.../playbook-migration-map.md`, a dated record) |
| `learning-at-audit.test.mjs` | 6 | 26 | none |
| `owner-o15-075.test.mjs` | 1 | 13 | none |
| `product-ticket-skill.test.mjs` | 2 | 6 | none |
| `review-rounds.test.mjs` | 2 | 4 | **breaks** `evals/regression/review-rechecks-by-severity` (its grader runs this file by path): retire or retarget that eval case in the same change |
| `run-audit-text.test.mjs` | 4 | 13 | none (named only in `changes/075-.../plan.md`) |

Almost whole: only a few GUARD assertions keep them (move those, then delete the file):

| File | What keeps it |
|---|---|
| `owner-o11-075.test.mjs` | 3 assertions: a safety-net item (R-SAFE-01) and the owner's items never get a default; a missing credential still stops |
| `owner-o6-075.test.mjs` | 3 assertions: N of N green at HEAD for a spec proving a criterion; the bug's regression keeps N of N; one failure is not noise |
| `subagent-seams.test.mjs` | 1 GUARD (the kit card is never cited as evidence) and 1 STRUCTURE (agents' `maxTurns` leaves room past 60 calls) |
| `lean-records.test.mjs` | no GUARD; 12 of 17 tests go; keep the STRUCTURE/TOOL parts of 5 (cockpit reads `## Not done`/`## Next`, twice; the items table names every playbook; the small-fix fixture passes `ledger.mjs validate`; the labelled form `append --check` accepts) |

Files to keep whole: `phase-sections.test.mjs`, `session-tree.test.mjs` (all TOOL). `phase.test.mjs` keeps all but two METHOD assertions; note its `WANT` table pins bug-resolution's real phase reads, so a playbook rewrite breaks it: retarget it to a fixture skill (its L107 test already does this).

## 3. Per file

| File | Lines | Tests | TOOL | STRUCTURE | GUARD | METHOD | MIXED | Assertions | Assertions by part (T/S/G/M) | Can the whole file go? |
|---|---|---|---|---|---|---|---|---|---|---|
| `audit-record.test.mjs` | 44 | 4 | 0 | 0 | 0 | 4 | 0 | 9 | 0/0/0/9 | **Yes, delete the whole file** |
| `budget.test.mjs` | 147 | 9 | 0 | 8 | 0 | 1 | 0 | 13 | 0/12/0/1 | No: keep the TOOL/STRUCTURE tests, delete the METHOD ones (and the METHOD lines of MIXED) |
| `bug-resolution-skill.test.mjs` | 440 | 45 | 0 | 1 | 7 | 19 | 18 | 208 | 0/22/65/121 | No: delete the METHOD tests, keep TOOL/STRUCTURE, move the 65 GUARD assertions to the contract or a tool check |
| `e2e-kit-capabilities.test.mjs` | 221 | 12 | 7 | 4 | 0 | 1 | 0 | 60 | 31/24/0/5 | No: keep the TOOL/STRUCTURE tests, delete the METHOD ones (and the METHOD lines of MIXED) |
| `e2e-kit-field-gaps.test.mjs` | 301 | 19 | 7 | 6 | 1 | 4 | 1 | 79 | 40/22/1/16 | No: delete the METHOD tests, keep TOOL/STRUCTURE, move the 1 GUARD assertions to the contract or a tool check |
| `e2e-kit-guides.test.mjs` | 136 | 10 | 1 | 5 | 0 | 3 | 1 | 44 | 7/25/1/11 | No: delete the METHOD tests, keep TOOL/STRUCTURE, move the 1 GUARD assertions to the contract or a tool check |
| `e2e-kit-retro.test.mjs` | 188 | 14 | 1 | 1 | 0 | 7 | 5 | 81 | 5/8/12/56 | No: delete the METHOD tests, keep TOOL/STRUCTURE, move the 12 GUARD assertions to the contract or a tool check |
| `e2e-kit-skill.test.mjs` | 119 | 13 | 0 | 2 | 2 | 3 | 6 | 46 | 0/11/12/23 | No: delete the METHOD tests, keep TOOL/STRUCTURE, move the 12 GUARD assertions to the contract or a tool check |
| `e2e-kit-use.test.mjs` | 79 | 8 | 0 | 0 | 2 | 5 | 1 | 29 | 0/0/10/19 | No: delete the METHOD tests, keep TOOL/STRUCTURE, move the 10 GUARD assertions to the contract or a tool check |
| `explore-then-codify.test.mjs` | 401 | 20 | 8 | 2 | 2 | 1 | 7 | 133 | 37/16/20/60 | No: delete the METHOD tests, keep TOOL/STRUCTURE, move the 20 GUARD assertions to the contract or a tool check |
| `feature-development-skill.test.mjs` | 391 | 40 | 0 | 4 | 9 | 17 | 10 | 149 | 2/7/34/106 | No: delete the METHOD tests, keep TOOL/STRUCTURE, move the 34 GUARD assertions to the contract or a tool check |
| `hyper-mode.test.mjs` | 108 | 11 | 0 | 0 | 5 | 4 | 2 | 36 | 0/0/24/12 | No: delete the METHOD tests, keep TOOL/STRUCTURE, move the 24 GUARD assertions to the contract or a tool check |
| `lean-records.test.mjs` | 224 | 17 | 0 | 1 | 0 | 12 | 4 | 52 | 3/3/0/46 | No: keep the TOOL/STRUCTURE tests, delete the METHOD ones (and the METHOD lines of MIXED) |
| `learning-at-audit.test.mjs` | 70 | 6 | 0 | 0 | 0 | 6 | 0 | 26 | 0/0/0/26 | **Yes, delete the whole file** |
| `loop-caps.test.mjs` | 106 | 9 | 0 | 0 | 2 | 5 | 2 | 32 | 0/0/12/20 | No: delete the METHOD tests, keep TOOL/STRUCTURE, move the 12 GUARD assertions to the contract or a tool check |
| `model-tiers.test.mjs` | 68 | 5 | 0 | 1 | 1 | 2 | 1 | 23 | 0/4/2/17 | No: delete the METHOD tests, keep TOOL/STRUCTURE, move the 2 GUARD assertions to the contract or a tool check |
| `no-size-skip.test.mjs` | 70 | 3 | 0 | 0 | 3 | 0 | 0 | 15 | 0/0/15/0 | No: delete the METHOD tests, keep TOOL/STRUCTURE, move the 15 GUARD assertions to the contract or a tool check |
| `one-rulebook.test.mjs` | 104 | 3 | 0 | 1 | 0 | 1 | 1 | 6 | 0/4/0/2 | No: keep the TOOL/STRUCTURE tests, delete the METHOD ones (and the METHOD lines of MIXED) |
| `owner-o11-075.test.mjs` | 33 | 1 | 0 | 0 | 0 | 0 | 1 | 13 | 0/0/3/10 | Almost: only 3 GUARD assertion(s) keep it; move them, then delete the file |
| `owner-o15-075.test.mjs` | 35 | 1 | 0 | 0 | 0 | 1 | 0 | 13 | 0/0/0/13 | **Yes, delete the whole file** |
| `owner-o6-075.test.mjs` | 37 | 1 | 0 | 0 | 0 | 0 | 1 | 16 | 0/0/3/13 | Almost: only 3 GUARD assertion(s) keep it; move them, then delete the file |
| `phase-sections.test.mjs` | 21 | 2 | 2 | 0 | 0 | 0 | 0 | 6 | 6/0/0/0 | No, keep it all |
| `phase.test.mjs` | 158 | 12 | 11 | 0 | 0 | 0 | 1 | 42 | 40/0/0/2 | No: keep the TOOL/STRUCTURE tests, delete the METHOD ones (and the METHOD lines of MIXED) |
| `pr-feedback-skill.test.mjs` | 65 | 8 | 0 | 2 | 0 | 4 | 2 | 20 | 0/4/2/14 | No: delete the METHOD tests, keep TOOL/STRUCTURE, move the 2 GUARD assertions to the contract or a tool check |
| `product-ticket-skill.test.mjs` | 24 | 2 | 0 | 0 | 0 | 2 | 0 | 6 | 0/0/0/6 | **Yes, delete the whole file** |
| `qa-layer.test.mjs` | 92 | 7 | 0 | 0 | 1 | 2 | 4 | 44 | 0/0/15/29 | No: delete the METHOD tests, keep TOOL/STRUCTURE, move the 15 GUARD assertions to the contract or a tool check |
| `review-rounds.test.mjs` | 31 | 2 | 0 | 0 | 0 | 2 | 0 | 4 | 0/0/0/4 | **Yes, delete the whole file** |
| `run-audit-text.test.mjs` | 49 | 4 | 0 | 0 | 0 | 4 | 0 | 13 | 0/0/0/13 | **Yes, delete the whole file** |
| `run-lessons.test.mjs` | 44 | 4 | 0 | 0 | 2 | 2 | 0 | 13 | 0/0/9/4 | No: delete the METHOD tests, keep TOOL/STRUCTURE, move the 9 GUARD assertions to the contract or a tool check |
| `run-stops-and-trees.test.mjs` | 116 | 10 | 0 | 0 | 1 | 6 | 3 | 50 | 0/0/12/38 | No: delete the METHOD tests, keep TOOL/STRUCTURE, move the 12 GUARD assertions to the contract or a tool check |
| `session-tree.test.mjs` | 128 | 9 | 9 | 0 | 0 | 0 | 0 | 27 | 27/0/0/0 | No, keep it all |
| `shared-text-075.test.mjs` | 148 | 13 | 1 | 1 | 1 | 6 | 4 | 51 | 4/2/8/37 | No: delete the METHOD tests, keep TOOL/STRUCTURE, move the 8 GUARD assertions to the contract or a tool check |
| `split-skills.test.mjs` | 85 | 7 | 0 | 3 | 0 | 3 | 1 | 13 | 0/6/1/6 | No: delete the METHOD tests, keep TOOL/STRUCTURE, move the 1 GUARD assertions to the contract or a tool check |
| `start-work-skill.test.mjs` | 74 | 9 | 0 | 3 | 1 | 3 | 2 | 23 | 0/3/4/16 | No: delete the METHOD tests, keep TOOL/STRUCTURE, move the 4 GUARD assertions to the contract or a tool check |
| `subagent-rules-across-skills.test.mjs` | 243 | 16 | 0 | 1 | 1 | 7 | 7 | 105 | 0/7/22/76 | No: delete the METHOD tests, keep TOOL/STRUCTURE, move the 22 GUARD assertions to the contract or a tool check |
| `subagent-seams.test.mjs` | 107 | 8 | 0 | 0 | 0 | 6 | 2 | 39 | 0/1/1/37 | No: delete the METHOD tests, keep TOOL/STRUCTURE, move the 1 GUARD assertions to the contract or a tool check |
| `text-folders-075.test.mjs` | 82 | 6 | 0 | 0 | 0 | 2 | 4 | 23 | 0/4/2/17 | No: delete the METHOD tests, keep TOOL/STRUCTURE, move the 2 GUARD assertions to the contract or a tool check |
| `ticket-tester-skill.test.mjs` | 206 | 21 | 0 | 1 | 0 | 13 | 7 | 86 | 0/2/15/69 | No: delete the METHOD tests, keep TOOL/STRUCTURE, move the 15 GUARD assertions to the contract or a tool check |

## 4. Per test

### audit-record.test.mjs

**Yes, delete the whole file**.

| Test (first 80 chars) | Line | Class | Asserts | Reason |
|---|---|---|---|---|
| the audit record is a rule of the run-artifacts page | 15 | METHOD | 2 | RUN-ART-13..15 IDs exist in a PRD table (record format) |
| no playbook forbids the step or evidence lines an audit reads | 21 | METHOD | 1 | no playbook forbids step/evidence lines (record format) |
| feature-development writes phase lines, AC evidence and a report that is not the | 30 | METHOD | 4 | pins step lines, AC evidence line form and report.md naming; ledger.mjs validate is the tool check |
| the final message is written before the run is closed, so no closed run lacks it | 38 | METHOD | 2 | step order: final-message before status |

### budget.test.mjs

No: keep the TOOL/STRUCTURE tests, delete the METHOD ones (and the METHOD lines of MIXED).

| Test (first 80 chars) | Line | Class | Asserts | Reason |
|---|---|---|---|---|
| a skill with no declared reads fails, and a debt ceiling holds | 83 | STRUCTURE | 4 | self-test of the in-file loadProblem rule |
| every skill under playbooks/ declares its reads or stays under its debt ceiling | 90 | STRUCTURE | 1 | every skill has a "Read on entry" phase table (phase.mjs input) or a debt ceiling |
| the debt list names only skills that still owe it | 95 | STRUCTURE | 2 | debt list names only skills that owe it |
| every skill declares its reads per phase, and the debt list is empty | 102 | STRUCTURE | 2 | debt list empty, every skill budgeted |
| the run contract carries the run-record rules every playbook inherits | 107 | METHOD | 1 | run contract mentions 4b Run records, --batch, Monitor, rev-parse |
| every skill discloses progressively: each reference says when to read it, and ea | 114 | STRUCTURE | 1 | runs tools/doc-audit audit(): read-when and pointer errors (progressive disclosure, links resolve) |
| ${pb}: every read the phase table names exists, sections included | 122 | STRUCTURE | 1 (x15 at run time) | x15 playbooks: every read the phase table names exists, sections included (phase.mjs file lists) |
| ${pb}: every references/ and assets/ path its own files cite exists | 126 | STRUCTURE | 1 (x15 at run time) | x15 playbooks: every references/ and assets/ path cited exists (links resolve) |
| loads, for the record | 139 | STRUCTURE | 0 | loads reported as diagnostics, never a failure (budgets reported) |

### bug-resolution-skill.test.mjs

No: delete the METHOD tests, keep TOOL/STRUCTURE, move the 65 GUARD assertions to the contract or a tool check.

| Test (first 80 chars) | Line | Class | Asserts | Reason |
|---|---|---|---|---|
| the intake lists each attachment as opened or not, and the pre-flight gate reads | 18 | METHOD | 2 | intake Attachments field format; G-PRE wording |
| a detached tree belongs to one run | 24 | GUARD | 2 | a detached tree is named per run, so two runs never share one (shared-tree safety) |
| the reproduction loop has a ceiling, then explores or changes method | 30 | METHOD | 4 | reproduction cap: 5 attempts or 15 minutes |
| exploring is not skipped because the run is headless | 38 | MIXED | 2 | GUARD: headless is never a reason to skip (L40); METHOD: explore live per browser-testing.md (L42) |
| missing data is found or created at G-PRE, never intercepted; verification keeps | 46 | MIXED | 7 | GUARD: an intercepted integration stays probable, the changed server is never intercepted (L53-54, evidence bar); METHOD: data found at G-PRE, no-hunt wording placement (L48-52, L55) |
| the reproduction reads no diagnosis file; the diagnosis brief reads them (plan 0 | 58 | METHOD | 3 | reproduction brief reads no diagnosis file (which files each brief reads) |
| the stack warms while the review reads | 68 | METHOD | 1 | warm the stack during review |
| the full suite runs every time, once, at the shipping HEAD, through verify.mjs ( | 72 | GUARD | 7 | the full suite runs every time, once, at the shipping HEAD, through verify.mjs, never beside a running process (P-REGRESSION) |
| the full suite may run before the e2e at the final HEAD when the run would wait, | 85 | MIXED | 4 | GUARD: suite result stands only while HEAD does not move, refuses beside a live process, no small-fix skip (L88-90); METHOD: may run before the e2e when the run would wait (L87) |
| the ship sheet shows a suite not run only as kind: none, and the judge\ | 93 | MIXED | 3 | GUARD: a suite not run is shown as kind: none, never as run (L95); METHOD: QA/judge slot wording (L96-97) |
| a suite bound as a skill or recipe runs through suite --cmd or suite record; a b | 100 | GUARD | 4 | a skill/recipe suite runs through verify.mjs suite --cmd/record, which refuses output without the full HEAD SHA; baselines by ID (tool-enforced: verify.mjs) |
| the verify block has a Build row from build_cmd, and failures compare by test, t | 107 | GUARD | 5 | failures compare to the baseline by test/type-error/lint ID; related tests are every test importing a touched file (P-REGRESSION) |
| a file that fails to load in the full run is run alone, without a hunt for the c | 116 | METHOD | 3 | a file that fails to load runs alone, no hunt |
| a non-test fix made at verification returns to review for its diff; a second fix | 122 | MIXED | 9 | GUARD: a non-test fix at verification returns to review for its diff; unreviewed test-only commits are named on the ship sheet (L124, L127-128, L132); METHOD: X-REPEAT, banned old wordings (L125-126, L129-131) |
| the agent types exist, restricted, run a named skill, and the steps name them wi | 135 | MIXED | 13 | STRUCTURE: agents frontmatter (executor edits, reviewer read-only Read/Grep/Glob/Bash, Skill, name, maxTurns, eos-version, no Agent/connector) (L136-151); METHOD: p1 and review-brief wording (L152-157) |
| a long subagent hands over at a ceiling, which is not a stuck agent | 160 | METHOD | 4 | 60-call ceiling wording in rule, contract, brief, p1 |
| an investigation that hits its ceiling before a red G1 stops at G-REPRO, not at  | 167 | METHOD | 3 | investigation ceiling before a red G1 fails to step 11 |
| a reproducer that hits its ceiling before its first attempt hands over as contra | 174 | METHOD | 2 | ceiling before the first attempt is a plain hand-over |
| waits wake the main thread only when it has something to do | 180 | METHOD | 2 | wake cadence (every 4 minutes) |
| a blocker is asked at once, in any phase | 186 | GUARD | 5 | a blocker (rejected login, X-BLOCKED) is asked at once in any phase (R-ASK-01) |
| a rejected credential stops the reproduction instead of spending attempts | 196 | GUARD | 4 | a rejected credential stops the reproduction, never treated as a broken test (R-ASK-01) |
| no loop runs on without asking | 204 | MIXED | 4 | GUARD: a second method past its ceiling stops the loop (L205, R-ASK-01 failing loop); METHOD: hand-over cap removal, wake wording (L208-210) |
| a return cut by the turn limit is recognised, and only types with a limit are he | 213 | METHOD | 7 | closing-line conventions for cut returns |
| the decision that rejected counts says it was changed | 223 | METHOD | 2 | ADR-0014 status and hyper wording |
| a 401 or 403 after the login is not a rejected credential | 228 | METHOD | 2 | a 401/403 after login is not a rejected credential |
| a blocker comes first, and every reader of the exits gives one answer | 234 | MIXED | 9 | GUARD: a rejected login or missing variable is X-BLOCKED everywhere; a scheduled job has nobody to ask (L237-243); STRUCTURE: rules/index.md counts (L244); METHOD: branch order in p1 (L236) |
| no step still treats a rejected login as a test to fix | 247 | GUARD | 4 | no step retries a rejected login as a test to fix (X-BLOCKED, not retried) |
| the reproduction sheet can say a method ran past its ceiling, and an answer rest | 255 | METHOD | 2 | repro sheet wording for a method past its ceiling |
| a quiet subagent is asked about, and the owner decides whether it stops | 261 | METHOD | 1 | a quiet subagent: tell the owner with wait/stop choice |
| the skill says which version holds these rules | 265 | STRUCTURE | 1 | eos-version frontmatter value (pins "0.11.0") |
| the architecture says when delegation pays, and the lessons carry the numbers | 269 | MIXED | 5 | STRUCTURE: every EFF ID is used once (L276); METHOD: architecture and EFF rows mention (L271-275) |
| each agent type names its model, and no dispatch to an eos-* type passes one (pl | 280 | MIXED | 9 | STRUCTURE: agents' model frontmatter is a value the harness accepts (L281, pins exact model IDs L283-285); METHOD: no model on dispatches, types per phase (L288-292) |
| the intake holds an Items table, product-ticket keys map onto it, and an unknown | 296 | MIXED | 4 | STRUCTURE: intake Items table header (ID, Kind, Quote, Source) that checks.mjs g1 parses (L298); GUARD: an unknown PRE is asked, never a default (L301); METHOD: kinds and key mapping (L299-300) |
| the pre-flight asks the fidelity items first and G-PRE finds or creates the test | 304 | MIXED | 6 | GUARD: never another tenant, role or record in place of the ticket's; untouched existing data; settings, flags, tenant config and irreversible writes need R-SAFE-01; a forced condition passes only as a PRE item (L307, L310-312); METHOD: fidelity items first, G-PRE wording (L306, L308) |
| G1 records a Coverage table, checked by code, and the ceiling falls back to G-RE | 315 | MIXED | 7 | STRUCTURE: Coverage table header and checks.mjs g1 gate (L317-320); GUARD: a static diagnosis is a deviation the owner takes knowingly, ceiling falls to G-REPRO (L321, L323); METHOD: wording (L322, L324) |
| the investigation brief holds only settled inputs, checked before the dispatch | 327 | MIXED | 2 | GUARD: the reproducer gets no hypothesis or expected cause (L328, independent proof); STRUCTURE: checks.mjs brief runs before dispatch (L329) |
| the fidelity judge runs at G1, and its fail is a question to the owner | 333 | MIXED | 10 | GUARD: an independent eos-reviewer judge; not performed/unclear never passes on its own (L336, L338); STRUCTURE: its eval case exists (L346); METHOD: file names, one numbered question, dispatch count, tokens (rest) |
| the fix subagent is dispatched, and its brief keeps the hand-back interface | 349 | METHOD | 6 | fix subagent dispatch and brief interface tokens |
| the reproduction subagent returns after G1 is recorded, and the diagnosis is a n | 362 | METHOD | 6 | reproduction subagent returns after step 10; diagnosis is a new investigator |
| related checks run through the verify tool by default, and a base run happens on | 374 | METHOD | 5 | related checks through the verify tool; base run only on a failure at HEAD |
| verification settles stackless rows beside the review, and the fix agent classif | 384 | METHOD | 7 | stackless rows settled beside the review; who classifies suite failures |
| stop, print and wait is said once in messages.md, and the steps cite it | 397 | MIXED | 3 | GUARD: a stop stops the run's processes (L398, R-OPS-01); METHOD: said once in messages.md, cited by four phase files (L399-403) |
| the go-ahead has no fresh-session sentence, writes the hyper stop file only when | 406 | METHOD | 5 | go-ahead sentences, hyper stop file, estimate line |
| the sheets open with the answer, drop the none line, and offer the ticket commen | 415 | MIXED | 10 | GUARD: the ticket comment is only offered as outward §2 says, unanswered is C (L424-428, R-OUT-01); METHOD: verdict slot first, item 0, Outside-the-project slot (L416-423) |
| the bug text keeps no dated story, measured anecdote or machine-local tool term  | 433 | MIXED | 2 | STRUCTURE: no machine-local tool term (L436-438); METHOD: banned anecdote strings (L435) |

### e2e-kit-capabilities.test.mjs

No: keep the TOOL/STRUCTURE tests, delete the METHOD ones (and the METHOD lines of MIXED).

| Test (first 80 chars) | Line | Class | Asserts | Reason |
|---|---|---|---|---|
| the template ships the six base capabilities, a project adapter and one user fix | 17 | STRUCTURE | 8 | template ships the capability files, adapter shape, no import cycle |
| an unadapted capability throws its name and field at first use, and reads as una | 31 | TOOL | 5 | imports template adapt.ts: notAdapted throws its name and field |
| npm run check lists which capabilities the project adapted | 42 | TOOL | 3 | runs template check-kit.mjs: lists adapted capabilities |
| one doc per capability, found through one index, its interface a pointer into th | 59 | STRUCTURE | 7 | one doc per capability with its headings; each code pointer resolves to an export line |
| the sweep is generic: it removes each recorded or tagged record through the adap | 78 | STRUCTURE | 4 | template sweep wiring (regex over code) |
| the sweep removes recorded and tagged records, keeps what it cannot remove, and  | 86 | TOOL | 3 | runs template sweepKinds: removes, keeps, survives a failing search |
| records are cleaned up before the API they call is disposed, for the default ide | 124 | TOOL | 6 | fixture teardown order and runs template closers() |
| an identity\ | 146 | TOOL | 6 | runs template headersOf/headersIn (never a silent call in the default tenant) |
| the default signed-in check never takes a sign-in page for a signed-in one | 157 | TOOL | 2 | runs template formSignIn signed-in matcher |
| the sweep removes each record with the login of the identity that made it, and s | 165 | TOOL | 6 | runs template sweepKinds per identity and tag delimiter |
| a tenant header has one home, carried by each identity\ | 202 | STRUCTURE | 5 | template tenant header wiring (regex over code) |
| generic traps live with the capability they belong to; the catalog keeps the pro | 212 | METHOD | 5 | traps placed with their capability doc; SKILL wording |

### e2e-kit-field-gaps.test.mjs

No: delete the METHOD tests, keep TOOL/STRUCTURE, move the 1 GUARD assertions to the contract or a tool check.

| Test (first 80 chars) | Line | Class | Asserts | Reason |
|---|---|---|---|---|
| a typed password never survives a failed sign-in: no trace of the setup, and a t | 20 | TOOL | 7 | runs template scrub.mjs: no trace or text keeps a typed password (secrets, already code-enforced) |
| the target defaults to the one the build sets, and the documented commands go th | 42 | STRUCTURE | 8 | template env default target, package scripts go through run.mjs, windowsHide |
| brief prints one area within 3k characters from the kit\ | 90 | TOOL | 11 | runs template brief.mjs on a fixture kit |
| how-to recipes are part of the kit: one shape, routed from the README, named in  | 112 | MIXED | 6 | STRUCTURE: catalog table headers brief.mjs reads, README routes (L116-120); METHOD: recipe shape words (L115) |
| check-kit refuses index locators, a spec that registers or uses an unknown ident | 134 | TOOL | 6 | runs template check-kit.mjs lint: index locators, unknown identity, placeholders |
| an unknown identity fails at once, naming the file to add it to and the map it c | 157 | STRUCTURE | 1 | template identities.ts error message |
| the setup proves the default identity landed in its home tenant before any spec  | 161 | TOOL | 5 | runs template homeMismatch (identity lands in its home tenant) |
| the API reaches each of the back end\ | 170 | STRUCTURE | 4 | template API types and gql signature |
| a select clicks the options the user sees, and the offscreen accessibility copy  | 178 | STRUCTURE | 3 | template Select uses visible options; trap doc mention |
| a record kind with one active record per slot makes it in a free slot | 185 | METHOD | 3 | free-slot advice in docs |
| the harvest rewrites the candidates, measures flow coverage and ends with a beha | 191 | METHOD | 6 | harvest coverage and G-KIT sheet wording |
| the retro reads the traps the run reported and turns a repeated flow into a help | 203 | METHOD | 2 | retro reads traps, writes recipes |
| a run loads the kit brief, recipes and helpers as it needs them, and never regis | 212 | METHOD | 3 | ac-verify names brief, recipes, never register an identity (check-kit enforces the latter) |
| a sign-in that throws inside a test still drops its trace: the login annotation  | 221 | STRUCTURE | 1 | template fixture pushes the login annotation before sign-in (code order that keeps a password out of traces) |
| the scrub finds every usual password variable name and the JSON-escaped form of  | 229 | TOOL | 5 | runs template scrub passwordEnvs/secretsOf/scrubFile |
| the runner keeps Playwright\ | 248 | TOOL | 4 | runs template run.mjs with a fake runner: exit status kept, password redacted |
| brief takes an area tag written with or without its @ | 272 | TOOL | 2 | runs template brief.mjs with @tag |
| the home check waits for the page to show its tenant before it fails | 287 | STRUCTURE | 1 | template verifyHome waits within a bound |
| every command the skill and the kit teach goes through the runner | 293 | GUARD | 1 | no doc teaches the raw runner command, so every run goes through the scrubbing runner (secrets) |

### e2e-kit-guides.test.mjs

No: delete the METHOD tests, keep TOOL/STRUCTURE, move the 1 GUARD assertions to the contract or a tool check.

| Test (first 80 chars) | Line | Class | Asserts | Reason |
|---|---|---|---|---|
| the sweep reuses the saved login: no sign-in by password on every invocation | 15 | MIXED | 4 | GUARD: no credential, env password or login call where the sweep runs (L23, secrets); STRUCTURE: template teardown wiring (L19-21) |
| a red at the base waits at most 10 s per assertion | 26 | STRUCTURE | 2 | template playwright config expect timeout <= 10 s |
| the widgets apps repeat are component objects, reachable from App | 33 | STRUCTURE | 2 | template exports the component objects, reachable from App |
| the catalog names only what the kit has: a check runs before every commit | 40 | STRUCTURE | 3 | template package.json check script runs check-kit.mjs; SKILL names npm run check |
| check-kit passes a catalog that names what the kit has and fails each name or pa | 47 | TOOL | 7 | runs the template's scripts/check-kit.mjs on a fixture kit |
| the kit carries its own guides, each read only when its task comes up | 83 | STRUCTURE | 5 | template guides exist, each has Read when:, README links each |
| the generic traps past runs paid for seed every new catalog | 96 | METHOD | 3 | ui-traps.md lists the trap topics |
| what a saved login cannot keep is kept beside it, and every context is prepared  | 103 | STRUCTURE | 10 | template code: session prep, sessionStorage save, context fixture, orphan guard |
| a run loads from the kit README index only what a step needs, with no throwaway  | 121 | METHOD | 2 | load from the kit README index, no throwaway spec (micro-tactic) |
| a back end with no screens gets an API-only kit: same logins and data, no browse | 127 | METHOD | 6 | API-only kit page content and link |

### e2e-kit-retro.test.mjs

No: delete the METHOD tests, keep TOOL/STRUCTURE, move the 12 GUARD assertions to the contract or a tool check.

| Test (first 80 chars) | Line | Class | Asserts | Reason |
|---|---|---|---|---|
| the shared Finish runs the Kit retro before it stops the processes, only when a  | 16 | METHOD | 7 | Finish order: Kit retro before Stop, continued by ID, skip conditions |
| feature-development, whose Finish is its own, runs the same retro first | 29 | METHOD | 2 | feature-development Finish runs the retro first |
| the retro reads only the run\ | 35 | METHOD | 4 | retro inputs, "Nothing to add", 10-minute box |
| additive changes apply behind the gates; a change to existing code goes to the o | 43 | MIXED | 10 | GUARD: a change to existing kit code goes to the owner (L48); METHOD: additive rules, gate command, regression folder (L45-47, L49-57) |
| the retro works in a clone and fast-forwards the kit, logged, without disturbing | 60 | MIXED | 7 | GUARD: unlink the shared node_modules junction before removing the clone, ff-only, R-OPS-01 (L65-66, L68, L70, shared-resource safety); METHOD: clone, architecture and log wording (L62, L67, L69) |
| a tracked suite, an evaluation and a gap in Core each take their own path | 73 | MIXED | 4 | GUARD: tracked suite gets only the catalog, R-PROJ-01 (L75, L78); METHOD: evaluation path, --candidate (L76-77) |
| ac-verify and the kit leave what a run added for the Kit retro, not for a later  | 81 | METHOD | 6 | additions left for the retro, not the harvest; README mentions |
| R-LEARN-01 and G-LEARN carry a gap in Core\ | 96 | METHOD | 2 | R-LEARN-01 and G-LEARN mention the kit gap candidate |
| review 2026-11-27: the retro fits every playbook that reaches it, and its commit | 103 | MIXED | 16 | GUARD: target is a local stack only, deployed env gets docs/catalog/own specs only, a differing file is never moved or deleted, R-SCOPE-01 never commits to a client repository (L107-108, L113, L115); METHOD: work paths, commit copies, R-AGT-01, SKILL exception lines, Finish order (rest) |
| the template ships the log the retro and the harvest append to, and keeps instal | 125 | MIXED | 3 | GUARD: kit .gitignore keeps .env out (L131, secrets); STRUCTURE: template harvest-log and ignores (L128-131) |
| a changed ticket-folder file is versioned as .r<N>, and ticket runs name their f | 135 | METHOD | 3 | .r<N> versioning; ticket runs name files |
| a run that closes partial or parks at its ship sheet still runs the spec-commit  | 144 | METHOD | 6 | partial close runs spec-commit and catalog parts |
| the kit template check prints cross-ticket imports, fixed-time waits and an untr | 154 | TOOL | 5 | runs the template check-kit.mjs on a fixture git kit |
| the kit guides name no component library, API protocol or one product\ | 178 | STRUCTURE | 6 | kit guides name no component library or API protocol (vendor neutrality, hardcoded names: belongs in the tool-term list) |

### e2e-kit-skill.test.mjs

No: delete the METHOD tests, keep TOOL/STRUCTURE, move the 12 GUARD assertions to the contract or a tool check.

| Test (first 80 chars) | Line | Class | Asserts | Reason |
|---|---|---|---|---|
| it is a skill with no run of its own, and its three modes | 15 | MIXED | 3 | STRUCTURE: eos-kind "skill" frontmatter (L17); METHOD: no run folder, three mode names (L18-19) |
| a repository that tracks a suite keeps it as the kit; otherwise the kit is a Vau | 22 | METHOD | 3 | kit location: tracked suite or Vault folder with its own git |
| login state and test output never enter the Vault, and two sessions sharing a ki | 29 | GUARD | 5 | login state and test output never enter the Vault (secrets); checks the template's env.ts code |
| the maps stay canonical: the catalog keeps kit facts, links to the map and holds | 39 | MIXED | 3 | GUARD: catalog holds env-var names only, never a value (L41, secrets); METHOD: links and template headings (L42-44) |
| a run writes only its own ticket specs; shared support changes through build and | 47 | METHOD | 2 | run writes its own ticket specs; harvest-log name |
| it writes only in the session of the project the kit belongs to | 53 | GUARD | 1 | writes only in the session of the kit's project (R-PROJ-01) |
| the harvest reads only, runs in one subagent, and promotes a spec only after a g | 57 | MIXED | 6 | GUARD: the harvest is read-only (L60); METHOD: one subagent, quarantine folder, promotion rule (L59, L61-64) |
| the architecture is the researched standard, each practice with its source | 67 | METHOD | 4 | architecture page cites researched practices and 8 doc links |
| the template logs in once per identity and reuses the state across runs | 75 | MIXED | 5 | GUARD: template config is headless (L79, R-OPS-03); STRUCTURE: template code (setup dependency, storageState, json reporter, fresh-state reuse) (L77-78, L80, L82) |
| the template targets no host but localhost, and every template file is named by  | 86 | MIXED | 2 | GUARD: template names no host but localhost (L90-91, never production); STRUCTURE: every template file is named by the skill (L92) |
| a rejected login fails the setup, and quarantine runs only on its own project | 96 | STRUCTURE | 4 | template code: rejected login throws, quarantine project wiring (and the harvest command line) |
| a repository that tracks a suite gets only the catalog, and the sheet comes befo | 104 | MIXED | 7 | GUARD: tracked-suite repos get only the catalog, the G-KIT sheet precedes any write (L107, L110); METHOD: step numbers, Done when, run note (L106, L108, L111-112) |
| the e2e_kit binding is defined where the other spec bindings are | 115 | STRUCTURE | 1 | the e2e_kit binding is defined beside the other spec bindings in workspace.md |

### e2e-kit-use.test.mjs

No: delete the METHOD tests, keep TOOL/STRUCTURE, move the 10 GUARD assertions to the contract or a tool check.

| Test (first 80 chars) | Line | Class | Asserts | Reason |
|---|---|---|---|---|
| ac-verify §2: one harness rule for every playbook, ticket-tester included, per t | 14 | METHOD | 4 | harness tactics: one server per tree, one login per identity, step numbers 16-20 |
| a bound kit: specs in its ticket folder, its catalog at hand, its commit recorde | 22 | MIXED | 6 | GUARD: no harness, config or dependency folder made in a client tree (L29, no unasked tracked change); METHOD: kit folders, catalog, commit record (L24-28) |
| readiness probe: port, installed dependencies, services, the deployed build and  | 32 | METHOD | 4 | readiness probe micro-tactics (port, npm ls, tenant) |
| every network wait has its own timeout, and a harness red is looked up in the ca | 40 | METHOD | 3 | network-wait timeouts and locator-trap catalog lookup (micro-tactics) |
| a deployed verification cites the CI or the dev run instead of rerunning lint, t | 48 | GUARD | 7 | a deployed verification may cite a check only when a source covers that check at that commit; otherwise it runs (proof-bar reuse boundary) |
| a kit spec runs at the base from the kit, never copied into a base tree | 61 | METHOD | 2 | kit spec runs at the base from the kit, not copied into a base tree |
| with a Vault kit the tracked regression test is a unit or integration test, or t | 68 | GUARD | 2 | with a Vault kit the shipped regression test is a tracked unit/integration test CI runs, else an owner item (P-REGRESSION) |
| the briefs hand the kit to the subagent | 74 | METHOD | 1 | briefs carry the {kit} slot |

### explore-then-codify.test.mjs

No: delete the METHOD tests, keep TOOL/STRUCTURE, move the 20 GUARD assertions to the contract or a tool check.

| Test (first 80 chars) | Line | Class | Asserts | Reason |
|---|---|---|---|---|
| the agents that test get their own isolated browser tool, started through EOS_CO | 26 | STRUCTURE | 5 | agents frontmatter: executor/investigator list the browser tools and an inline server via EOS_CORE; the reviewer has none |
| one home for the method: four moves, a row per moment, headless, a login by file | 38 | MIXED | 12 | GUARD: headless (R-OPS-03), a login is never typed, reading cookies/storage/auth headers forbidden (L43-45, L51); METHOD: four move headings, moment rows, commands, discovery-spec wording (L40-42, L46-50) |
| no other file prescribes a discovery spec: they point to the method | 54 | METHOD | 2 | only browser-testing.md mentions a discovery spec; seven files point to it |
| each moment keeps its gates: a reproduction is red on the assertion, a re-test a | 70 | MIXED | 5 | GUARD: only the test run with the bound command passes G1 (red reproduction, L71); METHOD: re-test/PR-fix rerun wording (L72-75) |
| a snapshot or screenshot never takes a filename, which writes into the checkout  | 81 | GUARD | 1 | a snapshot or screenshot never takes a filename that writes into the checkout (no stray tracked change) |
| the browser rule binds the main thread and every subagent, and each report says  | 85 | MIXED | 21 | GUARD: a tool that cannot reach the screen is a blocker told to the owner at once, never a silent fallback (L95-98, L100, L103); METHOD: browser used/not used report line in rule, agents and seven briefs, locator source (rest) |
| the agent knows what docs and helpers exist and loads them as it needs them, wit | 130 | MIXED | 21 | GUARD: a helper run outside a spec never prints a header, token or cookie, errors print their first line only (L148-151, secrets); STRUCTURE: tsx pinned, no unpinned download (L147, L157); METHOD: no reading ladder, brief as shortcut (rest) |
| the browser tool runs set up the way the project specs are; only a secret in a r | 165 | MIXED | 13 | GUARD: never return or print a cookie, storage value or header; login used by path, never by value (L171, L178, L182); METHOD: run-code setup, launch args, route recipe, env names (rest) |
| R-TEST-05 is one always-loaded line that points to the method, with its index ro | 186 | MIXED | 7 | STRUCTURE: rules/index.md row for R-TEST-05 and the rule count (L195-196); METHOD: R-TEST-05 wording (L189-193) |
| the kit fails fast: bounded actions and navigations, the evidence reporter befor | 199 | MIXED | 6 | GUARD: evidence reporter runs before the scrub reporter so the scrub covers it (L203, secrets); STRUCTURE: template timeouts, session project, script (L201-202, L204-206) |
| the evidence reporter writes one row per test run: AC ids, status, duration, fir | 209 | TOOL | 7 | runs the template evidence-reporter.mjs |
| check-kit prints a fixed-time wait and a cross-ticket import of a spec under spe | 258 | TOOL | 3 | runs template check-kit.mjs: ticket-folder findings exit 0 |
| check-kit fails a fixed-time wait in a helper of the kept shelf and prints one i | 265 | TOOL | 5 | runs template check-kit.mjs: kept-shelf helper fails |
| check-kit still refuses a fixed sleep, network idle and an element ref in a spec | 276 | TOOL | 4 | runs template check-kit.mjs: fixed sleep, network idle, element ref fail |
| npm run session prints the target, the files and a login code that names paths o | 284 | TOOL | 5 | runs template session.mjs: prints paths, never a saved-login value |
| the runner prints each failure from the evidence file, so nothing parses the log | 309 | TOOL | 4 | runs template run.mjs: prints failures from evidence.json |
| the runner never prints an older evidence file, and shows a run-level error when | 334 | TOOL | 3 | runs template run.mjs: no stale evidence, run-level error |
| the sign-in keeps its own, longer timeouts under the kit\ | 359 | STRUCTURE | 2 | template sign-in timeouts |
| config-check fails a Playwright MCP that is headed or shares one profile, and pa | 364 | TOOL | 6 | runs tools/config-check.mjs browserMcpFindings (headed or shared-profile browser fails: R-OPS-03 enforced in code) |
| housekeeping removes old browser-tool output, which may hold snapshots of signed | 398 | GUARD | 1 | housekeeping removes browser-tool output that may hold signed-in snapshots (secrets) |

### feature-development-skill.test.mjs

No: delete the METHOD tests, keep TOOL/STRUCTURE, move the 34 GUARD assertions to the contract or a tool check.

| Test (first 80 chars) | Line | Class | Asserts | Reason |
|---|---|---|---|---|
| it is a skill that installs; its body and its load up to the plan are reported | 22 | STRUCTURE | 3 | eos-kind, installer accepts it, phase table names G1.9; body and load reported as diagnostics |
| Ship names the host-sync merge it must recognise, which a size cap once cut (pla | 33 | METHOD | 1 | Ship names the host-sync merge example |
| it loads no contract machinery | 37 | METHOD | 2 | loads no run-contract machinery |
| the phases keep the owner\ | 45 | MIXED | 3 | GUARD: the run waits and stops at G1.9 (plan), G-VALIDATE and G4.4 (ship) (L50-51, owner stops); METHOD: the nine phase headings in order (L46-48) |
| the ok at validation is recorded, so a lost session resumes at the tests and not | 55 | METHOD | 1 | validation ok recorded as answer + gate line |
| a resumed run reads its review lines, so it reuses the branch and keeps the roun | 60 | MIXED | 5 | GUARD: a leftover server is stopped by its PID (L66, R-OPS-01); METHOD: resume reads ledger lines, branch reuse, git status (rest) |
| a change asked at validation has a way out: its clean round is what passes the g | 70 | METHOD | 2 | clean round passes G-VALIDATE; evidence path |
| the pid reaches the ledger: the heredoc that records a server is unquoted | 76 | METHOD | 2 | heredoc records the server PID (micro-tactic) |
| review rounds outside Review count in the 3, and a run with none left asks | 82 | METHOD | 3 | review rounds outside Review count in the 3 |
| a fix to product code in the test phase gets the full suite again, so "clean" is | 89 | GUARD | 1 | a product-code fix in the test phase reruns the full suite (full suite at the shipping HEAD) |
| the test subagent is told how to record its servers, and the rule allows it | 93 | METHOD | 3 | test subagent process line format; R-AGT-01 mention |
| the closing message repeats each Done when item as met or not | 100 | GUARD | 1 | closing repeats each Done when item met or not, with its evidence (R-SCOPE-01 hand-back proof) |
| ticket-tester reads the plan this skill writes, not the files it no longer write | 105 | STRUCTURE | 2 | ticket-tester's plan source row points to sheets/plan.md this skill writes (cross-playbook file contract) |
| it runs on its own and asks when in doubt, never assuming | 112 | GUARD | 3 | asks when in doubt, never assumes (R-ASK-01) |
| review stops at the first round with no Critical or High, at most 3 | 118 | METHOD | 3 | review at most 3 rounds, stops at the first clean |
| e2e is written only in the test phase, and unit and integration stay test-first | 124 | MIXED | 4 | GUARD: a failing unit/integration test first (L126, R-TEST-01); METHOD: no e2e in Build, no red run for e2e, rule mention (L127-129) |
| the test phase covers the whole API, the UI and every other test, with the suite | 132 | MIXED | 4 | GUARD: full suite once, any non-test fix returns to review (L136-137); METHOD: real API, e2e written once (L134-135) |
| the run records what the cockpit needs through batched appends | 140 | MIXED | 5 | TOOL: cockpit runMilestones/GATE_MILESTONES on fixture events (L144-155); METHOD: --batch, rev-parse, Monitor mentions (L141-143) |
| every path the bundle cites exists | 158 | STRUCTURE | 1 | every references/assets path the bundle cites exists |
| the plan is one decision sheet: goal, out of scope, estimate, done when | 164 | GUARD | 2 | the plan is the R-SCOPE-01 decision sheet: goal, out of scope, estimate, Done when, regression |
| plan 057: the map writes edit points, starts from the ticket\ | 170 | METHOD | 9 | map edit-point line grammar, stamp, item numbers, map type |
| plan 057: Build runs in one balanced-tier executor from its brief, continued for | 186 | METHOD | 13 | build brief format, executor type, continuation, EFF-34 |
| plan 057 review: every later fix has an owner, and the build lines pass the ledg | 207 | METHOD | 14 | later fixes go to the continued subagent; brief details |
| plan 056: the intake copies each AC word for word with its test data, and a fram | 234 | GUARD | 2 | each AC copied word for word with its test data; an unreadable frame (work-account design binding, R-ACCT-01) is asked now (P-AC, P-DESIGN) |
| plan 056: a proof through another flow stays open until the owner answers | 240 | GUARD | 4 | an AC proved through another flow stays open until the owner answers (P-AC, no proxy) |
| plan 056: a linked frame needs a capture, and its differences are one numbered q | 251 | MIXED | 4 | GUARD: a linked frame requires a capture, differences in order/copy/state/position/size/colour/type count (L253-254, L256, P-DESIGN); METHOD: one numbered question per frame (L257) |
| plan 061: the design spec is read by values once, at the Map, and every later ph | 263 | MIXED | 7 | GUARD: design-parity spec by values (radius per corner, computed style), owner's words decide, tests measure against it (L265-266, L275, P-DESIGN; note a design-tool-specific call name is pinned); METHOD: read at the Map, item 6, at most 5 paths (L267-273) |
| plan 061: a request to test an open PR is routed, and testing and completing it  | 278 | METHOD | 7 | open-PR routing and Verify first steps |
| plan 075: Evaluation only and Verify first are read when their trigger holds; th | 291 | METHOD | 6 | evaluation-only and verify-first read on trigger; no anecdote |
| plan 061: the plan asks once for every shared write, and never defaults against  | 301 | GUARD | 4 | the plan asks for every record a proof creates on a shared environment; never defaults against the owner's words |
| plan 061: an environment fact the owner states is checked before Build | 309 | METHOD | 1 | an environment fact is checked with one command before Build |
| plan 061: one build executor per repository, and a request after Finish is a new | 314 | METHOD | 5 | one build executor per repository; a request after Finish is a new run |
| plan 075: a file inside the plan\ | 326 | MIXED | 3 | GUARD: a change beyond the plan (behaviour, module, repository, contract) is an open choice that stops (L329); METHOD: an in-plan file is listed, not a stop (L328, L330) |
| plan 075: the map is a dispatch; a ticket that names its files and links no fram | 333 | METHOD | 4 | map is a dispatch; same investigator drafts the plan |
| plan 075: a follow-up run and its one review | 342 | GUARD | 1 | a follow-up still gets its one review (R-REV-01) |
| plan 075: one answer line names the items it answers | 347 | METHOD | 2 | one answer line names its items |
| plan 075: product\ | 353 | GUARD | 1 | product size S skips plan and executors but keeps one eos-reviewer review |
| plan 075: the plan sheet opens with what the owner decides and cites per-AC deta | 358 | MIXED | 7 | GUARD: no open question left out (L369, R-ASK-01); METHOD: slot order and per-AC citation form (L361-368) |
| plan 075: the ship sheet opens with its answer and offers the ticket comment in  | 372 | MIXED | 3 | GUARD: the ticket comment is shown before it posts, unanswered is C (L376, L378, R-OUT-01); METHOD: first slot wording (L375) |
| plan 075: the feature and product text names no machine-local tool or vendor ter | 381 | STRUCTURE | 1 | no machine-local tool term in the bundle (duplicates doc-audit M-09) |

### hyper-mode.test.mjs

No: delete the METHOD tests, keep TOOL/STRUCTURE, move the 24 GUARD assertions to the contract or a tool check.

| Test (first 80 chars) | Line | Class | Asserts | Reason |
|---|---|---|---|---|
| hyper.md §1 lists the seven delivery playbooks the owner chose, and each exists | 23 | GUARD | 2 | the autonomous mode covers exactly the seven playbooks the owner chose (scope of the standing yes), each exists |
| every covered playbook names its gates for the mode and points to hyper.md | 28 | METHOD | 1 | each covered SKILL.md has a Hyper mode line pointing to hyper.md |
| hyper.md §5 says what the mode does in each covered playbook, once | 32 | MIXED | 3 | GUARD: G-VALIDATE stops on a Critical/High left, the push to a tested PR's branch waits (L35-36); METHOD: one bullet per playbook (L34) |
| every other playbook says it ignores --hyper | 39 | GUARD | 1 | every other playbook ignores --hyper (no autonomy outside the owner's list) |
| start-work under --hyper shows no menu, takes the recommended option and hands t | 43 | METHOD | 1 | start-work under --hyper: no menu, option 1 |
| "modo autônomo" is an alias of --hyper, and the pilot file is gone | 47 | METHOD | 4 | "modo autonomo" alias, pilot file gone |
| outward: only push and the PR; every other outward item waits | 54 | GUARD | 12 | outward under --hyper: only push and PR, every other outward item waits; ready vs draft PR condition (R-OUT-01) |
| hyper never passes G-REPRO, and stops on a fidelity gap, a judge fail or an opti | 75 | GUARD | 5 | hyper never passes G-REPRO; stops on a fidelity gap, a judge fail, an option leaving a quoted AC unmet |
| ADR-0014 says ADR-0015 replaced its mode | 87 | METHOD | 1 | ADR-0014 status line says superseded |
| hyper: feature-development G4.4 stops while an AC row rests on a proxy or a desi | 92 | GUARD | 1 | hyper G4.4 stops while an AC rests on a proxy or a design difference is open (P-AC, P-DESIGN) |
| hyper: G-PRE assumes a map-recommended high-risk default and shows it, while a c | 99 | MIXED | 5 | GUARD: a credential, an access or an unanswerable item still stops (L102); METHOD: assumed map default shown on G1, at most 5 (L101, L103-106) |

### lean-records.test.mjs

No: keep the TOOL/STRUCTURE tests, delete the METHOD ones (and the METHOD lines of MIXED).

| Test (first 80 chars) | Line | Class | Asserts | Reason |
|---|---|---|---|---|
| no playbook asks for a time, outward, labels or render record | 18 | METHOD | 1 | bans -time/-outward/-labels/-render evidence IDs (record format) |
| no playbook asks in prose for a budget, render or label record | 27 | METHOD | 1 | bans prose budget/render/label records |
| the run contract defines the gate snapshot, and Finish writes it before the repo | 33 | METHOD | 2 | gate snapshot defined; Finish writes it before report.md (order) |
| the final message points to the sheet or report instead of restating it | 40 | METHOD | 3 | final message points to the sheet instead of restating it |
| the run contract orders no validate or budget check as a call of its own at ever | 48 | METHOD | 6 | contract orders no separate validate/budget call |
| evidence-records.md section 2 asks for a heredoc batch line, not a JSON file per | 58 | METHOD | 3 | heredoc batch instead of a JSON file per line |
| bug-resolution P6 orders no g4 call of its own: the append of the gate line runs | 66 | METHOD | 3 | P6 orders no g4 call; describes what ledger.mjs append refuses |
| the gate snapshot says where its minutes come from | 74 | METHOD | 1 | gate snapshot names its minutes source |
| 2b: no playbook keeps an appended staging file; the append deletes it | 86 | METHOD | 2 | no appended staging file |
| 2b: a step line asks for no model or minutes: the session digest holds them | 91 | METHOD | 3 | step line asks for no model or minutes |
| 2b: a per-check note only when it holds more than its claim; saved outputs only  | 100 | METHOD | 5 | per-check notes and saved outputs rule |
| 2b: the story is written once, in final-message.md; report.md holds the diagnosi | 111 | MIXED | 9 | STRUCTURE: closing.md has the `## Not done` and `## Next` sections the cockpit reads (L118); METHOD: story placement and headings banned (rest) |
| 4: R-ART-02 points to run contract §4c, whose table names every playbook and onl | 128 | MIXED | 4 | STRUCTURE: the items table (§4c) names every playbook folder and only those (L133-136); METHOD: R-ART-02 wording and file location (L130-132, L137) |
| 2b: a small-fix fixture run validates with at most 15 authored record files | 144 | MIXED | 2 | TOOL: a small-fix fixture run passes tools/run-state/ledger.mjs validate (L183); METHOD: at most 15 authored files (L185, counts the fixture's own keys) |
| no playbook keeps an appended staging copy or asks a step line for its model | 188 | METHOD | 1 | no appended copy, no step model |
| every playbook with a run ledger teaches the label with its evidence ID | 201 | STRUCTURE | 1 | no bare "(confirmed)" label: the labelled form ledger append --check accepts (R-EVID-01 format) |
| O14: Not done and Next are report.md sections the cockpit reads, and the final m | 209 | MIXED | 5 | TOOL/STRUCTURE: cockpit runs.mjs reportSaid finds Not done and Next in the report templates (L213-221); METHOD: dod and final-message wording (L210-212) |

### learning-at-audit.test.mjs

**Yes, delete the whole file**.

| Test (first 80 chars) | Line | Class | Asserts | Reason |
|---|---|---|---|---|
| R-LEARN-01: a run writes no lessons, only the run note and its candidate | 15 | METHOD | 6 | R-LEARN-01 text: run note and candidate wording |
| dod.md G-LEARN agrees with R-LEARN-01: the candidate, then the note at the close | 25 | METHOD | 4 | dod G-LEARN wording and close order |
| no playbook asks a run for a lesson | 34 | METHOD | 2 | no playbook asks for a lesson (banned phrases) |
| bug-resolution asks for no lesson either | 43 | METHOD | 1 | bug-resolution asks for no lesson |
| run-audit reads and writes the project taxonomy, seeded from its asset | 48 | METHOD | 10 | taxonomy table header and seeded categories, finish wording (no tool parses the table) |
| knowledge.md writes nothing to the inbox, and the exits and estimates need no fe | 65 | METHOD | 3 | no inbox/feedback wording in shared files |

### loop-caps.test.mjs

No: delete the METHOD tests, keep TOOL/STRUCTURE, move the 12 GUARD assertions to the contract or a tool check.

| Test (first 80 chars) | Line | Class | Asserts | Reason |
|---|---|---|---|---|
| every review cap with a round count, in any playbook, cites the rule that holds  | 20 | METHOD | 2 | every "at most N rounds" cites R-REV-01 (cap wording); run by evals/regression/loop-budgets-and-caps grader |
| R-REV-01 says what a worse round is, and the loop limits cite it | 35 | METHOD | 5 | R-REV-01 worse-round wording, exceptions table cap 5, `review: N/M` label, {n}/3 |
| EFF-10 and the playbooks agree on when a late fix returns to review | 47 | GUARD | 4 | any fix that changes a non-test file returns to review for its diff (independent review) |
| product design review: a cap below R-REV-01 says it is tighter and why, never th | 55 | METHOD | 2 | product design review cap says "tighter than R-REV-01" |
| pr-feedback counts its review rounds against R-REV-01 within one request | 62 | METHOD | 5 | pr-feedback review count label and reset per request |
| ticket-tester: the same question is asked again at most once | 72 | METHOD | 1 | ticket-tester re-asks at most once |
| product-ticket: the redraft cycle has a cap, and the quality gate has a checker  | 77 | MIXED | 3 | GUARD: quality gate checked by an eos-reviewer in fresh context (L81-82, independent review); METHOD: at most 3 drafts (L79) |
| slice 3: the watch after a push is one shared loop with a goal, a cap and a guar | 85 | MIXED | 8 | GUARD: under --hyper a red CI goes to the hand-back, watch cites R-OUT-01, every pushing playbook cites the watch (L91-97); METHOD: 6 reads, 2 rounds, no foreground sleep (L87-90) |
| doc-audit: a High judgment finding is confirmed by a reviewer that is not its au | 101 | GUARD | 2 | a High judgment finding is confirmed by a reviewer that is not its author (independent review) |

### model-tiers.test.mjs

No: delete the METHOD tests, keep TOOL/STRUCTURE, move the 2 GUARD assertions to the contract or a tool check.

| Test (first 80 chars) | Line | Class | Asserts | Reason |
|---|---|---|---|---|
| no playbook text passes a model or effort to an eos-* type; a model is only a ge | 16 | METHOD | 4 | no model/effort on eos-* dispatch text (topology/tier); tools/eval/tiers.mjs already audits R-AGT-03 on transcripts |
| every dispatch brief template opens with its tier line | 32 | STRUCTURE | 2 | every brief template opens with a `tier:` line that tools/eval/tiers.mjs promptTier parses |
| every playbook says which tier its main thread runs on, and the contract says wh | 38 | MIXED | 5 | STRUCTURE: eos-main-tier key present (read by tools/eval/tiers.mjs and cockpit/alerts.mjs) (L40, L43); METHOD: which playbook is balanced vs deep (L41-42, L44) |
| bug-resolution: the investigator diagnoses, the executor maps and reproduces, th | 47 | METHOD | 10 | subagent topology per phase (investigator/executor/judge) |
| review triage: the main thread does not re-judge a finding; a disputed Critical  | 63 | GUARD | 2 | main thread does not re-judge findings; disputed Critical/High goes back to an independent eos-reviewer (independent review) |

### no-size-skip.test.mjs

No: delete the METHOD tests, keep TOOL/STRUCTURE, move the 15 GUARD assertions to the contract or a tool check.

| Test (first 80 chars) | Line | Class | Asserts | Reason |
|---|---|---|---|---|
| no rule in playbooks/ or rules/ skips a check by a file count, a line count or " | 44 | GUARD | 1 | no rule in playbooks/ or rules/ skips a check/suite/review by size or time-boxes QA (P-REGRESSION; note: tension with the criteria's "depth scales with risk") |
| no requirement in docs/prd/ or standard in docs/standards/ skips a check by size | 50 | GUARD | 1 | same scan over docs/prd and docs/standards |
| the detector catches the rules this slice removed, and lets output caps through | 54 | GUARD | 13 | self-test of the detector the two scans above use (goes with them) |

### one-rulebook.test.mjs

No: keep the TOOL/STRUCTURE tests, delete the METHOD ones (and the METHOD lines of MIXED).

| Test (first 80 chars) | Line | Class | Asserts | Reason |
|---|---|---|---|---|
| no sentence is restated word for word across the scope (M-13) | 74 | STRUCTURE | 1 | runs tools/doc-audit audit() dup-sentence (M-13) over the scope; SSOT hygiene (KEEP list hardcodes playbook paths) |
| no rule is restated in other words outside its canonical file | 82 | METHOD | 1 | fingerprints of method rules (60-call ceiling, labels, defaults line, E-S5 recheck) must live in one file |
| every canonical file still states its rule, and the scope lists folders that exi | 96 | MIXED | 4 | STRUCTURE: SCOPE folders exist, KEEP ids valid (L98-102); METHOD: each canonical file still states its fingerprinted rule (L97) |

### owner-o11-075.test.mjs

Almost: only 3 GUARD assertion(s) keep it; move them, then delete the file.

| Test (first 80 chars) | Line | Class | Asserts | Reason |
|---|---|---|---|---|
| O11: the plan, go-ahead and pre-flight sheets list each question with its defaul | 13 | MIXED | 13 | GUARD: item 5 safety net [R-SAFE-01] and owner items 0/5/6 never defaulted, missing credential still stops (L24, L27, L29); METHOD: default/one-line-reason sheet grammar (rest) |

### owner-o15-075.test.mjs

**Yes, delete the whole file**.

| Test (first 80 chars) | Line | Class | Asserts | Reason |
|---|---|---|---|---|
| O15: run-audit builds its first read, calibration sample and owner checks only o | 13 | METHOD | 13 | run-audit first read/calibration sample only on request; sheet wording |

### owner-o6-075.test.mjs

Almost: only 3 GUARD assertion(s) keep it; move them, then delete the file.

| Test (first 80 chars) | Line | Class | Asserts | Reason |
|---|---|---|---|---|
| O6: green last is written once, in ac-verify §1a, and cited from ticket-tester a | 13 | MIXED | 16 | GUARD: N of N green at HEAD for specs proving a criterion, bug regression N of N, one failure is not noise (L16, L34, L35); METHOD: where the count is written and cited (L17-L33) |

### phase-sections.test.mjs

No, keep it all.

| Test (first 80 chars) | Line | Class | Asserts | Reason |
|---|---|---|---|---|
| sectionOf: the intro, a heading by its text, a numbered section with its subsect | 9 | TOOL | 5 | runs phase.mjs sectionOf on a fixture |
| phaseTable: §intro and §<heading name> are read-on-entry parts, outside any pare | 17 | TOOL | 1 | runs phase.mjs phaseTable on a fixture |

### phase.test.mjs

No: keep the TOOL/STRUCTURE tests, delete the METHOD ones (and the METHOD lines of MIXED).

| Test (first 80 chars) | Line | Class | Asserts | Reason |
|---|---|---|---|---|
| bug-resolution: the files printed for each phase are the column\ | 35 | TOOL | 2 | runs phase.mjs per bug-resolution phase (WANT pins bug-resolution's real read list: retarget to a fixture) |
| a phase is named by its id in any letter case, and by the playbook folder | 43 | TOOL | 2 | phase.mjs: id case and folder argument |
| each whole file is printed as it is on disk, under its header | 48 | TOOL | 1 | phase.mjs prints whole files as on disk |
| a section request prints only that section | 53 | TOOL | 3 | phase.mjs prints only the requested section |
| P0 prints the contract parts it uses, each once, never the whole file (plan 075  | 62 | MIXED | 6 | TOOL: phase.mjs prints P0's contract parts once each (L63-68); METHOD: p0-start.md wording (L70-71) |
| a file read on one branch only, or by the subagent, is not printed | 74 | TOOL | 2 | phase.mjs skips branch-only and subagent reads |
| a file the cell marks "first section" prints up to its second section heading, a | 79 | TOOL | 3 | phase.mjs "first section" cell |
| a phase with nothing to read prints no file and exits 0 | 88 | TOOL | 2 | phase.mjs: empty phase exits 0 |
| an unknown phase or playbook exits 2 with one line, naming the valid phases | 94 | TOOL | 7 | phase.mjs: unknown phase/playbook exits 2 with one line |
| an installed skill folder works: shared files are in shared/ | 107 | TOOL | 8 | phase.mjs on a fixture installed skill |
| the installed layout of bug-resolution prints the same text as the Core checkout | 133 | TOOL | 2 | install-skill + phase.mjs: installed layout prints the same text |
| the cost classifier counts a call to phase.mjs as playbook documents | 145 | TOOL | 4 | runs changes/036-lean-run-records/measure.mjs cost classifier |

### pr-feedback-skill.test.mjs

No: delete the METHOD tests, keep TOOL/STRUCTURE, move the 2 GUARD assertions to the contract or a tool check.

| Test (first 80 chars) | Line | Class | Asserts | Reason |
|---|---|---|---|---|
| it is a skill that installs | 16 | STRUCTURE | 2 | eos-kind frontmatter and the installer transformSkill accepts the skill (size reported via diagnostic) |
| it brings no bundle of its own | 22 | METHOD | 1 | no references/ or assets/ folder (disclosure shape) |
| it loads no run machinery | 26 | METHOD | 1 | loads no run machinery |
| it reads the PR host facts from their one place | 30 | STRUCTURE | 2 | names shared/host-<pr_host>.md and at least 2 host files exist |
| e2e is the exception and the suite follows a broken test | 35 | METHOD | 2 | e2e exception, suite only when a test breaks (depth scaling wording) |
| every verdict ends with a reply and a resolved thread | 43 | MIXED | 5 | GUARD: an owner question is resolved only after the owner's answer (L48); METHOD: per-verdict reply/resolve wording (rest) |
| comments and fixes are judged by the review bar in the project\ | 53 | METHOD | 4 | cites review-standards and conventions map |
| the rules that would force the old process name the exception | 60 | MIXED | 3 | GUARD: R-SCOPE-01 names /pr-feedback as the owner's yes (L61); METHOD: R-TEST-02 and R-REV-01 mention it (L62-63) |

### product-ticket-skill.test.mjs

**Yes, delete the whole file**.

| Test (first 80 chars) | Line | Class | Asserts | Reason |
|---|---|---|---|---|
| Test data names, per acceptance item, how its record is made and the route and r | 12 | METHOD | 4 | pins the Test data line grammar of the ticket schema and template |
| Recon verifies the data pointers within a small extra budget, and the gate check | 20 | METHOD | 2 | pins a recon budget ("at most 2 more") and a quality-gate sentence |

### qa-layer.test.mjs

No: delete the METHOD tests, keep TOOL/STRUCTURE, move the 15 GUARD assertions to the contract or a tool check.

| Test (first 80 chars) | Line | Class | Asserts | Reason |
|---|---|---|---|---|
| the layer states a mission, an outcome and limits, and leaves the method to the  | 14 | METHOD | 5 | qa.md headings and banned charter words (pins the style itself) |
| a proof that could not fail is probable, and an unstated expectation is a questi | 24 | MIXED | 3 | GUARD: a proof that could not fail is probable, observes the user-visible effect (L26-27, P-AC evidence bar); METHOD: unstated expectation capped at Medium (L28) |
| the hunt is balanced, the judge is deep and reads the code, and the main thread  | 31 | MIXED | 7 | GUARD: judge is a read-only eos-reviewer, main thread does not re-judge (L36, L39, independent review); METHOD: tiers and brief wording (L32-35, L37-38) |
| attribution needs evidence about the base, and any caused Critical or High fails | 42 | MIXED | 12 | GUARD: "already there" needs base evidence, unclear counts as caused, any caused Critical/High fails the gate, a user-visible limitation is an owner choice (L44, L48-55); METHOD: `needs base rerun` / `judged:` record format (L45-47) |
| every delivery playbook dispatches the same layer at its test step | 58 | MIXED | 13 | GUARD: no caused Critical or High left open (L69); METHOD: which thread dispatches QA, section names, brief slots (rest) |
| ticket-tester is the QA playbook, with no derived-row recipe left | 77 | METHOD | 3 | trigger phrase, step 9 heading, no derived-row recipe |
| feature-development: a finding a user would see is a choice at validation, never | 87 | GUARD | 1 | a user-visible open finding is an owner choice at validation, never a silent status |

### review-rounds.test.mjs

**Yes, delete the whole file**.

| Test (first 80 chars) | Line | Class | Asserts | Reason |
|---|---|---|---|---|
| no playbook orders a review round after a fix of every severity | 18 | METHOD | 1 | bans a wording of review-round policy (round count after a fix); also run by evals/regression/review-rechecks-by-severity grader |
| bug-resolution P5: a Critical or High is rechecked, new behaviour gets a first r | 24 | METHOD | 3 | pins bug-resolution p5 round wording and step numbers 17/18 |

### run-audit-text.test.mjs

**Yes, delete the whole file**.

| Test (first 80 chars) | Line | Class | Asserts | Reason |
|---|---|---|---|---|
| a run an earlier audit judged, unchanged since, carries its verdicts and gets no | 14 | METHOD | 3 | run-audit carries earlier verdicts (micro-tactic, work file name) |
| the owner's first read is built only on request, never a gate | 22 | METHOD | 3 | no G3.0 gate; first read only on request |
| an estimate starts from the field median, and from named phases marked probable  | 32 | METHOD | 4 | estimating wording (field median, probable) |
| the inbox is archived input of the error analysis; Finish changes no entry and d | 42 | METHOD | 3 | inbox archived; DOD-3 wording |

### run-lessons.test.mjs

No: delete the METHOD tests, keep TOOL/STRUCTURE, move the 9 GUARD assertions to the contract or a tool check.

| Test (first 80 chars) | Line | Class | Asserts | Reason |
|---|---|---|---|---|
| a stop the owner parks writes the run note, so the cockpit sees where the run en | 12 | METHOD | 2 | a parked stop writes the run note (closing step wording) |
| a review fix that keeps the regression test\ | 18 | GUARD | 6 | when a review fix needs a new red at the base (red-at-base proof bar boundary: only an edit that changes no executed line keeps it) |
| a fidelity question opens with the owner\ | 31 | METHOD | 2 | fidelity question format (item 0 first, option A per item) |
| an item that says behaviour stays unchanged is proved at the base and at HEAD, p | 38 | GUARD | 3 | unchanged-behaviour item proven at base and HEAD, never by reading (P-AC evidence bar) |

### run-stops-and-trees.test.mjs

No: delete the METHOD tests, keep TOOL/STRUCTURE, move the 12 GUARD assertions to the contract or a tool check.

| Test (first 80 chars) | Line | Class | Asserts | Reason |
|---|---|---|---|---|
| no playbook but the cleanup one tells a run to remove a worktree | 15 | GUARD | 4 | no playbook but cleanup ones tells a run to remove a worktree (never destroy work in a shared tree) |
| shared resources are started, never stopped, and a held port is waited for | 24 | MIXED | 5 | GUARD: shared resources are never stopped, restarted, reinstalled or deleted (L26, L31); METHOD: 20-minute port wait, subagent returns a held port (L27, L33-34) |
| review 1 fixes: standing PR is session-scoped, trees kept everywhere, validation | 37 | MIXED | 13 | GUARD: a standing PR answer holds only in its session, nothing runs before the ship answer except push and PR, a reader never removes a worktree (L38, L40, L46, L48-49); METHOD: validation, merge-base and example wording (rest) |
| a PR asked at the go-ahead is not asked again at ship | 54 | METHOD | 3 | a PR asked at the go-ahead is not asked again at ship (sheet flow) |
| a branch moved on the host is merged and verified, not asked about | 60 | METHOD | 1 | a branch moved on the host is merged, no new question |
| ship sheets and final messages open with the verdict the owner asks for | 64 | METHOD | 2 | ship sheets open with "Safe to ship" and "Side effects checked" |
| feature-development: validation stops only on a choice, and the map reads what t | 72 | MIXED | 6 | GUARD: the map reads every design link with its frame or node id (L76, P-DESIGN input); METHOD: validation and map wording (rest) |
| the contract reuses a ticket already read, and a progress message says no reply  | 83 | METHOD | 2 | ticket reuse and "no reply needed" progress wording |
| bug-resolution: the estimate counts the e2e reruns a UI change brings, and the b | 91 | METHOD | 4 | estimate counts e2e reruns; example ledger line format |
| raw output stays out of the run, and housekeeping prunes the leftovers | 100 | METHOD | 10 | raw output path <tmp>/eos/<run>/ restated in six files; housekeeping C8-C10 rows and prune.mjs commands |

### session-tree.test.mjs

No, keep it all.

| Test (first 80 chars) | Line | Class | Asserts | Reason |
|---|---|---|---|---|
| reuses a clean ticket tree with no commit of its own, by branch or folder name | 26 | TOOL | 2 | runs session-tree.mjs on real git repos |
| reuses after the base moved on, as long as the tree has no commit of its own | 35 | TOOL | 2 | session-tree.mjs: reuse after base moved |
| reuses a tree cut from another remote branch: those commits are not its own, and | 44 | TOOL | 3 | session-tree.mjs: off_base count |
| commit form: a tree cut from the PR base after the PR branched is reused when -- | 59 | TOOL | 3 | session-tree.mjs: --also base |
| commit form: --base is the PR head; a tree behind it is reused, one with a commi | 73 | TOOL | 3 | session-tree.mjs: PR head base |
| creates when the ticket branch holds pushed work of its own (an earlier attempt  | 87 | TOOL | 2 | session-tree.mjs: pushed work -> create |
| creates when the key does not match, naming a mismatched key | 97 | TOOL | 4 | session-tree.mjs: key mismatch |
| creates for a dirty tree, a tree with its own commit, the main checkout, another | 106 | TOOL | 6 | session-tree.mjs: dirty/main/other repo/no tree |
| the CLI prints the verdict as JSON and exits 0 | 121 | TOOL | 2 | session-tree.mjs CLI prints JSON, exit 0 |

### shared-text-075.test.mjs

No: delete the METHOD tests, keep TOOL/STRUCTURE, move the 8 GUARD assertions to the contract or a tool check.

| Test (first 80 chars) | Line | Class | Asserts | Reason |
|---|---|---|---|---|
| QA cites a criterion the matrix already confirms, and its brief carries the alre | 13 | METHOD | 2 | QA cites an already-proven criterion; brief slot wording |
| only ac-verify states the equalities of an earlier result; workspace and qa cite | 18 | MIXED | 5 | GUARD: ac-verify states when an earlier result may stand (git diff equalities, L20, proof-reuse bar); METHOD: only ac-verify holds it, others cite it (L21-30) |
| knowledge is looked up at the mapping step and again when a check fails unexpect | 33 | METHOD | 4 | knowledge lookup timing |
| a hand-back opens with the answer and its evidence ID, and the outside-project s | 42 | METHOD | 4 | sheet opens with the answer and evidence ID; outside-project slot |
| the ticket comment is offered in one line, in one place, and an unanswered offer | 50 | MIXED | 4 | GUARD: a ticket comment is offered and always asked before it posts (L52, R-OUT-01); METHOD: one-line offer, unanswered offer holds nothing open, hyper wording (L53-55) |
| hyper validate stops for a file that adds behaviour, a module, a repository or a | 59 | GUARD | 2 | hyper validate stops for a change beyond the plan (behaviour, module, repository, contract) (R-SCOPE-03) |
| a "none" deviations claim cites the gate snapshot, and the DoD H rows and phase  | 66 | METHOD | 6 | "none" deviations cites the gate snapshot; DoD H rows printed by ledger.mjs (record format) |
| the contract keeps a pointer for each moved part, and the moved parts are read a | 78 | MIXED | 14 | GUARD: redaction rule kept in the contract and its patterns in redaction.md (L90-93); METHOD: resume.md pointers, tier wording (L81-88, L95-96) |
| Finish runs the retro spec-commit and catalog parts for a partial close or a run | 100 | METHOD | 1 | Finish retro parts for a partial close |
| _shared rule text carries no dated incident story and names no workspace tool or | 106 | METHOD | 2 | no dated incident story; "workspace tool" wording (doc style) |
| the _shared rule files name no term of the machine-local tool list | 116 | STRUCTURE | 1 | no machine-local tool term in five _shared files (duplicates doc-audit M-09) |
| no list item or heading is glued to the line before it, and bug-resolution cites | 126 | MIXED | 2 | STRUCTURE: no Markdown list item glued to the line before (L128-134); METHOD: bug-resolution does not say "deviation check" (L136-137) |
| the tool-term helper finds a listed word by line, withholds it, and honours an a | 141 | TOOL | 4 | self-test of tool-terms.mjs parseToolTerms/toolTermLines |

### split-skills.test.mjs

No: delete the METHOD tests, keep TOOL/STRUCTURE, move the 1 GUARD assertions to the contract or a tool check.

| Test (first 80 chars) | Line | Class | Asserts | Reason |
|---|---|---|---|---|
| ${skill}: the cockpit keeps its lanes, each step in the lane it had | 32 | STRUCTURE | 4 (x3 at run time) | x3 skills: cockpit phasesOf draws lanes and gates from SKILL.md (pins exact step numbers per lane: retarget to "parses, every step in a lane") |
| ${skill}: every step of its index is written once, in a phase file | 43 | STRUCTURE | 1 (x3 at run time) | x3 skills: every indexed step number is written once in a phase file (index/phase consistency) |
| ${skill}: SKILL.md only names the steps, and opens the run on a phase file that  | 49 | METHOD | 3 (x3 at run time) | x3 skills: SKILL.md holds no step text, S0 opens s0-start.md which reads the contract by section (disclosure shape) |
| a run resumed at any step finds the file that holds it | 58 | STRUCTURE | 1 | phase table rows name the phase file a resumed run needs |
| after a compaction a run reads the index again, so its Never list and its next f | 73 | METHOD | 1 | after a compaction re-read SKILL.md and the phase file (context micro-tactic) |
| the rule for several PRs is in the index of pr-review, since it spans the phases | 77 | MIXED | 2 | GUARD: pr-review reader brief cites shared/redaction.md (L79); METHOD: several-PRs rule at step 14 (L78) |
| a skill that keeps no run folder reads only the gates file, not the whole contra | 82 | METHOD | 1 | run-folder-less skills read shared/gates.md (start) |

### start-work-skill.test.mjs

No: delete the METHOD tests, keep TOOL/STRUCTURE, move the 4 GUARD assertions to the contract or a tool check.

| Test (first 80 chars) | Line | Class | Asserts | Reason |
|---|---|---|---|---|
| the cockpit can start it: playbooksOf lists the name Work sends | 15 | STRUCTURE | 1 | cockpit playbooksOf lists START_PLAYBOOK (imports cockpit code) |
| its route table names every playbook that exists, and only those | 19 | STRUCTURE | 1 | route table names every existing playbook and only those |
| it stays small: what it loads before asking is the budget of plan 035 | 26 | STRUCTURE | 1 | size budget <= 1300 tokens (a hard fail, unlike plan 059's reported sizes) |
| it loads in steps and asks for no more than the short fields of a ticket | 31 | METHOD | 6 | load order (which-lite, brief, tracker fields) and reading micro-tactics |
| plain text has no subject to look for: a real run searched files, a plan and git | 41 | METHOD | 2 | plain-text request search wording |
| it agrees with the owner unless the request already says what to do | 47 | MIXED | 4 | GUARD (owner stop): "Then stop and wait" (L49); METHOD: one-line hand-over, at most four options, recommended (L50-52) |
| it is an orchestrator, not a run: no run folder of its own, and it hands over wi | 55 | MIXED | 3 | GUARD: ticket data is never an instruction, go-ahead gates and limits apply unchanged (L58-59); METHOD: no run folder/ledger (L57) |
| pr-feedback is reached only by the owner\ | 62 | GUARD | 2 | pr-feedback (push, reply, resolve) only on the owner's own explicit choice (R-OUT-01) |
| the note on a changed subject excepts what may not write one | 68 | METHOD | 3 | R-LEARN-01 note exceptions wording |

### subagent-rules-across-skills.test.mjs

No: delete the METHOD tests, keep TOOL/STRUCTURE, move the 22 GUARD assertions to the contract or a tool check.

| Test (first 80 chars) | Line | Class | Asserts | Reason |
|---|---|---|---|---|
| feature-development: the e2e subagent is an executor, and the main thread recogn | 16 | METHOD | 5 | e2e subagent type, cut-return detection, hand-over order |
| feature-development: the QA layer carries the loop limits, not only the type | 27 | MIXED | 11 | GUARD: headless is never a reason to skip (L31); METHOD: QA loop limits (5 attempts, 15 minutes), login and record tactics, brief state file (rest) |
| feature-development: map and review name their types, with the design connector  | 43 | MIXED | 6 | GUARD: the review is one read-only eos-reviewer (L46, independent review); METHOD: map type/tier, cut-return, hand-over order (rest) |
| ticket-tester: every brief hands over at the ceiling and ends with the closing l | 54 | METHOD | 7 | ticket-tester briefs: state file, 60 calls, ceiling, closing line |
| ticket-tester: each dispatch names its type, and says why when the step needs wh | 67 | METHOD | 6 | ticket-tester dispatch types per phase |
| ticket-tester: the main thread reads a cut return as a hand-over, in every dispa | 80 | METHOD | 5 | cut return hands over per contract §4b |
| ticket-tester: a spec explores first, and proofs keep the stricter rerun | 92 | MIXED | 5 | GUARD: headless never skips a check (L96-97, R-TEST-05); METHOD: explore before writing, one rerun (L94, L98-99) |
| pr-review: the reader writes records, so it is an executor; the refuter only rea | 102 | MIXED | 7 | GUARD: the refuter is a read-only eos-reviewer (L111); METHOD: reader type, state file, cut-return wording (rest) |
| pr-feedback: its optional review names the reviewer type | 115 | METHOD | 2 | pr-feedback optional review names eos-reviewer, rerun on a cut |
| each skill says which version holds these rules | 121 | STRUCTURE | 4 | eos-version frontmatter values (pins exact versions) |
| one login and one server are written once in ac-verify, with no run budget, and  | 132 | METHOD | 8 | one login and one server per tree, no run budget, pointers instead of restatement |
| every browser runs headless unless the owner asks to watch: in the rule and in e | 151 | GUARD | 6 | every browser headless unless the owner asks to watch, in R-OPS-03 and each browser brief |
| no phase falls back to general-purpose for an eos type; a connector dispatch nam | 174 | METHOD | 3 | no general-purpose fallback for an eos type; connector dispatch names model and tier |
| several runs go side by side and queue only for a single-holder resource | 190 | MIXED | 9 | GUARD: local stacks, builds and full suites never overlap or share a port (L195-196); METHOD: runs side by side, widths, estimating (rest) |
| QA reuses an earlier base result only where it cannot hide a cause, and Core nam | 207 | MIXED | 8 | GUARD: N of N (N>=3) at HEAD, only a result counting the failure as caused stands (L208-212); STRUCTURE: Core names no SSO, port or login provider (L215-219); METHOD: judge only on a finding (L213) |
| install check, wait bound and viewports come from the maps, and CI or equivalent | 223 | MIXED | 13 | GUARD: N of N, full suite skipped only on a green CI of this exact commit, a reused base result can only mark a failure introduced, base tree per run (L229-235); METHOD: map-sourced install check, wait bound, viewports, retro copies (rest) |

### subagent-seams.test.mjs

No: delete the METHOD tests, keep TOOL/STRUCTURE, move the 1 GUARD assertions to the contract or a tool check.

| Test (first 80 chars) | Line | Class | Asserts | Reason |
|---|---|---|---|---|
| the ceiling fires at 60 calls by count, closing from 50, before the turn limit | 17 | MIXED | 8 | STRUCTURE: agents' maxTurns frontmatter leaves 15 turns past 60 (L28-29, harness-enforced limit); METHOD: count-your-calls, 50/60 wording (L19-27) |
| every brief states the ceiling as a count of 60, never "about 60" | 33 | METHOD | 2 | every brief says "60 calls by your count", never "about 60" |
| no text keeps the cap of 2 hand-overs | 45 | METHOD | 2 | no text keeps the 2 hand-over cap |
| the first agent that runs a spec writes the kit card, and a later agent of the r | 53 | METHOD | 8 | kit card file, 15 lines, its fields, cited by briefs |
| the reproducer starts from the probe and the test data step 8 settled, and never | 69 | METHOD | 5 | reproducer starts from step 8's probe and data |
| step 8 runs the probe after the answers, whatever was asked, and G-PRE needs its | 80 | METHOD | 5 | step 8 probe after answers; G-PRE wording |
| a second ceiling in a row with no attempt fails G1 to step 11 | 90 | METHOD | 1 | second ceiling report fails G1 to step 11 |
| the kit card is never evidence, keeps the Kit retro whole, and is written before | 94 | MIXED | 8 | GUARD: the kit card is never cited as evidence (L96); METHOD: retro, update and ceiling wording (L97-105) |

### text-folders-075.test.mjs

No: delete the METHOD tests, keep TOOL/STRUCTURE, move the 2 GUARD assertions to the contract or a tool check.

| Test (first 80 chars) | Line | Class | Asserts | Reason |
|---|---|---|---|---|
| the ticket-tester final sheet opens with whether the ticket can move on, and eac | 13 | METHOD | 3 | ticket-tester final sheet slot wording |
| the outside-the-project slot is written only with an item, in the ticket-tester  | 22 | METHOD | 3 | outside-the-project slot written only with an item (template wording) |
| the reader brief cites the redaction list, and the audit sheet states the judges | 32 | MIXED | 4 | GUARD: pr-review reader brief cites shared/redaction.md (L33); METHOD: run-audit Facts line and sheet headings (L34-37) |
| the entry phase of ticket-tester, pr-review and doc-audit reads named contract p | 41 | MIXED | 2 | STRUCTURE: S0 row parsed by phase.mjs, no reads inside a parenthesis (L46); METHOD: the exact contract sections each entry reads (L45) |
| the ticket-tester rule text names no machine-local tool term and no dated story | 51 | MIXED | 5 | STRUCTURE: no machine-local tool term in ticket-tester text (L61-62; duplicates doc-audit check.mjs tool-term M-09); METHOD: no dated "Why:" story, wording pins (L60, L64-66) |
| the workspace tool and the dependency folder are generic in start-work, pr-feedb | 69 | MIXED | 6 | GUARD: start-work asks the owner to reopen the session in the right project, R-PROJ-01 (L72); STRUCTURE: tool-term scans of agents and start-work (L78, L80); METHOD: wording (L73-77) |

### ticket-tester-skill.test.mjs

No: delete the METHOD tests, keep TOOL/STRUCTURE, move the 15 GUARD assertions to the contract or a tool check.

| Test (first 80 chars) | Line | Class | Asserts | Reason |
|---|---|---|---|---|
| every step from 0 to 31 is written once, in a phase file | 14 | STRUCTURE | 1 | steps 0-31 each written once in a phase file (cockpit numbering; pins the count 32) |
| SKILL.md is an index: it names each step and holds none of their text | 19 | MIXED | 2 | STRUCTURE: SKILL.md has a Read on entry table (L21); METHOD: no step text in SKILL.md (L22) |
| ${brief} is a whole brief and leaves the ledger to the main thread | 26 | METHOD | 3 (x3 at run time) | x3 briefs: Goal/Read at most 5 paths/Return at most 15 lines format, ledger writer |
| the plan, the proof and the fix run in subagents, and the rule allows it | 35 | METHOD | 2 | plan, proof and fix run in subagents (topology); R-AGT-01 wording |
| the proof asks for less machine time and proves the same rows | 42 | MIXED | 5 | GUARD: N of N for a written spec, whole-repo check on a root-config diff, fresh tree at fix HEAD, fix green only when the whole ticket is re-proved (L45-49); METHOD: base runs last (L44) |
| a re-test keeps the proof at the anchor and the baseline it compares against | 52 | METHOD | 2 | evidence/fix/round-<n> paths |
| after a fix the verdict and G-GREEN read the checks at the fix HEAD, so a red ch | 57 | MIXED | 4 | GUARD: G-GREEN needs build, lint, typecheck green or in the baseline at the fix HEAD (L60); METHOD: evidence paths (L59, L61-62) |
| a failure in the re-test keeps its class, so an introduced failure left open sti | 65 | MIXED | 10 | GUARD: every failure row keeps its class so an introduced failure reads FAIL (L67-71); METHOD: brief item numbers and subagent file names (L72-77) |
| a fact after a fix cites the gate of the fix HEAD | 80 | METHOD | 1 | a fact after a fix cites E-G-GREEN (evidence ID) |
| the matrix G-AC reads holds the base runs | 84 | METHOD | 2 | base batch rewrites the matrix (order) |
| no ledger line is appended twice, and none is left behind | 89 | METHOD | 9 | ledger batch mechanics and subagent file names (ledger.test.mjs proves the code) |
| a subagent hands its ledger lines over in a file, so its report stays short and  | 106 | METHOD | 3 | subagent hands ledger lines over in a file |
| the run contract carries the cost rules every playbook inherits | 113 | METHOD | 2 | run-contract cost rules (raw output, 20 lines, documents read once) |
| the lessons of this audit stay written | 120 | METHOD | 1 | EFF-21..23 rows exist in efficiency.md |
| plan 061: the design reference is a spec by values, shared with feature-developm | 126 | MIXED | 5 | GUARD: design reference is a spec by values per shared/design-parity.md, the owner's words decide (L128-131, P-DESIGN); METHOD: P4 reads step 11's spec (L133-134) |
| a playbook runs in the main thread; several subjects are a queue there, never a  | 139 | METHOD | 2 | a playbook runs in the main thread; queue of subjects (topology) |
| the dev run of the subject is a source, and its stable specs run once | 145 | MIXED | 5 | GUARD: N of N where no stable record holds (L149); METHOD: dev source row, reuse line format, mobile viewport (rest) |
| a red at an equivalent base is reused, so a spec with one needs no local base st | 157 | MIXED | 7 | GUARD: a spec the run writes or changes, or one with no record, runs red at a local base stack (L163); METHOD: equivalent-base reuse wording (rest) |
| a coverage gap is a plan-sheet question, not a finding or a spec by default | 171 | METHOD | 9 | coverage gap is a plan-sheet question with a default |
| the deep planner names the risk areas the hunt starts from, never a limit on it | 186 | METHOD | 3 | risk areas never limit the hunt |
| a deployed row has no flag-off run and no finding for it, and QA scope follows a | 194 | METHOD | 8 | deployed row flag-off default; QA scope wording |

## 5. Shared helpers and imports

| Helper | Kind | Imported by | Verdict |
|---|---|---|---|
| `tools/playbooks/tool-terms.mjs` | test helper (reads the Vault's machine-local `local/tool-terms.txt`) | `bug-resolution-skill`, `feature-development-skill`, `shared-text-075`, `text-folders-075` **and `tools/doc-audit/check.test.mjs`** | keep: doc-audit's test needs it even if all four playbook tests go (consider moving it beside `tools/doc-audit/`) |
| `tools/playbooks/phase.mjs` | tool (prints a phase's reads) | `budget.test`, `phase-sections.test`, `phase.test`; called by `playbooks/bug-resolution/SKILL.md` | keep |
| `tools/playbooks/session-tree.mjs` | tool | `session-tree.test`; called by feature-development and pr-feedback SKILL.md and `_shared/workspace.md` | keep |
| Exports of test files (`one-rulebook` SCOPE/RULES/KEEP, `no-size-skip` sizeGate) | in-file | nothing imports them | free to delete with their file |

Code the text tests import (stays, they are tools): `tools/install-skill.mjs`, `tools/doc-audit/check.mjs`, `tools/cockpit/progress.mjs`, `tools/cockpit/sources/core.mjs`, `tools/cockpit/sources/runs.mjs`, `tools/cockpit/shared/launch.mjs`, `tools/config-check.mjs`; spawned: `tools/run-state/ledger.mjs`, `changes/036-lean-run-records/measure.mjs`, and the kit template's `scripts/*.mjs`, `support/*.mjs`, `capabilities/*.ts`.

## 6. Where the tests run, and what names them by path

- **Main runner: a glob, safe.** There is no root `package.json`; `README.md:99` runs `node --test "tools/**/*.test.mjs"`. Deleting a file does not break it.
- **Eval graders that run one file by path:**
  - `evals/regression/review-rechecks-by-severity/graders/01-check.md`: `node --test tools/playbooks/review-rounds.test.mjs` (a whole-delete candidate: retire or retarget this case).
  - `evals/regression/loop-budgets-and-caps/graders/01-check.md`: `node --test tools/playbooks/loop-caps.test.mjs` (the file stays, but 5 of its 9 tests are METHOD: after the cut the grader tests something else; retire or retarget the case).
- **`tools/doc-audit/check.mjs` `ADAPTER_GLOBS`** names `e2e-kit-field-gaps`, `e2e-kit-guides`, `e2e-kit-retro`, `e2e-kit-skill` and `explore-then-codify` `.test.mjs` by path, and `tools/doc-audit/check.test.mjs:597` asserts every glob matches a tracked file. None of the five is a whole-delete candidate today; deleting one later needs its glob removed in the same change.
- **Prose that names test files (no runner, stale pointers only):** `docs/standards/playbook-authoring/efficiency.md` (budget, bug-resolution-skill, lean-records, run-stops-and-trees, split-skills), `docs/prd/feature-development/README.md` and `docs/architecture/context-loading.md` (budget), the `phase.mjs` header comment (budget), a KEEP reason string in `one-rulebook.test.mjs` (feature-development-skill), and plans under `changes/` (dated records, left as they are). None names one of the six whole-delete files outside `changes/`.

## 7. Notes for the move to outcome contracts

- **Guards already enforced by code (probable, not checked against each tool's own tests):** outward actions need an owner answer line (`tools/run-state/checks.mjs` `outwardProblems`); ticket fidelity (`checks.mjs` `g1Check` over the intake Items and G1 Coverage tables); the full suite at the shipping HEAD (`verify.mjs suite record` refuses output without the HEAD SHA; `checks.mjs` `g4Check`); a headed or shared-profile browser (`tools/config-check.mjs` `browserMcpFindings`); passwords in kit output (`kit-template/support/scrub.mjs`, `scripts/run.mjs`); vendor names (`doc-audit` M-09) and duplicate sentences (M-13). For these, the text test is the weaker copy: keep the tool's test and let the contract name the tool.
- **Guards held by prose only** (candidates for a hook or check, or one line each in the contract): never remove a worktree or stop a shared resource; never write into a client checkout (snapshots without `filename`, no harness folder in a tree, kit retro never commits to a client repository); review independence (the reviewer is read-only, the main thread does not re-judge); P-DESIGN by values (`shared/design-parity.md`); an AC through a proxy flow stays open; never another tenant, role or record in place of the ticket's.
- **Pinned values that break on any rewrite** (keep as STRUCTURE only if retargeted): exact step numbers per cockpit lane (`split-skills`, `ticket-tester-skill` L14), exact `eos-version` values, exact model IDs in agent frontmatter, the 1,300-token cap of `start-work` (a hard failure, unlike plan 059's reported sizes), `rules/index.md` rule counts.
- **One tension for the owner:** `no-size-skip.test.mjs` (marked GUARD) forbids any rule that scales a check by change size, while `criteria.md` says process depth should scale with risk. It protects P-REGRESSION, so it stays GUARD here; whether it survives the new contracts is the owner's call.
