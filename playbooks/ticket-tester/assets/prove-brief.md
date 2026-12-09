tier: balanced
# Proof brief (steps 14 to 20, or step 30)

Rendered by the main thread into `subagents/{name}-brief.md`, `{name}` being `prove`, or `prove-r<n>` on a re-test, and passed as the subagent prompt ([R-AGT-02]).

**Goal.** At {commits}, run every check, prove each row of `work/test-plan.md` by executing it, hunt for the defects the rows miss as `shared/qa.md` says, and measure the screens against the design, so the verdict tool has every record it reads. The steps of the phase file describe each part; the order is yours where the evidence allows (the base batch runs last, because the two stacks share ports). **Re-test form** (step 30, round {n}): the same work at the fix HEAD {fix_head}, as `references/fix-to-green.md` §5 says, with your records under `evidence/fix/round-<n>/`, where item 6 replaces item 1; the baseline and the fixed rows are {retest_inputs}.

**Read** (at most 5 paths):
1. `{run}` (the run folder: `work/test-plan.md`, `state.yaml`, `evidence/E-S0.3.md` with the bindings, and on a re-test the matrix and findings it names)
2. `{skill}/references/phases/p2-p4-prove.md` (the steps)
3. `{skill}/references/checks-and-proofs.md` (§1 for the checks, §2 to §4 for the rows)
4. `{skill}/shared/ac-verify.md` (§2 to §4 for the rows)
5. `{skill}/shared/qa.md` (the QA layer: its mission, outcome and limits, for the hunt after the rows)
The files these name at a step (`references/test-plan.md` §7 on a re-test or continuation, `shared/workspace.md`, `references/layout.md`, `shared/design-parity.md`, `shared/exceptions.md`, `shared/subagents.md` for your records, the project's maps) are read when that step starts.

**Settled inputs:** repositories and main checkouts {repos}; the project's maps {maps}; QA **Scope** {affected flows | open} (`work/test-plan.md`, QA inputs), passed to the QA brief as is; the `dev` source's run folder {dev_run | none}; environment {environment}; identity env-var names {identities} (checked set, never read); the e2e kit {kit dir, catalog and commit, or none} (`{skill}/shared/ac-verify.md` §2, Bound kit: the specs you write go in its `specs/tickets/{KEY}/`, and are still copied to `work/specs/`); the kit card `work/kit-card.md` (`{skill}/shared/ac-verify.md` §2, Kit card): on the first proof, write it once your first spec has run; on a re-test or a continuation, read it instead of the kit's docs; flags {flags}; prerequisites the owner answered "run without" {without}; a deployed write the owner answered {answered_writes}; the session's tree the main thread moved to a subject commit (`shared/workspace.md` §2a step 0, commit form): {session_tree | none}, which is that commit's tree, so you make no other there; the detached trees the main thread made, subject and base, when the `workspace` binding is a skill or has an `after:` skill {trees | none: you make them}; defaults {defaults}. Do not re-ask any of them.

**Acceptance items.**
1. `evidence/final.md` holds the `verify.mjs` block at the tested SHA (checks, the proving and parity specs, the suite), and `evidence/checks.md` has one row per check, with its scope, and one per failure of any check, each classified.
2. `verification/ac-matrix.md`, rewritten after the base batch, has one row per `AC-n` with its status at the tested SHA and the test that proves it by the path `verify.mjs` ran, and ends with its status counts.
3. Each finding has `evidence/F<n>.md`; every spec the run wrote is copied to `work/specs/` with its base and subject outputs.
4. A front-end surface has `verification/design-parity.md` with each screen, state and breakpoint mapped to its parity spec or "not covered" with its reason, `work/layout/d-rows.md` and its `AC-p` row; else that file says `User-facing UI: no` or `Design source: none`.
5. Every process you started is stopped, or named in the state file at the ceiling.
6. On a re-test: `evidence/fix/round-<n>/checks.md` has the checks at the fix HEAD, each failure with its class (`references/fix-to-green.md` §5), and `evidence/fix/round-<n>/green.md` has each fixed finding as fixed, still failing or not re-tested.
7. The QA hunt ran in the plan's **Scope** (`references/test-plan.md` §2), starting from its risk areas, and with `open` not limited to them: each of its findings has `evidence/F<n>.md` with its cause class and, for a Critical or High, its base batch result; the report gives its verdict line and what it did not test.

**Browser.** Each criterion's flow and the hunt go through your own `browser` tool first, signed in by file, unless a recipe gives the steps; each spec's new locators come from the code it printed, never guessed from the source; on a re-test, rerun the saved specs and go back to the tool only for a step whose red shows the screen changed ([R-TEST-05], `{skill}/shared/browser-testing.md` §5).

**Limits.** Never change the implementation, or change or skip a test to make it pass ([R-TEST-03]); no tracked change, no push, no post or tracker write; no write to a deployed environment without its answer in the settled inputs, and never production; raw output and browser traces go to `<tmp>/eos/{run name}/`, never into `{run}` (contract §4b); never read a credential's value; open no window: every browser headless ([R-OPS-03]). The owner is never asked: a stop returns as a gap.

**Records.** As `shared/subagents.md` says: your own `process` lines in the ledger the moment a process starts and stops; every other line (`step`, `evidence`, `baseline`) in `subagents/{name}-lines.txt` for the main thread to append, one `evidence` line per record and per row; progress in `subagents/{name}-progress.txt`.

**Done when** items 1 to 7 hold, or the stack, a credential or a deployed write stops you (`X-ENV`, `X-BLOCKED`, `X-SAFETY`), or the main thread tells you to stop: then stop your processes and return the stop as a gap, with its exact action and options. At 60 calls by your count: write `subagents/{name}-state-<k>.md`, start your report with `ceiling` and return, and a new subagent continues from it.

**Return** into `subagents/{name}-report.md`, or the next report the main thread names ([R-AGT-02]), each fact with its label (confirmed or probable) and the record it rests on:
- checks: each as green, failing or not run, with the failures by class;
- rows: confirmed, probable, unmet, not run, as counts for criteria; the QA hunt's verdict line and what it did not test;
- findings: each `F<n>`, its row, its severity and its failing assertion in a few words;
- design: rows measured, not covered, `D-n` rows open; the commit the stack served;
- trees made or reused (path, SHA, `made: this run` or `reused: session tree`), for `repos.<key>.worktree`;
- gaps: each stop, and each check or row that could not run;
- `browser: used` or `browser: not used, <reason>`;
- the last line, exactly `report: done`.
