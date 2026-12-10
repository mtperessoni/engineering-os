# P1 Collect (step 4; G1.1)

Read when step 4 is next.

## P1 Collect (G1.1)

4. **Run the code pass** (standard §8 step 1). `node "$EOS_CORE/tools/eval/collect.mjs" --projects <Vault>/projects --project <id> --since <from> --until <to> --exclude-run <id>/tickets/run-audit/runs/<this run> --out <run>/evidence/collect.json`, then the `evidence` line `E-P1` (contract §4b). Pass `--transcripts <dir>` when the harness keeps transcripts elsewhere than the tool's default. The script prints one line per playbook: runs, median tokens, minutes and owner turns, and the contract failures. Work from that summary, and read a run's entry by a command that names it.

    With it, run `node "$EOS_CORE/tools/run-log/outcomes.mjs" --projects <Vault>/projects --project <id> --since <from> --until <to>` (an `in-repo` project: `--artifacts <the artifacts: line of which-lite>` in place of `--projects`): the project's outcomes (first-pass acceptance, rework, failure after merge, approval per gate, cost per run; plan 070 D12) are facts for the scorecard. Show them per project, never per developer; add `--actor <email>` only when a developer asks for their own runs.

    For a run that tested a UI, the tests-phase signals of the contract in `shared/qa.md` (plan 079): `node "$EOS_CORE/tools/run-log/log.mjs" signals <transcript.jsonl> --run <run folder> --kit <the kit worktree>`, or `tests_signals` in the session's digest. They are reported with a pointer (`agent#call`), never enforced: specs rerun at an unchanged state, probe specs, stack or login work by an agent other than the first, a tests agent whose first reads were not an area brief, unit runs before the first e2e batch, tests-phase review rounds, and (with `--run` and `--kit`) facts in the kit card, report and state with no proven line in the kit's area files. A finding cites the pointer; the retro and the next eval read them.

    What the script settles, per run (standard §4):
    - **Contract verdicts**: `pass`, `fail`, `n/a` or `unknown`, each with its `why`, for the rules `collect.mjs` grades (the keys of each run's `contract`). A `fail` is a fact the judges never overturn. An `unknown` is a question for the judges, with the facts the script found.
    - **Cost**: tokens, cache-read share, active minutes, turns, tool calls, owner turns, peak context, compactions, denials and tool errors over the run's sessions (the IDs its ledger lines carry). A session another run also wrote to is costed inside this run's window from its transcript (`cost.shared: windowed`); with the transcript gone its whole cost is marked `whole-session` and left out of the medians.
    - **The first failure**: the last gate passed before the first failed gate, step taken back or deviation.
    - **Per playbook**: medians, contract failures and unknowns, the first-failure matrix.

    `G1.1 · check · pass: collect.json exists with one entry per run folder of the period, and the script exited 0 · on fail: the X-DEP exit (shared/exceptions.md); the sheet says the code pass did not run, and no judge runs · record: E-P1`
