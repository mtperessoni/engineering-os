# Tests phase

Read when: the tests start, after the review and the validation answer when one was asked, or QA's spec writing starts beside the review as `SKILL.md` P4 allows. It produces the evidence the Done when of `SKILL.md` names, at the HEAD that ships, and ends with G3.4. Run it without asking, except where a stop of `SKILL.md` applies. Raw output goes to `<tmp>/eos/<run name>/` (contract §4b).

This phase applies the tests contract of `{skill}/shared/qa.md` (the goal and B1 to B7, each with its reason): the first batch (§3), the fix cycles (§4) and the final batch (§3) are how this playbook meets it.

The specs are written here, after the code, and beside or after its review as `SKILL.md` P4 says, so they have **no red run** (`$EOS_CORE/docs/standards/working-defaults.md` §8). To keep them honest, each one asserts what only this change shows: a page that merely loads, or a status code alone, proves nothing.

## 1. The criteria's own tests

Build left each criterion's unit and integration test red in `evidence/red-<ac>.txt` and green at its commit. List their paths, one per line, in `work/specs.txt`, for `verify.mjs checks --specs` (§3), so each is stamped at the shipping SHA as its own row.

## 2. QA

Hand this to one QA subagent of type `eos-executor` ([R-AGT-01], [R-AGT-02]), so writing specs, hunting defects and chasing failures stay out of the main thread. Fill `{skill}/shared/qa-brief.md` into `subagents/tests-brief.md`: criteria file `{run}/sheets/plan.md`; proof section this section's **Proof**; the design spec (item 6 of `{run}/work/impact-map.txt`) and `{run}/verification/design-parity.md` for a user-facing change; the stack from the map; **Base**: the run's base tree (`{skill}/shared/workspace.md` §3, made now when there is none, and kept), served on the same port once the subagent's HEAD server is stopped; the writes the plan answered; the specs folder; the e2e kit (item 7 of `{run}/work/impact-map.txt`, or none) as the run's kit worktree (opened now when the run has none, `{skill}/shared/workspace.md` §2b), with the **Touched areas** that `npm run brief -- --from-diff <the run's base>` prints there; **Scope**: the depth the plan answered (`affected flows`, or `open`). Its answer goes to `subagents/tests.txt`. The subagent reads `{skill}/shared/qa.md`: its mission, outcome and limits are the task, and how to test is its own. It asks nothing and returns gaps; a gap that blocks is asked at once, by you, and the answer continues the same subagent.

When it returns, a credential named as missing or rejected comes first: ask at once. A port it names as held: wait for it in the same turn, then continue that subagent; still held after about 20 minutes, ask with the holder's PID, because the machine is shared (EFF-32). A return cut short is handed over as `{skill}/shared/subagents.md` says, with the kit card `work/kit-card.md` when the agent wrote one. Then **After the hunt** of `{skill}/shared/qa.md`, the judge with `{skill}/shared/qa-judge-brief.md`, its answer in `subagents/tests-judge.txt`. A Critical or High the change causes is a fix (§4); every other finding goes on the ship sheet. When it ran beside the review, it is continued after each review fix that lands while it runs or after its return, to recheck the flows that fix touches as §4 says, so what it proved is of the code that ships. In **Verify first** (`references/verify-first.md`), before any plan, there is no fix and no estimate: the base is the PR's merge base, and every judged finding goes to the map and the plan.

