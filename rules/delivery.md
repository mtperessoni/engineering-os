<!-- eos-canary del-6t8v -->
R-DEL-01: A delivery is one vertical slice of about 30 files or 2 hours. Bigger work is cut into slices before any code. Use one PR per delivery unless the owner chooses otherwise.
R-DEL-02: Stop and report at the end of each slice and at 1.5× the estimate. Never open a lane for leftovers without the owner's yes.
R-DEL-03: Defects first: each finding ships as the smallest fix with its test; restructuring is a separate delivery.
R-DEL-04: One code path: a flag decides at the edge. Keeping old and new paths alive needs a written rollback reason.
R-DEL-05: Size L gets a design review, then a short plan in `changes/NNN-<slug>/`. Sizes S and M write no plan files.
R-DEL-06: Show a rule change as today vs proposed before the code. Its commit updates the PRD row, and the body says what was decided.
R-REV-01: One review per delivery over the combined diff. Critical and High findings are fixed and rechecked; at most 5 rounds; say `review: N/5`; stop if a round is worse.
R-AGT-01: Use a subagent only for the final review, a truly independent slice (own worktree, at most 2 executors) or heavy reading.
R-AGT-02: A subagent prompt carries goal, acceptance items, done condition and at most 5 paths. It returns at most 15 lines: done, files, tests, gaps. A stuck agent is continued, never replaced.
R-AGT-03: Subagents run on the default model tier; a deeper tier needs a one-line reason.
R-CTX-01: Size L runs one phase per session; checkpoint to a fresh session past about 150k tokens.
R-TEST-02: Before handing back, run the slice's tests and the tests that import touched files. The full suite runs once per delivery, in the background, against a recorded baseline.
R-TEST-03: Never loosen a safety assertion or regenerate a snapshot to get green. Report an unrelated failure; report a test that fails the same way twice as a gap.
R-TEST-04: Test output goes to a file; only failures and the summary come back into context.
R-TOOL-01: Run test runners, linters and output-feeding commands through the token proxy's passthrough. When output looks cut, rerun once that way or use the native search and read tools.
R-DOCK-01: Build an image only when a test must prove services start together. One-off containers use `--rm`. Leave nothing of yours running; list other projects' images, never remove them.
R-EDIT-01: Read a file before editing it. Batch independent reads. Move code by script, never by retyping. Edit Markdown and HTML directly.
R-OPS-02: Long commands write their output to a file. No polling loops: the harness notifies when background work ends. Never hand back with a process you started still running.
