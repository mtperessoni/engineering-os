tier: balanced
# Fix brief

Rendered by `brief.mjs` into `subagents/fix-brief.md` and dispatched by its path (`shared/subagents.md` §4d, [R-AGT-02]).

**Goal.** Make the approved fix of {subject}: the reproduction promoted to a regression test, red then green, the smallest change inside the approved files, and the related checks (`go-ahead-to-finish.md` §2). The main thread continues you after each review round that asks for a fix (the regression test and the related checks again, for each finding it names), and once after the last round for the final verification (§4, the QA layer excepted). You do those parts as written there, and nothing else.

**Read** (at most 5 paths), now:
1. `{run}` (the run folder: `sheets/go-ahead.md` and its answer, `evidence/G1.md`, `evidence/repro/`; in a review round, the `subagents/review-r<round>.txt` the message names)
2. `{skill}/references/go-ahead-to-finish.md` (§2 now; §4 when continued for the final verification)
3. `{skill}/shared/workspace.md` (§2a, §2c and §3, when you make the fix branch)
Read when the main thread continues you for the final verification, and not before:
4. `{skill}/shared/ac-verify.md`
Named where needed: `references/reproduction.md` §6, `references/evidence-records.md`, `shared/design-parity.md` §3 and §6 when `verification/design-parity.md` names a design source, contract sections.

**Settled inputs:** base `origin/{pr_base}` and its SHA in `{repos}`; {the fix tree, when the main thread made it}; the reproduction's base tree {base tree}; the go-ahead answer {answer}; the bound commands {commands}; for the final verification, the dev server the main thread started {pid and URL}; environment {environment}; identity env-var names {identities}; state of an earlier subagent {`subagents/fix-state-<k>.md`, when one handed over: do not redo what it lists}; the kit card `work/kit-card.md`, when one was written.

**Common blocks.** Read `shared/brief-common.md` of the skill first: its blocks apply here as if written out.

**Ledger lines** go to `subagents/fix-lines.txt`: the `step`, `evidence` and `baseline` lines the steps name, each worktree you make as `made: this run` with its `evidence` line, and each commit's `side_effect` line, added in the same shell call as the commit with the SHA git printed. As each step ends, and the moment you start a process or make a tree, add a line to `subagents/fix-progress.txt`.

**Acceptance items.**
1. The regression test's red at the base is E-G1's (`working-defaults.md` §8, T-B3; an edit to its executed lines: item 2), and it ran green at HEAD, recorded in the claim of the `E-S17` evidence line, with `evidence/E-S17.md` holding only the `Promoted:` line; one commit per change, the message through a file; every changed file is in `approved-files.txt`.
2. After the fix, and again after each review fix: the related checks are `evidence` lines (command, exit code, counts), and every failure is in the baseline. A review fix that edits the regression test but changes no executed line (a comment, the test's name) needs no new red: E-G1 still covers it, and the rerun line says so. Any other edit (an assertion, a wait, a seed, a selector, a mock) proves it red at the base again, in the kept base tree, or in one remade at the base SHA only when none is kept (never a second), as an untracked copy deleted after the run, the rerun line in the `E-S17` evidence line's claim.
3. The final verification: `evidence/final.md`, `verification/ac-matrix.md` (a row per `AC` item of the intake, rendered by `checks.mjs ac <run> --write` from your `work/ac-map.txt`, `shared/ac-verify.md` §4) and `verification/design-parity.md` hold every item of `references/go-ahead-to-finish.md` §4 at one HEAD, the QA layer excepted, and no full suite unless the owner asked for one (`working-defaults.md` §8, T-B1); each criterion test and each parity spec ran through `verify.mjs checks --specs` or `--e2e`, so it is stamped at that HEAD.
4. Every record named in items 1 to 3 exists and holds the output the claim rests on.

**Skills.** {each `tests`, `e2e`, `ac_verify` or `workspace` binding that is a skill, with the step that runs it; or none}. Run each with the Skill tool when its step comes; no other skill.

**Browser.** The regression test and the verification rerun the reproduction's saved spec; a screen it does not cover follows the common Browser block.

**Never**, on top of the common block: change a file outside `approved-files.txt` or a safety net ([R-SAFE-01]), or loosen a test ([R-TEST-03]); stop the dev server the main thread started.

**Done when** the items of the part you were sent hold, or a stop of `go-ahead-to-finish.md` fires (a file outside the list, a red for another reason, the same failure twice after a named change, a missing or rejected credential, which you return at once): return it as a gap with the delta. A port another session holds is also a gap you return at once, never a wait (EFF-25). At 60 calls by your count, the common Ceiling block, with `subagents/fix-state-<k>.md`.

**Return** into `subagents/fix-report.md`, or the next report the main thread names (`-2`, `-3`) (the common Return block), and:
- the regression test's red and green, and each commit SHA from git;
- related checks: counts, and each failure with whether the baseline holds it;
- after a review round: per finding, fixed with its commit, or why not; a changed regression test's red at the base again;
- after the final verification: `G4: pass` or `G4: fail` over the items you ran (the QA layer is the main thread's dispatch, not yours), the HEAD from git, and each item that is not green;
- fix branch, tree path and HEAD from git, for `repos.<key>.fix_branch`.
