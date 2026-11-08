<!-- eos-canary del-6t8v -->
R-DEL-01: A delivery is one vertical slice of about 30 files or 2 hours. Bigger work is cut into slices before any code. Use one PR per delivery unless the owner chooses otherwise.
R-DEL-02: Stop and report at the end of each slice and at 1.5× the estimate. Never start leftover work in a new session, worktree or subagent without the owner's yes.
R-DEL-03: Defects first: each finding ships as the smallest fix with its test; restructuring is a separate delivery.
R-DEL-05: Size S is at most about 5 files or 30 minutes; M is one slice (R-DEL-01); L is more than one slice or crosses a store boundary. Size L gets a design review, then a short plan in `changes/NNN-<slug>/`; S and M write no plan files.
R-REV-01: One review per delivery over the combined diff. Critical and High findings are fixed and rechecked; at most 5 rounds; say `review: N/5`; stop if a round is worse. The `pr-feedback` skill says when it needs this review.
R-AGT-01: Use a subagent only for the final review, a truly independent slice (own worktree, at most 2 executors) or heavy reading.
R-AGT-02: A subagent prompt carries goal, acceptance items, done condition and at most 5 paths. It returns at most 15 lines: done, files, tests, gaps. A stuck agent is continued, never replaced.
R-CTX-01: Every turn re-reads the whole context, so keep it small: issue tool calls that do not depend on each other in the same response, read large files and diffs by range, and check a UI by its text snapshot before a screenshot. Size L runs one phase per session: at each phase end, or when the harness reports a context compaction, write the handoff (done, left, next step, open decisions) into the plan's log and suggest `/compact` or a fresh session. Any other session whose context has passed about 200k tokens (the cockpit's ALR-CONTEXT) suggests the same at its next slice end or topic change, with the handoff in its hand-back; never mid-task. A suggestion only: context size never blocks or stops the work.
R-TEST-02: Before handing back, run the slice's tests and the tests that import touched files. The full suite runs once per delivery, in the background, against a recorded baseline; the `pr-feedback` skill runs it only when a change breaks a test.
R-TEST-03: Never loosen a safety assertion or regenerate a snapshot to get green. Report an unrelated failure; report a test that fails the same way twice as a gap.
R-TOOL-01: Run test runners, linters and output-feeding commands through the token proxy's passthrough; when output looks cut, rerun once that way.
R-EDIT-01: Move code by script, never by retyping. Edit Markdown and HTML directly, never through a script.
R-OPS-02: Long and test commands write their output to a file; only failures and the summary come back into context.
