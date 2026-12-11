# Plan 082: a lighter final verification: the same proof, no repeated work

Status: approved by the owner on 2026-12-11 ("siga em frente implemente todas as fatias") on the decision sheet of the audit session (nine "must not" items, each with its evidence, saving and mechanism). Size M ([R-DEL-05]); the log below is the record.

## Why (measured on the 2026-12-10 bug run, a bug run on Core `cf53030`, and the 2026-12-08 feature run, a feature run on a mixed version)

- The final verification took 61 of 118 minutes of the bug run and about 140 of 172 post-resume minutes of the feature run, while the change itself took 10 and 26 (confirmed, ledgers). By money it is 25 % of the bug run (US$ 4.63 of 18.69, `tools/cockpit/prices.mjs`): the problem is time, not tokens.
- The full suite ran twice at one commit (25 + 19 minutes): the runner prints a failing test as `FAIL <project> libs/x/src/a.test.ts` while it runs and as `FAIL src/a.test.ts` in its summary, and `verify.mjs` counted both (42 tests as 83), so a corrected baseline and a second run followed (confirmed, `evidence/baseline-fe-…-3.txt`).
- Both runs lost a batch to a command that ran no test (a lost `<path>`, quoting); the rerun passed and the batch was flagged flaky, which in the bug run left G4 failing (confirmed, ledger).
- The feature run recorded seven final batches for two repositories; `fe-batch-4` and `fe-batch-5` are the same 15 green specs at one tree, the second only because the suite was pending (confirmed, `proof-batches.jsonl`).
- The lint binding handed the linter 29 stylesheets, images and JSON files in every batch, and the ship sheet asked the owner about it (confirmed, `state.yaml` handoff).
- The resource gate denied heavy commands only above 43 GB of commit while the machine's commit limit was 28.9 GB: it could not act before sessions failed for memory (`dart-sass` error 1450 in a second 2026-12-10 bug run) (confirmed, `resource-limits.json`, `resource-metrics`).

## Slices and what was built

