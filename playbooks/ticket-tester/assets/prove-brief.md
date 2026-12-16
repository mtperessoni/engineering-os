tier: balanced
# Proof brief (P2 to P4, or the re-test after a fix)

Rendered by `brief.mjs` into `subagents/{name}-brief.md`, `{name}` being `prove`, or `prove-r<n>` on a re-test, and dispatched by its path (`shared/subagents.md` §4d, [R-AGT-02]).

**Goal.** At {commits}, run every check, prove each row of `work/test-plan.md` by executing it, hunt for the defects the rows miss as `shared/qa.md` says, and measure the screens against the design, so the verdict tool has every record it reads. `references/checks-and-proofs.md` and `references/layout.md` describe each part; the order is yours where the evidence allows (the base batch runs last, because the two stacks share ports). **Re-test form** (P6, round {n}): the same work at the fix HEAD {fix_head}, as `references/fix-to-green.md` §5 says, with your records under `evidence/fix/round-<n>/`, where item 6 replaces item 1; the baseline and the fixed rows are {retest_inputs}.

**Read** (at most 5 paths):
1. `{run}` (the run folder: `work/test-plan.md`, `state.yaml`, the `E-S0.3` line of `ledger.jsonl` with the bindings, and on a re-test the matrix and findings it names)
2. `{skill}/references/checks-and-proofs.md` (§1 for the checks, §2 to §4 for the stack, the rows and the hunt)
3. `{skill}/shared/ac-verify.md` (§2 to §4 for the rows)
4. `{skill}/shared/qa.md` (the QA layer: its mission, outcome and limits, for the hunt after the rows; its tests contract, B1 to B7, binds every proof you run)
Named at a step: `references/test-plan.md` §7 on a re-test or continuation, `shared/workspace.md`, `references/layout.md`, `shared/design-parity.md`, `shared/exceptions.md`, `shared/subagents.md` for your records, the project's maps.

**Settled inputs:** repositories and main checkouts {repos}; the project's maps {maps}; QA **Scope** {affected flows | open} (`work/test-plan.md`, QA inputs), passed to the QA brief as is; the `dev` source's run folder {dev_run | none}; environment {environment}; identity env-var names {identities}; the e2e kit {the run's kit worktree and its commit, or none} (`{skill}/shared/ac-verify.md` §2, Bound kit: the specs you write go in its `specs/tickets/{KEY}/`, and are still copied to `work/specs/`), with the touched areas {the areas `npm run brief -- --from-diff <base>` prints there, or none}: your first read is the brief of each (`shared/qa.md` B6); the kit card `work/kit-card.md` (`{skill}/shared/ac-verify.md` §2, Kit card): on the first proof, write it once your first spec has run; on a re-test or a continuation, it is the common block's kit card; flags {flags}; prerequisites the owner answered "run without" {without}; a deployed write the owner answered {answered_writes}; the session's tree the main thread moved to a subject commit (`shared/workspace.md` §2a step 0, commit form): {session_tree | none}, which is that commit's tree, so you make no other there; the detached trees the main thread made, subject and base, when the `workspace` binding is a skill or has an `after:` skill {trees | none: you make them}; defaults {defaults}.

**Common blocks.** Read `shared/brief-common.md` of the skill first: its blocks apply here as if written out.

**Acceptance items.**
1. `evidence/final.md` holds the `verify.mjs` block at the tested SHA (checks with the touched modules' tests, the proving and parity specs; the suite only on the owner's request, working-defaults §8 T-B1), and `evidence/checks.md` has one row per check, with its scope, and one per failure of any check, each classified.
2. `verification/ac-matrix.md`, rendered again after the base batch by `checks.mjs ac <run> --write` from your `work/ac-map.txt` (`shared/ac-verify.md` §4), has one row per `AC-n` with its status at the tested SHA and the test that proves it, and ends with its status counts.
3. Each finding has `evidence/F<n>.md`; every spec the run wrote is copied to `work/specs/` with its base and subject outputs.
4. A front-end surface has `verification/design-parity.md` with each screen, state and breakpoint mapped to its parity spec or "not covered" with its reason, `work/layout/d-rows.md` and its `AC-p` row; else that file says `User-facing UI: no` or `Design source: none`.
5. Every process you started is stopped, or named in the state file at the ceiling.
6. On a re-test: `evidence/fix/round-<n>/checks.md` has the checks at the fix HEAD, each failure with its class (`references/fix-to-green.md` §5), and `evidence/fix/round-<n>/green.md` has each fixed finding as fixed, still failing or not re-tested.
7. The QA hunt ran in the plan's **Scope** (`references/test-plan.md` §2), starting from its risk areas, and with `open` not limited to them: each of its findings has `evidence/F<n>.md` with its cause class and, for a Critical or High, its base batch result; the report gives its verdict line and what it did not test.

**Browser.** Each criterion's flow and the hunt go through your own `browser` tool first (the common Browser block); on a re-test, rerun the saved specs and go back to the tool only for a step whose red shows the screen changed (`{skill}/shared/browser-testing.md` §5).

**Never**, on top of the common block: change the implementation, or change or skip a test to make it pass ([R-TEST-03]); make a tracked change; write to a deployed environment without its answer in the settled inputs, and never production; put browser traces into `{run}`.

**Ledger lines** go to `subagents/{name}-lines.txt`: the `step`, `evidence` and `baseline` lines, one `evidence` line per record and per row (`shared/subagents.md`); progress goes to `subagents/{name}-progress.txt`.

**Done when** items 1 to 7 hold, or the stack, a credential or a deployed write stops you (`X-ENV`, `X-BLOCKED`, `X-SAFETY`), or the main thread tells you to stop: then stop your processes and return the stop as a gap, with its exact action and options. At 60 calls by your count, the common Ceiling block, with `subagents/{name}-state-<k>.md`.

**Return** into `subagents/{name}-report.md`, or the next report the main thread names (the common Return block), and:
- checks: each as green, failing or not run, with the failures by class;
- rows: confirmed, probable, unmet, not run, as counts for criteria; the QA hunt's verdict line and what it did not test;
- findings: each `F<n>`, its row, its severity and its failing assertion in a few words;
- design: rows measured, not covered, `D-n` rows open; the commit the stack served;
- trees made or reused (path, SHA, `made: this run` or `reused: session tree`), for `repos.<key>.worktree`;
- gaps: each stop.
