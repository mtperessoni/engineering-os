# Tests phase

Read when: G-VALIDATE passes. Run all of it without asking, except where it says ask now. Output summaries go to `evidence/`, named with the repository and the SHA from `git rev-parse --short=12 HEAD`; raw output and browser traces go to `<tmp>/eos/<run name>/`, never into the run.

The specs are written here, after the code and its review, so they have **no red run**. To keep them honest, each one asserts what only this change shows: a page that merely loads, or a status code alone, proves nothing.

## 1. Unit and integration

`test_cmd` over the projects the diff touches, through `check`, to a file. Read the summary and the failures. Type check, lint and the related tests ran after the last edit of Build: when `check --same <run> --tree -- <command>` shows a passing line on the current tree hash, read it and do not rerun; a command reruns only after the tree hash moved, and the main thread never reruns a build subagent's recorded check (`shared/operational-efficiency.md` §4).

## 2. E2e

Hand this to one test subagent of type `eos-executor` (`general-purpose` where that type is not installed) ([R-AGT-01], [R-AGT-02]), so writing specs and chasing failures stay out of the main thread. It is the run's one e2e subagent per run: every later failure, fix and spec goes to it, continued, never to a new one (EFF-22), and it starts from the login, data and server recipes the map holds (`shared/operational-efficiency.md` §8), so it hunts for none; a recipe it finds missing returns as a gap and goes on the run note as a candidate, never into the Vault ([R-LEARN-01]). Save the brief to `subagents/tests-brief.md` and its answer to `subagents/tests.txt`. It asks nothing and returns gaps; a gap that blocks is asked now, by you, and the answer continues the same subagent.

When it returns, a credential named as missing or rejected comes first: ask now. A port it names as held: wait in the same turn (Monitor on the port, at most 20 minutes), then continue that subagent; still held, ask now with the holder's PID. Then a report that starts with `ceiling`, or has no closing `report: done`, goes to a new subagent with the same brief, the state file when there is one (else the specs and outputs on disk) and the next answer file (`tests-2.txt`): at most 2 hand-overs, then ask now.

```text
Goal: prove each acceptance criterion of {ticket key} end to end at {repo}@{sha12}. Edit only spec files and the helpers they need; report any product defect, never fix it.

Inputs: {run}/sheets/plan.md (the criteria and how each is tested), the worktree {path}, the map {run}/work/impact-map.txt, read before you search (its edit points, selectors, data and identities per AC, how the stack starts), what you find beyond it appended in one shell `>>` with the SHA from `git rev-parse` in that command (selectors, data and server recipes included), and the bullets **One server per run** and **One login per run** in `{skill}/shared/ac-verify.md` §2, read before the first spec.

Raw output and browser traces go to `<tmp>/eos/{run name}/`, never into {run}: a run file holds only the command, commit, exit code, counts and each failure with its message.

Machine-wide services (a `redis` or database container, the main checkout's `node_modules`) are shared with other sessions: start one that is down and name it in your report, never stop, restart, reinstall or delete it, and never remove a worktree. A port another session holds (the one the login allows): return at once with it as a gap, naming the holder's PID; the main session waits for the port, at most 20 minutes, and sends you on.

Each spec sets a timeout of 90 s per test, and the flows run in the order the plan lists them; a discovery spec runs once per screen, never per test. On 2026-11-09 discovery specs at the default 3-minute timeout spent most of an e2e subagent's calls.

Every server you start goes through `proc` (contract §4b), which starts it hidden and writes its `started` line: `node "$EOS_CORE/tools/run-state/proc.mjs" start {run} --lines {run}/subagents/tests-lines.txt -- <the command>`; it prints the pid. Stop it with `proc.mjs stop {run} --pid <pid> --lines ...`, which writes `stopped`. The checks of this step run through `check.mjs` the same way.

- Backend: start the real API from this worktree, never mocks. Exercise each criterion's endpoint over HTTP, keeping the script and output in {run}/evidence/, then run the repository's whole API test suite against it.
- UI: write Playwright specs in {folder}, one per flow, reaching the exact state each criterion names (a loading state needs a held request, an error needs a forced one). Read the page by its text snapshot before any screenshot ([R-CTX-01]). Before a flow's first spec, explore it with a short discovery spec: reach the screen, print its text snapshot and the requests it makes, learn the selectors, then write the spec. Headless is how the browser runs, never a reason to skip this. A discovery spec proves nothing and is not kept.
- Data a flow needs comes from the seeds or this stack's API; when neither gives it, return a gap and never hunt for a record.
- Design: when the ticket links a frame, one capture per frame at its width, kept in {run}/evidence/, and the design spec (item 6 of {run}/work/impact-map.txt) measured and its differences reported as `{skill}/shared/design-parity.md` §3 and §4 say, against the frame image `evidence/frame-<node>.png`.
- A flow that has both runs both.

One pass, every spec in one command, headless, with a reporter that prints each test's name and failure (`--reporter=list`). Write each spec once, from the selectors the discovery spec showed; while iterating run only the affected spec, the others once in that pass. A failure: read it and say whether it is the product, the spec or the environment. Repeat only that spec, in one command (`--repeat-each=3`), to tell a flaky result from a real one. One attempt to fix the environment with a named change; still down is a gap, never "not verified". At most 5 attempts or 15 minutes per spec, the stack's start not counted; past that the spec is a gap with its last failure. The same failure twice after a named change is a gap at once ([R-TEST-03]).

A credential that is missing, or that the login step itself, with a fresh session, rejects: stop and return it at once as a gap, spending no attempts. A 401 or 403 after the login is not this: it may be the defect.

Past about 60 calls, stop at the next safe point, write what is done, what is left and every server still up with its PID to {run}/subagents/tests-state-<k>.md (k from 1), start your report with `ceiling` and return: a new subagent continues from that file.

Stop every server by PID before you return, except one that file hands over. Return at most 15 lines: per criterion, the method, the result and its file; the specs added; the defects; what you appended to the map; the gaps; the last line, exactly `report: done`.
```