**Proof** (what this playbook asks beyond the outcome's item 2):
- Backend: start the real API from this worktree, never mocks. Exercise each criterion's endpoint over HTTP, keeping the script and output in {run}/evidence/, then run the repository's whole API test suite against it, unless a green CI status of this exact commit ran that suite (cited, with its status keys).
- UI: each criterion's flow and each touched flow has its e2e spec in {folder} ([R-TEST-05], `{skill}/shared/browser-testing.md`), reaching the exact state each criterion names (a loading state needs a held request, an error needs a forced one). A failure is read as the product, the spec or the environment. Each spec's path goes, one per line, into `{run}/work/e2e.txt`, which the batches of §3 run.
- Design: when the change shows in a user-facing UI, a parity spec per touched screen on its bound frames, at the states and widths those frames show (the rows `{run}/verification/design-parity.md` lists), each asserting the design spec's values (item 6 of {run}/work/impact-map.txt) against the rendered ones, as `{skill}/shared/design-parity.md` §3 says; its path in that record's row and in `{run}/work/e2e.txt`. The touched areas' regression specs in the final batch guard the rest of the screen (plan 079, decision 4). One capture per frame at its width, kept in {run}/evidence/, serves structure and order. Differences are reported as that file's §4 says.
- No user-facing UI: the touched flows' API or job-level e2e in `{run}/work/e2e.txt`; the design record says `User-facing UI: no`.
- A flow that has both runs both.

Commit the specs, unless the folder is git-ignored or the team's conventions forbid it: then copy them with their output to `evidence/` and say so on the ship sheet.

## 3. The proof at the shipping HEAD

Once the QA subagent has returned and every server it started has stopped, run the first batch per repository, output to a file (B1):

`node "$EOS_CORE/tools/run-state/verify.mjs" checks <run> --mode change --repo <key> --project <project_file> --base-tree <the run's base tree> --specs <run>/work/specs.txt --e2e <run>/work/e2e.txt`

It runs the related tests, the type check, lint, the build and each listed spec as its own row stamped with the SHA it ran at, compares every failure with the baseline and reruns new ones at the base. A fix cycle's rerun (B2) and the final batch at the shipping HEAD (B3) are the same command with the flags `shared/ac-verify.md` §1a gives, `--kit` naming the run's kit worktree. While it runs, render the ship bodies.

The touched modules' tests run in every `verify.mjs checks` call; no full suite for a change inside one module (`$EOS_CORE/docs/standards/working-defaults.md` §8, T-B1). When the owner asks for the full suite, it runs at the same HEAD through `verify.mjs checks --final --full` or `verify.mjs suite <run> --repo <key> --project <project_file> --base-tree <the run's base tree>`, started detached and hidden ([R-OPS-03]) with its `process` line, waited for in this turn, as `shared/workspace.md` §3 item 6 says; its failures outside the baseline rerun at the base by the tool. A `full_suite` bound as a skill or recipe runs through it, and its output reaches the row through `verify.mjs suite record` (that command's usage line), never retyped.

Not yours: a failure that also fails at the base, reported, never fixed or skipped. Yours: one that passes there; fix it (§4).

## 4. A fix in this phase

A fix cycle takes every failure and finding of a batch together (B2). Its fixes to product code go to the build subagent, continued: the smallest fix for each, with a failing test first for a logic defect ([R-TEST-01]), and the related unit and integration tests. Then the QA subagent, continued, restarts the server, so the fixes are served, and rechecks each fixed finding and the flows the fixes touch (`{skill}/shared/qa.md`, After the hunt, item 4); a fix to a spec alone stays with the QA subagent. Then the rerun of §3 (B2); the final batch then runs at the shipping HEAD, after the last fix (the full suite only when the owner asked for it), so "clean" is true of what ships (`SKILL.md` The gate).

Any fix whose diff changes a non-test file goes back to review for that diff only: one round over all of a fix cycle's fixes together, never a round per fix (Done when 3), its `review` line with the new `head`; a spec-only change that clears a flaky flag goes into that round too (`{skill}/shared/qa.md` B2). The phase never takes the review past its round cap (`shared/review-brief.md` §1): with no round left, or a Critical or High in it: ask at once. Nothing else returns to review, and the phase does not restart.

The same failure after a fix is a gap at once ([R-TEST-03]); a failure that changes after each fix, past two fix cycles, or a defect the fix would have to go outside the plan for: ask at once (B4, `X-REPEAT`).

## 5. Close the phase

Write `work/ac-map.txt` as `{skill}/shared/ac-verify.md` §4 shows: one line per `AC-<n>` of `intake.md` and test, naming the test, why it proves the criterion and its method (a `proxy:` note when the flow is a stand-in); then `node "$EOS_CORE/tools/run-state/checks.mjs" ac <run> --write` renders `verification/ac-matrix.md` from it, the verify stamps (each row's Test cell holds the path `verify.mjs` stamped) and the owner's answers, and checks it. A row proved only through another flow than the ticket's own (a proxy screen, a stubbed call) names the proxy and stays open, asked on the ship sheet; a row with only the owner's manual check left is an item there too. Complete `verification/design-parity.md` (`{skill}/shared/design-parity.md` §6) with each row's parity spec, or "not covered" with its reason; each frame's differences are one numbered question on the ship sheet, except a difference between a criterion and the design (`{skill}/shared/design-parity.md` §1).

Then `node "$EOS_CORE/tools/run-state/checks.mjs" proof <run>`, and in the same command the gate (no `evidence` line per criterion: each matrix row is the record, its Evidence cell and every label that cites a criterion say `E-G3.4`, a gate line being citable, run-contract §4): `gate {"id":"G3.4","result":"pass","evidence":"verification/ac-matrix.md","next":"ship","summary":"<n>/<n> ACs at <sha12>; design <rows>; suite clean"}` and `step {"step":"tests","result":"pass","summary":"<n>/<n> ACs, suite clean","next":"ship"}`. A problem the owner must judge (a proxy row, a manual check, a state not covered) goes on the line as `open: "<what, for the ship sheet>"`, as `SKILL.md` The gate allows. Anything else unmet (a criterion with no green test, a Critical or High the change causes still open, a red row) is a `fail`: ask at once, with the options to fix it, to carry it to the ship sheet as open, or to stop.
