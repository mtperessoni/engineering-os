# AC-V: proving each acceptance item at HEAD

Read when: the run picks a proof method for its acceptance items (the go-ahead sheet, or ticket-tester's test plan), or reaches its first AC verification (bug-resolution, ticket-tester). This is the one method and matrix format.

AC-V takes the approved acceptance items (bug-resolution: the ticket's expected behaviour plus the go-ahead's rows), the HEAD SHA of each repository and `<run>`, and writes `verification/ac-matrix.md`.

## 1. Proof methods

Choose the method when the item is written, not at verification: the go-ahead sheet shows each item with its method beside it, so the owner judges the proof without opening another file.

| Method | Proves | Supports at most |
|---|---|---|
| `unit` | One function or component, with fakes | confirmed |
| `integration` | Several parts together, one repository, no browser | confirmed |
| `e2e` | The behaviour in the running app, through a browser or the public API | confirmed |
| `regression N/N` | Bug only: the reproduction of G1, promoted to the regression test (run-contract §2b); red at the base for the reported reason, green in N of N headless runs at HEAD | confirmed |
| `capture` | A screenshot or recording at a stated viewport, compared side by side with a frame (design parity) | confirmed for what it shows; deviations need an answer |
| `measurement` | A number against a threshold (time, size, count) | confirmed |
| `read` | Code reading only | probable, never more |

### 1a. e2e first for what the UI shows

A criterion a user can observe in the UI is proved where the user sees it, because a unit test can pass while the screen still shows the old behaviour.
- **Method**: every UI-observable item gets `e2e` (a unit or integration test may be added beside it); items not observable in the UI keep `unit` or `integration`. A weaker method for a UI-observable item is a deviation on the sheet, with its reason.
- **Red first**: the spec is written before the change and run at the base, where it must fail on the assertion for the missing behaviour, not on a selector, a login or the environment. The go-ahead sheet shows each item's method and spec path. The red run is recorded where the spec is written (run-contract §2b): a bug's reproduction at G1, before the go-ahead. A spec that passes at the base proves nothing about the change: rewrite it, or record that the behaviour already exists as a fact for the sheet.
- **Green last**: after the change and its review, the spec passes in N of N headless runs at HEAD (N at least 3; a bug uses its reproduction's N).
- **No UI runner bound** (run-contract §2b): say so on the sheet as a default, "proof: unit + manual check"; never drop to unit silently. At AC-V such an item gets status `probable: manual check pending` once its unit test is green at HEAD, and its Note says what the owner checks (screen, steps, identity by env-var name, expected result). The owner's check is asked on the ship sheet (§4), because only the owner can make it and the run must not wait for it before then.
- **Bug variant**: AC-1, the ticket's expected behaviour, is proved by the reproduction turned regression test (`regression N/N`); AC-r rows prove the adjacent flows the fix touches, with `e2e` when they are UI-observable.

## 2. Before the first item

- **The stack serves HEAD.** Run the local stack from the worktree at HEAD, as the project's environment map says, and record the SHA it serves (a version endpoint, a build stamp, or `git rev-parse HEAD` of the tree it started from). A browser run against a server started from another tree proves nothing about this change. Every server started gets a `process` line, and is stopped by PID or task id when AC-V ends ([R-OPS-01]).
- **One health probe**: the environment map's probe, or a page load and one login. A failure is `X-ENV` (`shared/exceptions.md`), not a failing item. A rejected login is `X-BLOCKED`.
- **Identities** come from env-var names; a missing variable is `X-BLOCKED`, never a typed value.
- **E2e harness**, in feature-development Tests §2 and bug-resolution step 20 only (ticket-tester needs a base stack and N runs per row). The worst runs logged in per command and ran 45 commands over budget.
  - **One server per run**: the stack started once serves every spec, rerun and ceiling hand-over (its PID and URL handed on), restarted only when a code change must be served.
  - **One login per run**: the probe's login saves its session state in `<tmp>/eos/<run>/`, never the run; every spec and rerun reuses it, logging in again only when it expires.
  - **Run budget**: An invocation is one runner command, counted from the first AC verification; at most 4 plus 2 per flow (one user path). Discovery specs and `--repeat-each` runs count; the final all-green run does not (bug: §1a's N of N; feature: the last all-spec pass). A hand-over's state file carries the count. Past it, the subagent returns a gap and the main thread asks the owner, so no item turns `probable` silently.

## 3. Running the proofs

- **Order**: unit items first, then integration, then e2e and regression runs, then captures. An item proven by an existing test runs that test with `test_cmd` at HEAD.
- **Browser runs**: the first run of a new spec may be headed, to check it drives the right screen; reruns are headless unless the owner asked to watch. Where a spec lives before and after the go-ahead is run-contract §2b; at verification it is the promoted, tracked test at HEAD.
- **Proxy flows**: an item proved only through another flow than the one the ticket describes (another screen, a stubbed call) is `probable`, its row naming the proxy and what would confirm it; it is never closed as `confirmed`.
- **Intermittent results**: rerun up to 5 times and record k/N. An item that passes only sometimes is not `confirmed`; it goes back to the fix step with the failing runs as evidence.
- **Team skill** (`ac_verify` bound): prepare the inputs its adapter names, invoke it, and map its verdicts with the adapter's table. A verdict reached by reading code is `probable`; the item becomes `confirmed` only through a check this run executed at HEAD.

## 4. The matrix

```markdown
# AC matrix: <subject> at <repo>@<HEAD short SHA>[, <repo>@<short SHA>]
Last review round read: <short SHA> (review <N>/5). Same as HEAD: <yes | no: <the playbook's rule that lets the commits since go unreviewed>; none applies: the gate fails>   (final verification only)

| ID | Expected | Method | Evidence | Status | D-rows | Note |
|---|---|---|---|---|---|---|
| AC-1 | <the ticket's expected behaviour> | regression 5/5 (red at base: E-G1) | E-AC-1 (evidence/ac-1-regression.txt) | confirmed | | |
| AC-2 | <criterion> | unit + e2e (red at base: E-AC-2-base) | E-AC-2 (evidence/ac-2-unit.txt, evidence/ac-2-e2e.zip) | confirmed | D-1, D-2 | |
| AC-r1 | <adjacent flow the change touches> | e2e | E-AC-r1 (evidence/ac-r1.txt) | confirmed | | |
| AC-p | <parity with the linked frame> | capture | E-AC-p (evidence/ac-p.png) | confirmed | D-5 | |
| AC-3 | <criterion, no UI runner bound> | unit + manual check (default, go-ahead item 4) | E-AC-3 (evidence/ac-3-unit.txt) | probable: manual check pending | | <what the owner checks> |
| D-4 | <design row> | none | answer item 5 (B) | deviation | D-4 | <what differs> |

AC: 4/5 confirmed, 1 probable: manual check pending. Parity: 5/6 by rows, 1 by deviation.
```

- IDs: `AC-n` the ticket's or the approved items; `AC-n.k` a case derived from a business rule of `AC-n` (ticket-tester: a boundary, an invalid input, a role without the right); `AC-r<n>` an adjacent flow (regression); `AC-p` design parity, only when a frame is linked; `D-<n>` a design row.
- **The row's test reaches the state it names**: a row for a transient state (loading, an error, an empty list) cites a test that holds the app in that state and asserts it there (a delayed or forced response), never one that only renders the final state.
- **A retest row** (a proof that the defect is gone, posted or shown as the proof) states "without the fix: <result>" and "with the fix: <result>"; equal or empty values make the row `probable`.
- **Met** means `confirmed` at the current HEAD. Each row also gets an `evidence` ledger line with its ID, claim, status, artifact and `kind`.
- **Manual check pending** counts as met at the final-verification gate (bug G4) only when the go-ahead approved the "unit + manual check" default for that row and its unit test is green at HEAD, or when that playbook's verification step sends the row there. The ship sheet then carries one item per such row; the owner's answer is recorded as an `answer` line, and an A adds an `evidence` line (kind `check`, artifact the answer) that turns the row `confirmed`. A B (the check fails) is an unmet row: back to the fix step under the playbook's loop. Until answered, every sheet and report counts these rows apart from the confirmed ones.
- A HEAD that moves after a row was proven makes that row stale: rerun it, or only the touched rows when the diff since the proof clearly cannot reach the others (say which).

## 5. When the AC gate fails twice

That is `X-REPEAT` (`shared/exceptions.md`): stop fixing and offer Waive, Defer, Re-plan or Stop, with both attempts as evidence.
