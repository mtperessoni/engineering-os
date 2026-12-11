# Reproduction

Read when you plan the first attempt or dispatch the reproducer, and again when an attempt is not red; the final verification reruns the test as §6 says. The goal is one test that shows the ticket's symptom at the base, runs exactly as the team's own command runs it, and becomes the regression test the fix turns green. Where the test lives before and after the go-ahead is `shared/workspace.md` §2b; this file holds how to run the reproducer, how to choose the method and how to judge the red.

## 0. The reproducer, the judge and G1

- **Who runs it.** By default the main thread owns the pre-flight (`references/intake.md` §4) and one `eos-executor` ([R-AGT-03]) writes the context map, the test and `evidence/G1.md`, because the reproduction loop reads the most output of the run and every line of it in the main thread would be read again on every later call (EFF-22). It is dispatched only after G-PRE passes for the method it runs first, with the brief rendered from `assets/investigate-brief.md` (`shared/subagents.md` §4d), which cites the probe, the identities and the test data of `evidence/E-S8-preflight.md` as settled inputs. Append the dispatch `step` line (`agent`, `brief: subagents/investigate-brief.md`, `report`, with `--map <environment.md>`) before the dispatch: `ledger.mjs` runs `checks.mjs brief` inside it and reports, as a warning on that line, a brief line that adds a cause, assertion or ban the map lacks (D13); remove it before dispatching, and the review and the fidelity judge check it. When the `workspace` binding is a skill or has an `after:` skill, the main thread makes the detached tree first and the brief names it; with a Vault kit, it opens the run's kit worktree first (`shared/workspace.md` §2b).
- **Context map** (the reproducer, first) in `work/context-map.md`: the symptom's path only, from its entry (screen, endpoint, job) to the data, each component with its path and repository, and the layers it crosses. No candidate causes. Look up the project's knowledge for the area (`shared/knowledge.md`).
- **The test**: the detached tree at `origin/<pr_base>` through the `workspace` binding (or the session's own tree when `shared/workspace.md` §2a step 0 says `reuse`), written in the bound `repro` folder and run with the bound command at the base, by the method of §2; it fails for the reported reason (§4). Copy the test and its runner output to `evidence/repro/`. An input copied from the ticket's own capture is recorded as such in `evidence/G1.md` and on the sheet (`diagnosis.md` §3). The record is `evidence/G1.md` (`evidence-records.md` §1), its Coverage table included.
- **On its return** the main thread: asks a missing or rejected credential or identity at once as a G-PRE item, then continues the subagent with the answer; runs a query the subagent's tools cannot make (a log source behind a connector) into `evidence/` and continues it; reads the report only (its Return holds the G1 status, k/N, the failing assertion and the attempt count; `evidence/G1.md` and `attempts.md` are read only when a sheet quotes them); then appends the subagent's lines with the dispatch fields, each tree it made as `made: this run`, in one `--batch` call. A `ceiling` report, or one with no closing `report: done`, follows `shared/subagents.md`; but when a `ceiling` report comes while G1 is not red and its attempts count is 1 or more, or after two `ceiling` reports in a row with no attempt, G1 fails to the no-reproduction sheet instead of a further reproducer, because a successor would repeat the attempts before the owner has seen why the first could not reproduce (plan 072).
- **Fidelity judge** (on a red record, before the gate line): one read-only `eos-reviewer` from `assets/fidelity-judge-brief.md`, its return in `subagents/fidelity-judge.md`: one line per `STEP` and `OBS`, and two verdicts, `reason` (the red fails for the reported reason) and `independent input`. A `no` or `unclear` on `reason` fails G1 back to the test or to the no-reproduction sheet; a `no` on `independent input` keeps the attribution `probable`. Each line `not performed` or `unclear` is asked to the owner at once in one fidelity question (sheet `fidelity`, hyper too), opening with item 0, the owner's own criterion: does the red run show the same error text and stack (and screen, for a UI symptom) as the ticket; a yes answers each item it covers with A (the spec performs it), a no with B (rewrite the spec). `checks.mjs g1` prints each line not cleared as a `note:`.
- **The diagnosis** is a new dispatch (`diagnosis.md` §0), never a continuation of the reproducer.

`G1 · evidence · pass: evidence/G1.md has every field filled, status red (k/N, the reported reason), the test in evidence/repro/; checks.mjs g1 <run> exits 0 (ledger.mjs refuses the pass otherwise); each judge line performed or answered by the owner · on fail: a fidelity gap or an unanswered judge line is asked at once, hyper too; not run or not reproduced after the inputs were confirmed (§5) goes to the no-reproduction sheet; a broken test is fixed and rerun while each attempt progresses and under the ceiling (§4); the same failure twice after a named change is X-REPEAT · record: E-G1`

**No reproduction** (G1 fails): the go-ahead's no-reproduction form, `sheets/repro.md` from `assets/repro-sheet.md`: the written test, why each method did not run or did not show the symptom, and the cheapest next check, from the reproducer's report, so an unblocked run can execute it at once. Its "No tracked file changed" line is the footing snapshot (`E-S5-<n>`). Before printing, the reproduction tests leave the tree as `shared/workspace.md` §2a step 0 says for a new branch (copied to `evidence/repro/`, then deleted until `status --porcelain --ignored` prints nothing; `E-S11-1`); the detached tree stays, and "unblock" reuses it. A) **unblock** returns to the pre-flight or the test with what the owner provided; B) **static diagnosis**, a deviation taken knowingly: the diagnosis runs with every cause `probable`, and that label stays on every sheet until the regression test fails as predicted; C) **stop** goes to Finish with outcome `partial`. Without the owner's own answer here, `ledger.mjs` refuses a G2 pass.

