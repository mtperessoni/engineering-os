# Filler audit: the six most-read skill references

Read-only audit of engineering-os at a0b3c7a (working tree). Standard: outcome-contract §1, §3 and §7; efficiency EFF-01, EFF-18, EFF-29 and EFF-38. Classes: F1 restates another file, F2 model knowledge, F3 method outside the narrow bridge, F4 rare-condition detail read on every load, F5 history beyond an origin tag. I left out hard limits, proof bars, gotchas that carry an origin and a concrete trap, and formats a tool parses. Word counts come from `wc -w` on the cited lines; where only part of a line is affected, the count is an estimate.

## 1. playbooks/_shared/ac-verify.md (4,271 words, 81 transcripts)

| # | Lines | Class | Quote | Words | Proposed change | Label |
|---|---|---|---|---|---|---|
| A1 | 31-34 | F1 | "First batch ... Fix cycles ... Final batch ... the full suite, once" | ~150 of 289 | The same three batches are written again as qa.md B1-B3 (qa.md:19-21), and each file cites the other. Keep the flags and the kit-command gotcha here. In qa.md, keep only the "Why" lines and cite ac-verify §1a. | confirmed |
| A2 | 35 and 61 | F1 (also inside this file) | "a spec that fails and then passes with no change is recorded as flaky" | ~60 | The flaky rule is stated in §1a (L35) and again in §3 (L61). qa.md B2/B4 (L20, L22) repeat it a third time. Keep L35, and reduce L61 to "Flaky: §1a" plus the reproduction-runs exception. | confirmed |
| A3 | 43, 49 | F1 | "The stack serves HEAD ... record the SHA it serves" / "One server per tree and target" | ~90 | workspace.md §3 item 7 (L45) holds "One stack per commit" and "Prove the served tree" with more detail. Keep one of them; cite workspace §3.7 from here, or the other way round. | confirmed |
| A4 | 48 | F1 | "write each spec in the kit's `specs/tickets/<KEY>/` ... `npm run learn` in the run's kit worktree" | ~150 of 261 | The same facts appear in browser-testing.md §1 (L24-30) and §3 (L82), workspace.md §2b (L22), and qa.md B5/B6 (L23-24). Keep the limits (no harness made in a tree, no shared support changed, no self-registered identity). Cite browser-testing §1/§3 for where the kit's pieces are and qa.md B5 for learning. | confirmed |
| A5 | 52 | F1 | "looked up in the traps of its area, which `npm run brief -- <area>` prints" | ~40 | browser-testing.md §1 (L26) and §4 (L93) already cover the red-triage path. Cite browser-testing §4. | confirmed |
| A6 | 57 | F2 | "by default unit items first, then integration, then e2e ... because the cheap runs fail first" | ~35 | Running the cheap tests first is what a capable model does anyway. Delete it, keeping only "an existing test runs with `test_cmd` at HEAD". | probable |
| A7 | 82-95 | F4 | "The matrix below is the format it renders, and the shape a row by hand would take where the tool cannot run" | ~207 | `checks.mjs ac --write` renders this table, so a run needs it only when the tool cannot run. Move it to `shared/ac-matrix-by-hand.md`, read when `checks.mjs ac --write` cannot run. | confirmed (L80 says the tool renders it) |
| A8 | 38 | F4 | "Ticket-tester overrides this: its UI-observable rows are `not run: no UI runner`" | ~40 | This is a ticket-tester override inside a shared file that bug-resolution also reads. Cite it from ticket-tester `references/checks-and-proofs.md` §2 only. | probable |

## 2. playbooks/_shared/workspace.md (3,495 words, 55 transcripts)

| # | Lines | Class | Quote | Words | Proposed change | Label |
|---|---|---|---|---|---|---|
| W1 | 11-12 | F4 | "A commit under test (ticket-tester ..., pr-review ...)" / "An existing PR branch (pr-feedback, ticket-tester's fix)" | ~195 | Each form is used by one playbook, but every reader loads all of them. Move them to `shared/workspace-forms.md`, read when the subject is a commit under test or an existing PR branch. The git commands stay exact (narrow bridge) but load only for that case. | probable |
| W2 | 22 | F1 | "With a Vault kit, a browser spec ... is written in the kit's `specs/tickets/<KEY>/`" | ~120 of 277 | Same fact as ac-verify.md:48 and browser-testing.md:82 (see A4). Keep the binding definitions and the CI-never-runs-it sheet item; cite ac-verify §2 for the rest. | confirmed |
| W3 | 33 | F4 | "`full_suite: ci:<check>` (opt-in ...)" | ~178 | This opt-in binding applies only once a PR exists at the shipping SHA. Move it to the on-demand file, read when `full_suite` is `ci:` and the PR exists. | confirmed (the text says opt-in) |
| W4 | 34 | F4 | "a bound check that does not exist at the commit being checked" | ~108 | Needed only when a check is missing at a commit. Move it on demand, read when a bound check is absent at the commit. | probable |
| W5 | 42-43 | F3/F4 | "`verify.mjs suite --base-tree` writes both" / "A rerun started any other way (a suite bound as a skill, read by `suite record`)" | ~250 of 608 | Much of this describes what `verify.mjs suite --base-tree` already does: summary and raw paths, the `baseline` line it appends, the ID formats `verify.mjs ids` prints. Keep the outcome: base rerun of HEAD failures only, recorded as IDs, plus the load-failure rule. Move the "any other way" path to the on-demand file, read when the suite is bound as a skill. | probable |
| W6 | 45 | F2 | "A control case that fails ... points at the environment first: check the served tree, the data, the flags" | ~60 | Generic debugging advice with no origin tag. Delete it, or give it an origin that shows a model got it wrong. | probable |

