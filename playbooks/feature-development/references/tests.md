# Tests phase

Read when: the owner gives the ok at G-VALIDATE. Run all of it without asking, except where it says ask now. Outputs go to `evidence/`, named with the repository and the SHA from `git rev-parse --short=12 HEAD`.

The specs are written here, after the code and its review, so they have **no red run**. To keep them honest, each one asserts what only this change shows: a page that merely loads, or a status code alone, proves nothing.

## 1. Unit and integration

`test_cmd` over the projects the diff touches, to a file. Read the summary and the failures.

## 2. E2e

Hand this to one test subagent ([R-AGT-01], [R-AGT-02]), so writing specs and chasing failures stay out of the main thread. Save the brief to `subagents/tests-brief.md` and its answer to `subagents/tests.txt`. It asks nothing and returns gaps; a gap that blocks is asked now, by you.

```text
Goal: prove each acceptance criterion of {ticket key} end to end at {repo}@{sha12}. Edit only spec files and the helpers they need; report any product defect, never fix it.

Inputs: {run}/sheets/plan.md (the criteria and how each is tested), the worktree {path}, how the stack starts: {from the map}.

Every server you start is recorded in the command that starts it, and again in the one that stops it: start it in the background, `P=$!`, then `node "$EOS_CORE/tools/run-state/ledger.mjs" append {run} --batch - <<EOF`, unquoted so the pid expands, then `process {"command":"<the command>","event":"started","pid":$P}`, then `EOF`; on stopping, the same line with `"event":"stopped"`.

- Backend: start the real API from this worktree, never mocks. Exercise each criterion's endpoint over HTTP, keeping the script and output in {run}/evidence/, then run the repository's whole API test suite against it.
- UI: write Playwright specs in {folder}, one per flow, reaching the exact state each criterion names (a loading state needs a held request, an error needs a forced one). Read the page by its text snapshot before any screenshot ([R-CTX-01]).
- Design items, only when the plan lists them: one screenshot at the frame's width per screen, kept in {run}/evidence/, and say which items are present, in order, with the drawn copy.
- A flow that has both runs both.

One pass, every spec in one command, headless, with a reporter that prints each test's name and failure (`--reporter=list`). A failure: read it and say whether it is the product, the spec or the environment. Repeat only that spec, in one command (`--repeat-each=3`), to tell a flaky result from a real one; an intermittent pass does not count as proved. One attempt to fix the environment with a named change; still down is a gap, never "not verified".

Stop every server by PID before you return. Return at most 15 lines: per criterion, the method, the result and its file; the specs added; the defects; the gaps.
```

Commit the specs, unless the folder is git-ignored or the team's conventions forbid it: then copy them with their output to `evidence/` and say so on the ship sheet.

## 3. The full suite once

After every server has stopped, never alongside a dev server or e2e run on this machine: the saturated machine fails them. Start `full_suite` once, detached from the session and hidden ([R-OPS-03]), its exact command recorded, its PID in a `process` line, output to `evidence/suite-<repo>-<sha12>.txt`. While it runs, render the ship bodies, then wait for it in this turn with Monitor.

A failure: rerun only the failed test files at the base SHA in a temporary detached worktree. Failing there too: not yours, report it, never fix or skip it. Not failing there: it is this change's, so fix it.

## 4. A fix in this phase

Make the smallest fix, with a failing test first for a logic defect ([R-TEST-01]). Then rerun only what it can reach: the related tests and the spec or suite file that failed. After the last fix that changed product code, if the suite already ran, run `full_suite` once more as in section 3, so its result is true of what ships; a fix to a spec alone does not need it.

It goes back to review only when it touches auth, permissions or data writes, or exceeds 150 changed lines outside tests: one round over the fix diff, counted in the 3; none left, or a Critical or High in it: ask now. Nothing else returns to review, and the phase does not restart.

The same failure twice, or a defect the fix would have to go outside the plan for: ask now ([R-TEST-03]).

## 5. Close the phase

Write `verification/ac-matrix.md`: one row per AC, with the method, the result, the output file and the HEAD it ran at. A row proved at an earlier commit stands only when the diff since cannot reach it, and it says why. Append `gate {"id":"G3.4","result":"pass","evidence":"verification/ac-matrix.md","next":"ship","summary":"<n>/<n> ACs proved; full suite clean"}`. A row still unmet is `fail`: ask now, with the options to fix it, waive it as probable, or stop.