`G-REPRO · human · pass: item 1 answered · on fail: the run waits · record: E-G-REPRO, the gate line, citing sheets/repro.md and the answer lines`

## 1. Where it runs

- In a detached tree at `origin/<pr_base>` (`shared/workspace.md` §2a), so the owner's main checkout and other subjects' trees stay untouched.
- In the bound `repro` folder of that repository, run with the bound command (`repro.cmd`, else the runner of `e2e` or `test_cmd`). Without a `repro` binding: inside the repository's own test roots, next to the code it exercises. Not with ad-hoc roots or a config pointing into `<run>`, because a test that runs differently from the team's command proves nothing about the team's setup, and a runner started outside the repository often cannot resolve its modules.
- Check `git check-ignore -q <test>`: in a tracked folder the test stays untracked until the go-ahead (`shared/workspace.md` §2b).
- Against the local stack started from the detached tree, or the deployed test environment `environment.md` names. Production only read-only and only where the map allows it.
- **Data**: the run may create test data on the test environment and change the data it created, each record named with the run's subject in a name field and listed in `evidence/E-S8-preflight.md` and `evidence/G1.md`. Existing data the ticket does not name stays untouched. Settings, roles, feature flags, tenant configuration and irreversible writes are a safety net ([R-SAFE-01]): each needs the owner's yes.
- Every server or browser started gets a `process` ledger line and is stopped by its PID or task id when its work ends ([R-OPS-01]).

## 2. Choosing the method

Take the first row that fits. When its method cannot run here, take the next method in the order of the table (e2e in the UI, then the scripted API e2e), and say on the record why each earlier one did not run.

| Symptom | Method | What the test asserts |
|---|---|---|
| Visible in the UI, and the stack can run with the data the symptom needs | **e2e**: the reporter's steps in the browser runner | the expected behaviour on screen |
| An API error or a failure path handled wrong (5xx, timeout, malformed or empty body) that the ticket reports as a precondition (a `PRE` item) | **forced API failure**, by stack (§3) | the expected handling (an error state, a retry, a status code) |
| An API that answers wrong (status, body, side effect) | **scripted call** against the running API with a bound identity, or a test at the service entry point | the expected status and body |
| Crosses layers, owner of the change unknown | **e2e at the outermost layer** that shows it, with the network traffic captured | the expected behaviour; the capture feeds the diagnosis |
| Authorization (one role sees or does too much) | a test of the permission resolver with an identity that lacks the permission; a live probe with two identities only where the environment map enables it | the denial |
| Visual regression after a known change | the same screen rendered at the change's parent and at the change, each in its own detached tree | parity with the parent or the linked frame |
| Intermittent | any of the above, by default up to 5 runs, so the base gets a fair chance to show it without the loop running on | as above; record k/N; no red in 5 is not reproduced. A failure expected rarer than 1 in 5 is not hunted by more runs: the run stops at the no-reproduction sheet with two options, more runs (with their count and minutes) or a test that forces the condition (§3, §6), and the owner chooses, because a hunt by reloads cost about half of an audited run (plan 083) |