## 3. playbooks/_shared/qa.md (2,245 words, 64 transcripts)

| # | Lines | Class | Quote | Words | Proposed change | Label |
|---|---|---|---|---|---|---|
| Q1 | 20-21 | F1 | "`verify.mjs checks --final` runs every e2e and parity spec of the run, the touched areas' regression specs" | ~100 of 178 | Restates ac-verify §1a (see A1). Keep each boundary's sentence and its Why; cite §1a for the mechanics. | confirmed |
| Q2 | 43 | F1 (also inside this file) | "The same failure twice after a named change is a gap at once ([R-TEST-03])" | ~15 | B4 (L22) already says this. Delete. | confirmed |
| Q3 | 44 | F1 | "A credential that is missing, or that the login step itself, with a fresh session, rejects" | ~45 | Same rule as reproduction.md §4 (L78). Move one copy to the brief-common block both readers load, or cite it. (I did not audit brief-common.md, see the note.) | probable |
| Q4 | 27 | F5 | "The run audit reports the contract's signals and enforces none (`log.mjs signals`, `run-audit` P1)" | ~20 | The tests agent never acts on audit tooling. Delete. | probable |
| Q5 | 59-64 | F4 | "After the hunt (the caller's main thread)" | ~322 | The QA subagent reads this file first but never runs this section; only the caller's main thread does. Move it to the caller's tests reference (or a `qa-after-hunt.md`), read when the QA subagent returns. | probable |

## 4. playbooks/_shared/browser-testing.md (2,778 words, 42 transcripts)

| # | Lines | Class | Quote | Words | Proposed change | Label |
|---|---|---|---|---|---|---|
| B1 | 5 | F5 | "Across 64 runs (2026-12-03), e2e took about half of a run's busy time (median 42 minutes)" | ~98 | Measurement narrative. The L7 Gotcha already carries the trap and plan 071. Delete, or move it to plan 071. | confirmed |
| B2 | 9 | F1 | "The rule in full ([R-TEST-05]; its default line is working-defaults §6, the rest is here)" | ~150 of 201 | Restates working-defaults §6 and then summarises §1-§6 of this same file. Keep one line ("tool missing is a blocker, §6; report `browser: used`, §4"). | confirmed |
| B3 | 38 (end), 40-59 | F4 | "Example: a login that accepts one origin" | ~320 | Only needed for a port or origin conflict. Move it, with the refusal list at the end of L38 that the launcher prints anyway, to `shared/browser-launch-options.md`, read when the login refuses the origin or launch options are needed. | probable |
| B4 | 83 | F2 | "role and label locators; a regular expression for dynamic text ... one web-first assertion per expected result" | ~45 | General Playwright practice, and "the kit's check refuses" the rest. Keep "locators from printed code, never guessed" (the gotcha); delete the generic part. | probable |
| B5 | 94 | F1 | "They are N of N with `--repeat-each` ..., red at the base ..., flag off" | ~54 | The gates are owned by reproduction.md §6 and ac-verify.md §1a, and the line itself says "the playbook's". Keep the first sentence only. | confirmed |
| B6 | 97 | F5/F4 | "Nothing checks this during the run; an audit can read it afterwards ... (2026-12-04: a QA subagent ...)" | ~80 of 179 | Audit tooling plus incident narrative. Keep the report line and its allowed reasons, cut the audit detail to a short origin tag ("2026-12-04"), and move `browser-use.mjs` to the run-audit skill. | probable |

## 5. playbooks/_shared/run-contract.md (2,332 words, 42 transcripts)

| # | Lines | Class | Quote | Words | Proposed change | Label |
|---|---|---|---|---|---|---|
| R1 | 54-81 (§9) vs each reference's line 3 | F1 | workspace.md:3 "Read when: a step makes or reuses a worktree..." equals run-contract.md:80 | ~0 here | Each trigger is written twice, here and in each reference's "Read when". The §9 table is what EFF-01 needs, so the cut belongs in the references' line 3 (about 30-60 words each), not here. Low gain. | confirmed |

