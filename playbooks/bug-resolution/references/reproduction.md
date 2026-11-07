# Reproduction (steps 9 and 20)

Read when: step 9 starts, and again at step 20 for the rerun (§6). The goal is one test that shows the ticket's symptom at the base, runs exactly as the team's own command runs it, and becomes the regression test the fix turns green. Where the test lives before and after the go-ahead is contract §2b; this file holds how to choose and judge it.

## 1. Where it runs

- In a detached tree at `origin/<pr_base>` (contract §2a), never in the owner's main checkout or another subject's tree.
- In the bound `repro` folder of that repository, run with the bound command (`repro.cmd`, else the runner of `e2e` or `test_cmd`). Without a `repro` binding: inside the repository's own test roots, next to the code it exercises. Never with ad-hoc roots or a config pointing into `<run>`: a test that runs differently from the team's command proves nothing about the team's setup, and a runner started outside the repository often cannot resolve its modules.
- Check `git check-ignore -q <test>`. In a tracked folder the test stays untracked and is never added before the go-ahead.
- Against the local stack started from the detached tree, or the deployed test environment `environment.md` names. Production only read-only and only where the map allows it.
- Every server or browser started gets a `process` ledger line and is stopped by its PID or task id when the step ends ([R-OPS-01]).

## 2. Choosing the method

Take the first row that fits. When its method cannot run here, take the next method of the O1 order (e2e, then a forced API failure, then a scripted call), and say on the record why each earlier one did not run.

| Symptom | Method | What the test asserts |
|---|---|---|
| Visible in the UI, and the stack can run with the data the symptom needs | **e2e**: the reporter's steps in the browser runner | the expected behaviour on screen |
| Visible in the UI, but the live data cannot be reached (no login, environment down, data writes not allowed) | **e2e with interception**: the runner serves the response the ticket or a capture shows | the expected behaviour on screen, given that response |
| An API error or a failure path handled wrong (5xx, timeout, malformed or empty body) | **forced API failure**, by stack (§3) | the expected handling (an error state, a retry, a status code) |
| An API that answers wrong (status, body, side effect) | **scripted call** against the running API with a bound identity, or a test at the service entry point | the expected status and body |
| Crosses layers, owner of the change unknown | **e2e at the outermost layer** that shows it, with the network traffic captured | the expected behaviour; the capture feeds P2 |
| Authorization (one role sees or does too much) | a test of the permission resolver with an identity that lacks the permission; a live probe with two identities only where the environment map enables it | the denial |
| Visual regression after a known change | the same screen rendered at the change's parent and at the change, each in its own detached tree | parity with the parent or the linked frame |
| Intermittent | any of the above, up to 5 runs | as above; record k/N, below 1 of 5 it is not reproduced |

## 3. Forcing an API failure

Force the failure at the boundary the defect sits behind, with what the repository already has; the app's own code stays untouched, because a change to it before the go-ahead is a tracked edit and would also make the test prove the injection instead of the defect.

| Stack | How the failure is forced |
|---|---|
| A browser runner is bound or present | route interception in the spec, answering with the status and body shape of the report |
| No browser runner; the client code is testable | the repository's existing HTTP mock or fetch stub, in a test of the component, hook or service that consumes the response |
| Server side | the repository's own fault switch (an env flag the app reads, a fake of the downstream in its integration tests), or a scripted call that triggers the failing path |
| Only a deployed API is reachable | a scripted call with the identity from an env var; no data writes unless the environment map allows them |

The record states the forced condition ("given `GET /loans` answers 500"). The reproduction is `confirmed` for "given that condition, the symptom shows"; that the real system produces the condition stays `probable` until a capture of this run shows it.

## 4. Red for the reported reason

- **A reproduction**: the test fails on the assertion of the expected behaviour, and the actual value matches what the ticket reports (the wrong count, the missing element, the wrong status).
- **A broken test**, never a reproduction: a failure on a selector, a login, a timeout before the symptom's step, a compile or import error, or an unrelated 5xx. Fix the test and rerun once.
- **Green at the base**: the symptom did not appear. Go to §5 before calling it not reproduced.
- When the symptom cannot run here at all, the test is still written to the last method tried, its form complete, so that "unblock" on the reproduction sheet only has to run it. Record `not run` with the reason of each method.

## 5. Before saying "not reproduced"

Every input that was a default (identity, role, tenant, flag state, build, data) is confirmed from the ticket, the map or the owner's earlier answers, and the test is rerun once with the confirmed values. A guessed role that hides the defect is the commonest false "cannot reproduce". Still green after two methods with a healthy environment: record `not reproduced` with the methods and the limits, and go to the reproduction sheet.

## 6. N for the final rerun

N = max(3, the k of the reproduction). Step 20 runs the promoted regression test, headless, at HEAD (a local build of the fix when the environment cannot deploy it), with the same bound command. N of N must pass; one failure is a failed rerun, not noise.

## 7. Identities, credentials and media

- Identities by env-var name only. A value never goes into a file, `state.yaml`, the ledger, a test or a log.
- A credential the owner pastes in chat: say once that it belongs in an env var, use it only in the process environment of this run, and write nothing of it.
- Screenshots, traces and video stay in the git-ignored repro folder of the tree, never in the Vault; `evidence/repro/` gets the test and its text output. Each upload to the ticket or the PR is its own item on the ship sheet; delete the local file once a read-back confirms the upload.