1. **Tool defects of `verify.mjs`** (tests first): one test printed in two path forms is one failure (a longer id of the same name ending in the shorter at a folder boundary replaces it, so two projects' same-named tests stay two); the suite's raw output starts with `HEAD <sha>` so `suite record` judges it again with no second run; a failed run whose output names no test and counts none is `infra` on that spec and is no flake when the next run passes; `--final` at the exact state of a green final batch that waits only for the suite (tree, working-tree changes, spec contents, kit state) runs no spec again; `bindings.lint_files` keeps a linter's input to files it can read.
2. **Audit signals** (`log.mjs verification <run>`, `signals.mjs`): suite reruns at one commit, final batches repeated at one state, infra and flaky specs, dev server starts. They report; nothing refuses.
3. **Contract text** in the files the runs read, each entry with its reason and origin: `shared/ac-verify.md` §3 (a command that ran no test is not a result; a wrong-looking suite verdict is judged again from its output; a repeated `--final`; settle the tree before the proof that cannot move), `shared/workspace.md` §3 item 7 (the QA hunt is not the last step that needs the stack), `feature-development/SKILL.md` Gotchas (a `probable` finding that a measure settles is settled in the phase that raised it), `shared/run-contract.md` §2 (`lint_files`).
4. **Gate calibration** (`~/.claude`, owner's machine): `gate.heavyCommitPct` 90: the budget is the smaller of the fixed 43 GB and 90 % of the commit limit the machine reports (26 GB at 28.9), with the guard message and the runbook saying so. Test first.

## Done when

1. A suite verdict that a parser defect got wrong is judged again from the suite's own output with no second run; a test printed in two path forms is one failure. (Tests: `verify.test.mjs`.)
2. A batch whose command ran no test is marked infra and no spec is flagged flaky for it.
3. `--final` at an unchanged green state runs no spec; any difference runs them.
4. The audit prints the repeated-work signals for a run from its own files; on the 2026-12-10 bug run and the 2026-12-08 feature run it reproduces the audit's counts (1 suite rerun; 5 dev server starts; 2 repeated final batches).
5. The gate's budget follows the machine's commit limit.
6. The full suite has no failure the baseline lacks (baseline at `cf53030`: 2,912 tests) and one independent review of the combined diff leaves no Critical or High open.

## Evaluated and not built, and one claim withdrawn

- **A tool that reuses a spec's earlier pass across a later commit** (item 4 of the audit): not built. The feature run's reruns after QA came from commits that change product code (a merge from `origin/dev`, a type fix), which no safe reuse covers; the only repeat that was pure waste is the exact-state case built above (5 minutes, 3 % of the post-resume time, under the 10 % that [EFF-29] asks of a new rule). A reuse by "what the diff can reach" would need a dependency graph the tool does not have, and a wrong guess is a false green.
- **Polling turns while the suite ran** (item 6 of the audit): withdrawn. The main thread's wait for the suite was one call (a loop until the process exited); the other turns in that window were useful work (the baseline correction, the ship texts). No signal was built for it.
- **Stack tied to a subagent's life** (item 5): weaker than stated. Of the feature run's five dev server starts, four serve four different commits (the proof was started again because HEAD moved, which the "settle the tree" gotcha addresses) and one is a restart at the same commit after QA stopped it; only that one is built into the text (workspace §3 item 7).
- **Owner decisions left as they were:** the full suite stays at the shipping HEAD ([R-PROOF-01], plan 075 O8); no lock or queue between sessions ([memory: lean tooling]); review cost untouched.
- **Not done in this session:** the project's own `bindings.lint_files` line in the Vault `projects/a/project.yaml` ([R-PROJ-01]: another project's file). The line is `lint_files: { fe: "\\.(ts|tsx|js|jsx)$" }` under `bindings`.

## Log

- 2026-12-11: plan approved; slices 1 to 4 built with the tests first (each new test failed at the base for the stated reason); area tests 1,048, 0 failures.
- 2026-12-11: review 1/5 (independent, deep tier): 2 Critical, 2 High, 4 Medium, 1 Low, all fixed with a test that failed first. C1: the hold now needs the repository's last batch to be the final one (a flake recorded after it ends the hold). C2: `infra` needs positive evidence of a launch error (an unknown option, no tests found, a missing program or module, a zero total); a timeout, an interruption or silence is a failure of the spec. H1: the shorter path form is dropped only when it is no file of the checkout. H2: the hold needs the same commit, the same call inputs (`--spec-runs`, `--e2e-cmd`, `--url`, `--kit-cmd`, `--diff-base`, `--changed`) and no failed row in the block. M2: `suite record` takes the exit from the stamped output and refuses a different `--exit`. M3: wording ("or the first run never finished"). M4: `lint_files` names what it left out and an invalid pattern is a `not run` row; the suggested pattern keeps `.mjs` and `.cjs`. L1: a failing git in the kit gives `unknown`. M1's last point (the hold printing clean) is covered by the failed-row condition.
- 2026-12-11: review 2/5: one High left from C2 (N1: a launch word inside the error text of a test that ran, in the kit's `timedOut` status lines, read as infra) and two Low; N1 fixed with a test that failed first (a status line or a non-zero total counts as a test that ran), L2 fixed (the Lint row names how many files `lint_files` left out). L1 (a held `--final` prints clean with a `not run` row) is left: G4 still catches it. Review 3/5: no Critical or High (`review: clean`); two Low left, both outside any bound command (the JSON reporter's indented status, a dev server crash before any test).
- 2026-12-11: shipped in `1601b09`. Full suite at that HEAD: 2,888 tests in `tools/` (2,887 pass, 1 skipped, 0 fail) and 41 outside it (0 fail), 2,929 in all against the 2,912 of the baseline at `cf53030` (17 tests added, every failure count unchanged at 0). The gate change (`~/.claude`, outside this repository) has its own tests: 13 + 5 janitor, 0 fail. Review 3/5: clean.