**Data and access.** The record each `PRE` names is found or created at the pre-flight, before the test is written. When the run cannot create it, or its identity lacks the ticket's tenant or role, that is a pre-flight question, and no other tenant, role, record or interception takes its place, because the test must perform the ticket as written (plan 056).

**The reporter's steps, not a shortcut.** When the ticket reports steps in the UI, the test performs them on the environment of §1. A shortcut (opening the end screen by URL or query parameters, another app build, a local app in place of the reported environment) is used only with an owner answer, and `evidence/G1.md` names it, because a shortcut skips the steps where the defect may sit (plan 083).

### 2a. Exploring

When the symptom shows in the UI, explore live before writing the test, as `shared/browser-testing.md` §2 says; the tool runs headless ([R-OPS-03]), so a headless run explores too. The test is then written once, against selectors and steps already seen, instead of being debugged blind through the runner.
- **Goal, and nothing more**: reach the screen the ticket names, see the symptom, learn the selectors and the steps, and capture the requests the screen makes. It names no cause.
- **Same rules as the test**: the stack or environment of §1, identities from env vars (§7), data as §1 allows.
- **Record** in `evidence/repro/exploration.md`, a few lines: the path taken, the selectors, the symptom as seen, each captured request as method, path pattern and body shape (contract §4a). A captured request is a capture of this run: it is an independent check for the attribution (`diagnosis.md` §3).
- **Not the reproduction** (`shared/browser-testing.md` §2, Exploring proves nothing): only the test, run with the bound command, passes G1.
- **Then the test**: written as soon as the path to the symptom is known, run red on its assertion; from then on iterate through the runner, its output to a file, reading only the failure. A path that cannot be reached is recorded, and the next method of §2 is tried. After the fix, verification reruns that test (`shared/browser-testing.md` §5, Reproduction).

## 3. Forcing an API failure

A forced condition passes G1 only when the ticket reports it as a precondition, a `PRE` item ("when the API answers 503"), and the record names that item; any other forced condition serves the diagnosis, never G1. Force the failure at the boundary the defect sits behind, with what the repository already has; the app's own code stays untouched, because a change to it before the go-ahead is a tracked edit and would also make the test prove the injection instead of the defect.

| Stack | How the failure is forced |
|---|---|
| A browser runner is bound or present | route interception in the spec, answering with the status and body shape of the report |
| No browser runner; the client code is testable | the repository's existing HTTP mock or fetch stub, in a test of the component, hook or service that consumes the response |
| Server side | the repository's own fault switch (an env flag the app reads, a fake of the downstream in its integration tests), or a scripted call that triggers the failing path |
| Only a deployed API is reachable | a scripted call with the identity from an env var; data as §1 allows |

The record states the forced condition and the `PRE` it forces ("given `GET /loans` answers 500 (PRE-2)"). The reproduction is `confirmed` for "given that condition, the symptom shows"; that the real system produces the condition stays `probable` until a capture of this run shows it. An input copied from the ticket's own capture of the suspected cause makes the reproduction circular for the attribution (`diagnosis.md` §3).

### 3a. Where a test that is not e2e lives

The `repro` folder is often an e2e folder (its runner picks up browser specs only). Where a forced-condition test that is not e2e (a unit or integration test with a mocked client or a stubbed downstream) sits, and how it is promoted after the go-ahead, is `shared/workspace.md` §2b. `git status --porcelain` lists it as `??` while it is untracked, and `evidence/G1.md` says where it sits and why.

## 4. Red for the reported reason