Commit the specs, unless the folder is git-ignored or the team's conventions forbid it: then copy them with their output to `evidence/` and say so on the ship sheet.

## 3. The full suite once

After every server has stopped, never alongside a dev server or e2e run on this machine: the saturated machine fails them. Run `full_suite` once, in the background, through `check --background` (`check.mjs <run> --id E-suite-<repo> --background -- <full_suite>`: hidden per [R-OPS-03]; the tool writes the `process` `started` line with the PID now, and when the command ends the `evidence` line (raw output in `<tmp>/eos/<run name>/`, command, exit code, counts and tree, no summary file) and the process's `stopped` line). Never `proc start` and then `check` on the same command: that runs the suite twice. While it runs, render the ship bodies, then wait for its line in this turn with Monitor on `ledger.mjs has <run> --kind evidence --id E-suite-<repo>`.

A failure: rerun only the failed test files at the base SHA in the detached worktree of Build (`<main>-<subject>-<run>-base-<sha12>`, made now when there is none, and kept). Failing there too: not yours, report it, never fix or skip it. Not failing there: it is this change's, so fix it.

## 4. A fix in this phase

A fix to product code goes to the build subagent, continued: the smallest fix, with a failing test first for a logic defect ([R-TEST-01]), and its related unit and integration tests. Then the e2e subagent, continued, restarts the server, so the fix is served, and reruns the spec that failed; a fix to a spec alone stays with the e2e subagent. Rerun only what a fix can reach. After the last fix that changed product code, if the suite already ran, run `full_suite` once more as in section 3, so its result is true of what ships; a spec fix does not need it.

It goes back to review only when it touches auth, permissions or data writes, or exceeds 150 changed lines outside tests: one round over the fix diff, counted in the 3; none left, or a Critical or High in it: ask now. Nothing else returns to review, and the phase does not restart.

The same failure twice, or a defect the fix would have to go outside the plan for: ask now ([R-TEST-03]).

## 5. Close the phase

Write `verification/ac-matrix.md`: one row per AC, with the method, the result, the output file and the HEAD it ran at. A row proved at an earlier commit stands only when the diff since cannot reach it, and it says why. A row proved only through another flow than the ticket's own (a proxy screen, a stubbed call) names the proxy and stays open, asked on the ship sheet; each frame's visual differences are one numbered question there too. In the same command, one line per AC and then the gate: `evidence {"id":"AC-<n>","claim":"<the AC, met or not, at HEAD <sha12>>","status":"confirmed|probable","artifact":"<its output file>","kind":"check"}`, then `gate {"id":"G3.4","result":"pass","evidence":"verification/ac-matrix.md","next":"ship","summary":"<n>/<n> ACs proved; full suite clean"}` and `step {"step":"tests","result":"pass","summary":"<n>/<n> ACs, suite clean","next":"ship"}`. A row still unmet is `fail`: ask now, with the options to fix it, waive it as probable, or stop.
