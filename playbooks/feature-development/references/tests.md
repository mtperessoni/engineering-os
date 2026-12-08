# Tests phase

Read when: G-VALIDATE passes. Run all of it without asking, except where it says ask now. Output summaries go to `evidence/`, named with the repository and the SHA from `git rev-parse --short=12 HEAD`; raw output and browser traces go to `<tmp>/eos/<run name>/`, never into the run.

The specs are written here, after the code and its review, so they have **no red run**. To keep them honest, each one asserts what only this change shows: a page that merely loads, or a status code alone, proves nothing.

## 1. Unit and integration

`test_cmd` over the projects the diff touches, to a file. Read the summary and the failures.

## 2. QA

Hand this to one QA subagent of type `eos-executor` ([R-AGT-03], [R-AGT-01], [R-AGT-02]), so writing specs, hunting defects and chasing failures stay out of the main thread. Fill `{skill}/shared/qa-brief.md` into `subagents/tests-brief.md`: criteria file `{run}/sheets/plan.md`, proof section this section's **Proof**, the design spec (item 6 of `{run}/work/impact-map.txt`) when the ticket links a frame, the stack from the map, **Base**: Build's base worktree (`<main>-<subject>-<run>-base-<sha12>`, made now when there is none, and kept) on the same port once the subagent's HEAD server is stopped, the writes the plan answered, the specs folder, the e2e kit (item 7 of `{run}/work/impact-map.txt`, or none); its answer goes to `subagents/tests.txt`. The subagent reads `{skill}/shared/qa.md`: its mission, outcome and limits are the task, and how to test is its own. It asks nothing and returns gaps; a gap that blocks is asked now, by you, and the answer continues the same subagent.

When it returns, a credential named as missing or rejected comes first: ask now. A port it names as held: wait in the same turn (Monitor on the port, at most 20 minutes), then continue that subagent; still held, ask now with the holder's PID. Then a report that starts with `ceiling`, or has no closing `report: done`, goes to a new subagent with the same brief, the state file when there is one (else the specs and outputs on disk), the kit card `work/kit-card.md` when the agent wrote one, and the next answer file, `tests-2.txt`, as contract §4b says. Then **After the hunt** of `{skill}/shared/qa.md`: the judge with `{skill}/shared/qa-judge-brief.md`, its answer in `subagents/tests-judge.txt`. A Critical or High the change causes is a fix (section 4); every other finding goes on the ship sheet. In **Verify first** (`SKILL.md`, Read step 4), before any plan, there is no fix and no estimate: the base is the PR's merge base, and every judged finding goes to the map and the plan.

**Proof** (what this playbook asks beyond the outcome's item 2):
- Backend: start the real API from this worktree, never mocks. Exercise each criterion's endpoint over HTTP, keeping the script and output in {run}/evidence/, then run the repository's whole API test suite against it, unless a green CI status of this exact commit ran that suite (cited, with its status keys).
- UI: each criterion's flow explored live once in the browser tool, then its Playwright spec written once in {folder} from the code the tool printed (`{skill}/shared/browser-testing.md`), one per criterion's flow, reaching the exact state each criterion names (a loading state needs a held request, an error needs a forced one), read by the page's text snapshot before any screenshot ([R-CTX-01]). One pass, every spec in one command, with a reporter that prints each test's name and failure (`--reporter=list`); a failure is read as the product, the spec or the environment, and only that spec repeats (`--repeat-each=3`) to tell a flaky result from a real one.
- Design: when the ticket links a frame, one capture per frame at its width, kept in {run}/evidence/, and the design spec (item 6 of {run}/work/impact-map.txt) measured and its differences reported as `{skill}/shared/design-parity.md` §3 and §4 say, against the frame image `evidence/frame-<node>.png`.
- A flow that has both runs both.

Commit the specs, unless the folder is git-ignored or the team's conventions forbid it: then copy them with their output to `evidence/` and say so on the ship sheet.

## 3. The full suite once

After every server has stopped, never alongside a dev server or e2e run on this machine: the saturated machine fails them. Start `full_suite` once, detached from the session and hidden ([R-OPS-03]), its exact command recorded, its PID in a `process` line, raw output to `<tmp>/eos/<run name>/` and its summary (command, exit code, counts, failing tests with their message) to `evidence/suite-<repo>-<sha12>.txt`. While it runs, render the ship bodies, then wait for it in this turn with Monitor. A `full_suite` bound as a skill or recipe runs through it, and its summary is read from its own output by `verify.mjs ids test <output file>`, never retyped.

A failure: rerun only the failed test files at the base SHA in the detached worktree of Build (`<main>-<subject>-<run>-base-<sha12>`, made now when there is none, and kept). Failing there too: not yours, report it, never fix or skip it. Not failing there: it is this change's, so fix it.

## 4. A fix in this phase

A fix to product code goes to the build subagent, continued: the smallest fix, with a failing test first for a logic defect ([R-TEST-01]), and its related unit and integration tests. Then the QA subagent, continued, restarts the server, so the fix is served, and reruns the spec that failed and rechecks each fixed finding and the flows the fix touches (`{skill}/shared/qa.md`, After the hunt, item 4); a fix to a spec alone stays with the QA subagent. Rerun only what a fix can reach. After the last fix that changed product code, if the suite already ran, run `full_suite` once more as in section 3, so its result is true of what ships; a spec fix does not need it.

Any fix whose diff changes a non-test file goes back to review for that diff only ([R-REV-01]): one round over the fix diff, counted in the 3; none left, or a Critical or High in it: ask now. A second fix after that round is X-REPEAT. Nothing else returns to review, and the phase does not restart.

The same failure twice, or a defect the fix would have to go outside the plan for: ask now ([R-TEST-03]).

## 5. Close the phase

Write `verification/ac-matrix.md` from the QA outcome's item 2: one row per AC, with the method, the result, the output file and the HEAD it ran at. A row proved at an earlier commit stands only when the diff since cannot reach it, and it says why. A row proved only through another flow than the ticket's own (a proxy screen, a stubbed call) names the proxy and stays open, asked on the ship sheet; each frame's visual differences are one numbered question there too. In the same command, one line per AC and then the gate: `evidence {"id":"AC-<n>","claim":"<the AC, met or not, at HEAD <sha12>>","status":"confirmed|probable","artifact":"<its output file>","kind":"check"}`, then `gate {"id":"G3.4","result":"pass","evidence":"verification/ac-matrix.md","next":"ship","summary":"<n>/<n> ACs proved; full suite clean"}` and `step {"step":"tests","result":"pass","summary":"<n>/<n> ACs, suite clean","next":"ship"}`. A row still unmet, or a Critical or High the change causes still open, is `fail`: ask now, with the options to fix it, waive it as probable, or stop.