- **A reproduction**: the test fails on the assertion of the expected behaviour, and the actual value matches what the ticket reports (the wrong count, the missing element, the wrong status).
- **Read the reason from the runner's own output.** Run through the token proxy's passthrough ([R-TOOL-01]) with a reporter that prints each test's name and its failure message (a list or verbose reporter), into the output file `evidence/repro/` keeps. A compacted or summary-only output hides which assertion failed, and the gate cannot tell a reproduction from a broken test.
- **A broken test**, not a reproduction: a failure on a selector, a login form the test cannot drive, a timeout before the symptom's step, a compile or import error, or an unrelated 5xx. Fix the test and rerun.
- **A credential the app rejects** is not a broken test, because no attempt fixes it: the login step itself, with a fresh session and the value from the env var, answers 401, 403 or an invalid-credentials message. Stop at the first one: it is a new G-PRE item before the go-ahead and `X-BLOCKED` after it ([R-ASK-01]). A 401 or 403 after the login is not this: it may be the reported symptom, or a spec missing a header.
- **Iterate while it progresses, under the ceiling below** (this replaces the one-retry limit of `shared/exceptions.md` §3, for this loop). Each attempt gets one line in `evidence/repro/attempts.md`: the change made, then the failure signature (the step it stopped at and the first line of the failure message). An attempt makes progress when its signature differs from the last one or it stops at a later step. The same signature twice in a row after a named change is stuck: `X-REPEAT` ([R-TEST-03]), with the attempts file as evidence. A missing input found here (a credential, a role) is not a test problem: stop iterating; a credential or identity becomes a new G-PRE item, any other input a default (`intake.md` §4). The budget stop of contract §6a still holds.
- **Ceiling per method**: by default 5 attempts or 15 minutes (the stack's start not counted) without a red for the reported reason, even while each attempt progresses, because blind attempts cost audited runs most of their time (EFF-26); a run that departs from it says why in the attempts file. Then stop writing blind: explore (§2a) if that has not run, else take the next method of §2; its line in the attempts file says so. A second method past its ceiling stops the loop, as does running out of methods: `evidence/G1.md` records `not run` and G1 fails to the no-reproduction sheet, where the owner decides ([R-ASK-01]). Each attempt reads the runner's text output first; a screenshot only when that does not name the failure.
- **Green at the base**: the symptom did not appear. Go to §5 before calling it not reproduced.
- When the symptom cannot run here at all, the test is still written to the last method tried, its form complete, so that "unblock" only has to run it. Record `not run` with the reason of each method.

## 5. Before saying "not reproduced"

Every input that was a default (identity, role, tenant, flag state, build, data) is confirmed from the ticket, the map or the owner's earlier answers, and the test is rerun once with the confirmed values. A guessed role that hides the defect is the commonest false "cannot reproduce". Still green after two methods with a healthy environment (a default: the second method rules out the first one's blind spot, and a third rarely shows what two missed): record `not reproduced` with the methods and the limits, and go to the no-reproduction sheet.

## 6. N for the final rerun

N = max(3, the k of the reproduction). The final verification runs the promoted regression test, headless, at HEAD (a local build of the fix when the environment cannot deploy it), with the same bound command. N of N must pass; one failure is a failed rerun, not noise.

**An intermittent bug** (red k of N at the base, k < N) keeps this default; the run may propose a higher N on go-ahead item 4, with its reason, for example enough runs that a red would be expected at least once if the bug were still there, or a test that forces the race so it fails every time at the base (plan 076).

## 7. Identities, credentials and media

- Identities by env-var name only: no value goes into a file, `state.yaml`, the ledger, a test or a log, because a written secret outlives the run. Prose only, apart from the ledger: `ledger.mjs append` refuses a credential-shaped value (run contract §4, Redaction).
- A credential the owner pastes in chat: say once that it belongs in an env var, use it only in the process environment of this run, and write nothing of it.
- A login the ticket gives in its text (the pre-flight's identity order, `references/intake.md` §4):
  - Add it as an identity the way the map names them: a kit's `<login>@<tenant>`, with its own env-var names, in the map and in the kit's identities file (`<kit>/docs/login-and-identities.md`), because the kit signs in only an identity it lists. This is the one exception to `shared/ac-verify.md` §2, Bound kit (a missing identity is otherwise the report's gap); the run's report names the addition for the Kit retro.
  - The main thread signs it in once, at the readiness probe (`shared/ac-verify.md` §2), with the values set only in that command's process environment. The command and every record of it carry the env-var names only, no value inline: set the vars in the same shell call, before the command a record cites.
  - The pre-flight record and the brief's identities mark it `saved login only`: its env vars are unset by design, and an unset var of such an identity is not `missing` and not a gap. The saved login it leaves is what the browser tool, the specs and every subagent use.
  - No value is typed into the browser, written to a file, the ledger, a test or a log, printed, or passed to a subagent. The ticket is still flagged to the owner as holding a secret (run contract §4a, Secrets).
  - A saved login that expires mid-run is not the rejected credential of §4: the subagent returns `login expired` with no G-PRE item, and the main thread signs in again the same way and continues the subagent. Only a sign-in the app refuses with the ticket's values is §4's rejected credential.
- Screenshots, traces and video stay in the git-ignored repro folder of the tree, not in the Vault; `evidence/repro/` gets the test and its text output. Each upload to the ticket or the PR is its own item on the ship sheet (item 4.{n}), its local file deleted as `shared/outward.md` §5 item 4 says.
