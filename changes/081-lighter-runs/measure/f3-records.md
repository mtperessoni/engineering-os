# F3: start and hand-back records written by tools

Changed (plan 081, slice F3):

- `tools/run-state/ledger.mjs append` stamps `stop_at_min` (run contract §6a): on the first `pass` gate line after the go-ahead's answer (sheet `go-ahead` or `plan`), or, for pr-review and ticket-tester, on the scope step line that sets `estimate_min`. Value: the run's clock at that line + 1.5 x the estimate, rounded up. A line that gives its own `stop_at_min` keeps it; no estimate, no stamp. The existing `budget:` line prints it.
- `ledger.mjs snapshot <run> [--checkout <key>=<dir>]...` writes `E-S5` (first call) and `E-S5-<n>` (later calls: `unchanged`, or HEAD / changed-line moves per repository), from read-only git (`rev-parse HEAD`, `status --porcelain`); exit 1 when a checkout changed. The main checkouts come from the resolver's `checkout.<key>` (which-lite `--locate`, as p0-start step 5 names them), else `--checkout`; the first call stores each directory on the evidence line, so rechecks need no resolver.
- Text: run-contract §6a and p0-start step 5 state each rule once as "the tool writes it"; the go-ahead template, its example, pr-review `s0-start` step 6, ticket-tester `p1-plan` step 7 and the `state.yaml` template comment cite them. The 12 `E-S5` citing steps are unchanged (they cite step 5 without the method). ticket-tester and feature-development write no equivalent record (grep: no `porcelain` snapshot there; `E-S5-readiness` is a different record), so they are untouched. The ticket-tester fix sheet's manual move of `stop_at_min` (`fix-to-green.md`) stays: it is a later estimate, not the go-ahead.
- Tests: `tools/run-state/records.test.mjs` (10 tests; 7 failed before the change, the 3 negative cases held). `node --test tools/playbooks/*.test.mjs tools/run-state/*.test.mjs`: 709 pass, 0 fail.

Calls removed per run (probable, by counting the steps the agent made by hand):

- `stop_at_min`: about 1 call (the clock read before computing it) and one arithmetic step, per run; the main benefit is no wrong value (the cockpit and `X-BUDGET` read it).
- `E-S5` snapshot: the hand-written claim cost about 2 git calls per repository plus one evidence append; each recheck (2 to 3 per bug-resolution run: reproduction or handoff sheet, Finish) the same. One `snapshot` call replaces each: about 4 to 8 calls saved per run with one or two repositories.
