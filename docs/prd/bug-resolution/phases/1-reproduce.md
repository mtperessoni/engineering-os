# P1 Reproduce first

> Load this when you change how the bug playbook proves a defect exists: the context map, the environment probe, the choice of reproduction method, what counts as "red for the reported reason", or what happens when nothing can run.

## Purpose

Write one test that fails at the base for the reason the ticket reports, before any cause is named. That test turns every later claim into something checkable, and it becomes the regression test the fix must turn green. Causes are not named in this phase: a test written to confirm a suspected cause tends to test the suspicion, not the symptom.

## In and out

- **In**: `intake.md`, the environment map, the `repro`, `e2e` and `workspace` bindings.
- **Out**: `work/context-map.md` (the symptom's path), the environment probe, the pre-flight record and its answers, the exploration notes, the attempts record, the reproduction test and its red run (copied to `evidence/repro/`), the G1 record; or the reproduction sheet.

## How it runs

```flow
start: Intake and the maps
step: Context map | the symptom's path, no causes yet
check: Environment healthy? | health probe | yes
  no -> note: Record it not run | try the next method locally
check: Any owner input missing? | G-PRE pre-flight | no
  yes -> owner: One pre-flight question | every missing input at once; high-risk defaults too in autonomous mode
step: Explore the screen | browser tool: path, selectors, symptom, traffic; never the proof
step: Choose the method | e2e › forced API failure › scripted call
step: Write and run the test | detached tree at the base, the team's command
check: Red for the reported reason? | G1 | yes
  broken test -> loop: Fix the test and rerun | while each failure differs; the same one twice: X-REPEAT
  not reproduced -> owner: Reproduction sheet | G-REPRO: unblock · static · stop
end: On to P2 Diagnose | the red test is the fixed point
```

## Rules

| ID | Rule | Why | Implemented in |
|---|---|---|---|
| BUG-P1-01 | The context map covers the symptom's path only, from its entry (screen, endpoint, job) to the data, each component with its path, repository and the layers it crosses, and names no candidate cause. | Mapping before guessing keeps the reproduction aimed at the symptom. | `SKILL.md` step 7 |
| BUG-P1-02 | Each environment hint of the ticket is mapped to an entry of the environment map; before a run against a deployed environment its health probe runs, each check recorded with status and time. | A run against a broken environment proves nothing either way (RUN-EXIT-05). | `SKILL.md` step 8 |
| BUG-P1-03 | A failed probe does not end P1: it is recorded `not run`, and the next method that can run locally (a local stack, a forced API failure) is tried. | One down environment should not block a reproduction another method can make. | `SKILL.md` step 8 |
| BUG-P1-04 | The reproduction runs in a detached tree of its own run at `origin/<pr_base>`, in the bound `repro` folder, with the team's own command; never in the owner's checkout, never with ad-hoc roots or a config pointing into the run folder. | A test that runs differently from the team's command proves nothing about the team's setup. | `SKILL.md` step 9; `references/reproduction.md` §1 |
| BUG-P1-05 | The method is chosen in a fixed order: e2e when the symptom shows in the UI; else a forced API failure (network interception, a mocked client response, a scripted call); when a method cannot run, the next one, and the test is written either way. | The outermost layer that shows the symptom is where a user sees it; the order keeps the choice predictable. | `SKILL.md` step 9; `references/reproduction.md` §2 |
| BUG-P1-06 | A failure is forced at the boundary the defect sits behind, with what the repository already has; the app's own code stays untouched. | Changing app code before the go-ahead is a tracked edit, and the test would prove the injection instead of the defect. | `references/reproduction.md` §3 |
| BUG-P1-07 | A forced-condition test that is not e2e lives untracked beside the code under test when the `repro` folder runs browser specs only, and the record says where and why. | It must run under the team's own test command, and still change nothing tracked. | `SKILL.md` step 9; `references/reproduction.md` §3a |
| BUG-P1-08 | The test must fail on the assertion of the expected behaviour, with the actual value the ticket reports. A failure on a selector, a login form the test cannot drive, a timeout before the symptom, an import error or an unrelated 5xx is a broken test: fixed and rerun while each attempt makes progress (a different failure signature, or a later step reached), one line per attempt in the attempts record; the same signature twice in a row after a named change is `X-REPEAT`, and BUG-P1-18 sets the ceiling. This overrides the one-retry limit of RUN-EXIT-03 for this loop. | Only a red for the reported reason reproduces the defect; building a test against a real screen takes several attempts, and only a repeated failure means it is stuck. | `SKILL.md` step 9; `references/reproduction.md` §4 |
| BUG-P1-09 | The red reason is read from the runner's own output, with a reporter that prints each test's name and failure message, written to a file the run keeps. | A summary-only output hides which assertion failed, and the gate could not tell a reproduction from a broken test. | `SKILL.md` step 9; `references/reproduction.md` §4 |
| BUG-P1-10 | When the forced input is copied from the ticket's own capture of the suspected cause, the reproduction is circular for attribution: the sheet says so, and the attribution stays `probable` until an independent check discriminates. | The red then shows how the code reacts to that input, not that the base produces it. | `SKILL.md` step 9; `references/diagnosis.md` §3 |
| BUG-P1-11 | "Not reproduced" is recorded only after every default input (identity, role, tenant, flag, build, data) was confirmed and the test rerun, and after two methods stayed green in a healthy environment. An intermittent symptom runs up to 5 times; below 1 of 5 it is not reproduced. | A guessed role that hides the defect is the commonest false "cannot reproduce". | `references/reproduction.md` §2, §5 |
| BUG-P1-12 | The G1 record has every field filled (method, test, forced condition, steps, environment, build, identity by variable name, defaults, k of N, the failing assertion with expected and actual, a redacted excerpt, status); a field that does not apply says why. | An empty field fails the gate, so a partial record never passes as proof. | `SKILL.md` step 10; `references/evidence-records.md` §1 |
| BUG-P1-13 | When G1 fails, the reproduction sheet shows the written test and why each method did not run or show the symptom; before it is printed, the checkouts are rechecked unchanged, the tests and outputs are kept in the run folder, the test files are deleted from the detached trees, which are kept until the ticket is merged, and every process is stopped. | An unblocked run can execute the test at once in the same tree, and a waiting run leaves nothing running. | `SKILL.md` step 11 |
| BUG-P1-14 | The run never diagnoses past a failed G1 without the owner's answer. Accepting a static diagnosis keeps every cause `probable` on every sheet until the regression test fails as predicted. | A diagnosis without a reproduction is an inference; the owner decides whether that is enough. | `SKILL.md` step 11; Exits |
| BUG-P1-15 | Screenshots, traces and video stay in the git-ignored repro folder of the tree, never in the Vault; the run folder keeps the test and its text output. | Media can hold personal data, and the Vault syncs to a remote. | `references/reproduction.md` §7 |
| BUG-P1-16 | Before any test is written, a pre-flight lists every input only the owner can give (identities by env-var name, checked set or unset, never read; role; tenant; flags; environment and access; a defaulted base; the repository; log access), each known, default or missing, and asks in one numbered question every missing input a method needs and, in autonomous mode, every high-risk default (base, environment, identity or role, tenant, repository). At most 5 items, the first method's first; nothing missing: no question. Later steps never re-ask what it settled; a credential found missing or rejected later is a new item of the same gate (`X-BLOCKED` after the go-ahead), asked at once, because no attempt fixes it. It deliberately overrides "before the go-ahead, take a default" (RUN-LIFE-04) for these inputs. | An autonomous run must not stop halfway for a credential, and a wrong base or role caught after the work costs the whole run. | `SKILL.md` step 8 |
| BUG-P1-18 | Per method, at most 5 attempts or 15 minutes (the stack's start not counted) without a red for the reported reason, even while attempts progress; then explore if that has not run, else the next method, interception first. A second method past its ceiling goes to the reproduction sheet, so the owner is asked. | Two audited runs took nine attempts and 27 and 46 minutes to red, where a good run of a spec takes about 2. | `references/reproduction.md` §4 |
| BUG-P1-19 | Data the symptom needs that one attempt shows is missing or too slow to drive a test goes to interception; no hunt for a record. | The record states the forced condition, and the attribution rule still holds. | `references/reproduction.md` §2 |
| BUG-P1-17 | When the symptom shows in the UI, the run explores first, with a browser tool when one is at hand and opens no window, else with a short discovery spec through the runner; headless is never a reason to skip it: reach the screen, see the symptom, learn the selectors, capture the traffic; one full snapshot per new screen, then targeted lookups, a screenshot only for a visual defect; the test is written as soon as the path is known. Exploration never passes G1; a request it captured is an independent check for the attribution. | A test written against selectors already seen is debugged once, not blind through the runner; snapshots and images are the costly part of a browser session. | `SKILL.md` step 9; `references/reproduction.md` §2a |

## Gates

| Gate | Type | Passes when | On fail | Owner choices |
|---|---|---|---|---|
| G-PRE | human | every item of the pre-flight question answered, or the pre-flight record says nothing was asked | the run waits; an unanswered item blocks only the methods that need it | one item per missing input or high-risk default, each with its recommended value |
| G1 | evidence | the G1 record has every field filled, status red (the test fails at the base for the reported reason, k of N), and the test is in the run folder | not run or not reproduced after the inputs were confirmed: the reproduction sheet; a broken test: fixed and rerun while it progresses and under the ceiling, the same failure twice in a row: `X-REPEAT` | none |
| G-REPRO | human | item 1 of the reproduction sheet is answered | the run waits | A unblock (the run returns to the environment or the test step with what the owner provided) · B accept a static diagnosis (P2 with every cause probable) · C stop (Finish, partial) · item 2, when not reproduced: draft a question to the reporter |
