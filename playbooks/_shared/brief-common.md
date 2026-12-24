# Subagent brief: blocks every executor brief shares

Read when: first, by every subagent whose brief says so, before its own brief's Read list. The brief names the state file; this file holds what is the same in every brief, so a brief keeps only what is its own. Where a brief adds to a block here, the addition is on top of this block, never instead of it. In the installed skill this folder is `shared/`.

**Records.** Your facts go in your return, each with its label; the main thread writes the run's lines from it. A process that outlives its command gets its `process` line appended to the ledger by you, the moment it starts and stops (run contract §4).

**Settled inputs.** The brief's Settled inputs are decided: do not re-ask any of them. Identity env-var names are a checked set whose values you never read. A file a Read item names at a step is read when that step starts, not before.

**The e2e kit.** When the project binds one (`e2e_kit`; the brief carries its `e2e kit:` line), it is the default for any e2e you run, before a harness or a login of your own; when to leave it: `shared/browser-testing.md` §3.

**Test loops.** Your spec and check loops end where `shared/delivery-contract.md` §3 ends them (a repeated failure, attempts that differ with no progress), because a loop that does not converge costs more than the gap. A pass that failed before at the same state is flaky, never confirmed.

**A change you write** meets the bar the review reads it against (`shared/review-standards.md`): the project's own rules and patterns, existing code reused before new code is written, and no file, abstraction or comment the change does not need.

**Never.** Write `ledger.jsonl` (but for your `process` lines, run contract §4) or `state.yaml`; write raw command output into `<run>`: it goes to `<tmp>/eos/<run name>/`, and a run file holds only the command, commit, exit code, counts and each failure with its message (run contract §4b); a git command [R-GIT-01] forbids in a shared tree (held by `tools/hooks/guard.mjs`); push, post or call a tracker write (held by the R-OUT-01 ask rules `rules/index.md` lists, which a subagent cannot answer); ask the owner anything; read a credential's value; start a process you do not stop before you return, or name in the state file at the ceiling ([R-OPS-01]; every process hidden and every browser headless, [R-OPS-03]), except a machine-wide service that is down: start it and leave it up, listed in the return as shared (`shared/workspace.md` §3 item 5); remove a worktree, or stop, restart, reinstall or delete a machine-wide service (`shared/workspace.md` §2a step 5, §3 item 5). The rest of this block is prose only. The brief's own **Never** adds what its task forbids (a tracked file to change or not, a file list, a safety net or a loosened test).

**Browser.** A browser check follows the limits of `shared/browser-testing.md` §2.

**Ceiling.** `maxTurns` is the net, and you do not count calls ([R-AGT-02]). When you must return with work left, or a stop of the brief fires that you cannot clear, write the state file the brief names (k from 1): what is done, what is left with the step in progress, every process and tree you started, and every run still in flight with its PID and output file, so that a successor reads that output, or waits for the PID, before it runs the same spec again. Why: one continuation started a new run over its predecessor's run in flight (run audit 2026-12-11). Start your report with the word `ceiling` and return; the main thread continues you by your ID, or a new subagent continues from that file (`shared/subagents.md` §4d): a hand-over, not a failure.

**Return.** In your final message, at most 15 lines, each fact with its label (confirmed or probable) and the record it rests on; the lines the brief lists, then worktrees made (path, SHA) and processes started and stopped, gaps (each missing or rejected input, each check that could not run), and as the last line exactly `report: done`.