This file is already mostly citations. It has no other finding I can quote; its load is the contract itself.

## 6. playbooks/bug-resolution/references/reproduction.md (3,537 words, 26 transcripts)

| # | Lines | Class | Quote | Words | Proposed change | Label |
|---|---|---|---|---|---|---|
| P1 | 10 | F4 | "On its return the main thread: asks a missing or rejected credential ... at once as a G-PRE item" | ~190 | The reproducer subagent also reads this file, but only the main thread handles the return. Move it to a `references/reproducer-return.md`, read when the reproducer returns. | probable |
| P2 | 16-18 | F4 | "No reproduction (G1 fails): the go-ahead's no-reproduction form, `sheets/repro.md`" | ~186 | Needed only when G1 fails. Move it to the on-demand file, read when G1 fails. Keep a one-line stop ("G1 fails: the no-reproduction sheet, A/B/C, owner decides"). | probable |
| P3 | 49-54 (§2a) | F1 | "Record in `evidence/repro/exploration.md`, a few lines: the path taken, the selectors" | ~130 of 228 | Same as browser-testing.md §2 (L72-78: the record fields, "Exploring proves nothing"). Keep the goal sentence, the attribution note and "path unreachable, next method"; cite browser-testing §2 for the rest. | confirmed |
| P4 | 69-71 (§3a) | F1 | "Where a forced-condition test that is not e2e ... sits, and how it is promoted ..., is `shared/workspace.md` §2b" | ~60 of 77 | The section says itself that it restates workspace §2b. Reduce it to the citation. | confirmed |
| P5 | 24, 27 | F1 | "in a tracked folder the test stays untracked until the go-ahead" / "gets a `process` ledger line" | ~40 | Covered by workspace §2b (L24) and run-contract §4, Side effects (L34). Cite them. | confirmed |
| P6 | 76 | F1 | "Run through the token proxy's passthrough ([R-TOOL-01]) with a reporter that prints each test's name" | ~35 of 59 | Same as run-contract.md §1 (L12). Keep the clause on why it matters for G1. | confirmed |
| P7 | 98-103 | F4 | "A login the ticket gives in its text" | ~279 | Needed only when the ticket contains credentials. Move it to `references/ticket-login.md`, read when intake finds a login in the ticket. | probable |
| P8 | 92 | F4 | "An intermittent bug (red k of N at the base, k < N) keeps this default" | ~66 | Needed only for an intermittent reproduction. Move it next to the §2 Intermittent row (or on demand). | probable |

## Per-file total that could leave the always-read path

| File | Words that could leave | Share |
|---|---|---|
| ac-verify.md | ~770 (A1 150, A2 60, A3 90, A4 150, A5 40, A6 35, A7 207, A8 40) | ~18 % |
| workspace.md | ~910 (W1 195, W2 120, W3 178, W4 108, W5 250, W6 60) | ~26 % |
| qa.md | ~500 (Q1 100, Q2 15, Q3 45, Q4 20, Q5 322) | ~22 % |
| browser-testing.md | ~750 (B1 98, B2 150, B3 320, B4 45, B5 54, B6 80) | ~27 % |
| run-contract.md | ~0 (R1's gain lands in the other references) | ~0 % |
| reproduction.md | ~990 (P1 190, P2 186, P3 130, P4 60, P5 40, P6 35, P7 279, P8 66) | ~28 % |
| **Total** | **~3,900 of 18,658** | **~21 %** |

About 1,250 words of this are F1 restatements, which can be deleted and replaced by citations. About 2,300 are F4, moved rather than deleted, so they are still read when their condition fires. The rest (~350) are F2/F5 deletions.

Not audited: `playbooks/_shared/brief-common.md` (another session is editing it). Q3 may already be covered there.

## Caveat

These savings are smaller than the word counts suggest. Efficiency EFF-23 measured playbook documents at about 10 % of a test run's tokens; proofs (17-26 %) and reading, evidence and sheets make up the rest. Cutting ~21 % of these six files' words therefore saves roughly 2 % of a run's tokens, and less in cost, because re-reads are cached (EFF-23's note: re-reads are 95 % of tokens but about 30 % of cost). Against that stands the risk of losing behaviour. A restatement sometimes exists because one reader (a subagent) never loads the cited file, and an F4 move only works if the model recognises the condition and opens the file (outcome-contract §1, Know-how). Per EFF-29 and outcome-contract §7, no cut should land on this audit alone. Replay each proposed change on the transcripts of the 64 runs, or run the playbook's eval with that block removed or moved, one block at a time. Keep a cut only when the outcome does not drop. The F1 items marked confirmed are the lowest-risk start, provided the cited file is in the same reader's load path. The F4 moves of P1, Q5 and W1, which split main-thread from subagent text, need the eval most.
