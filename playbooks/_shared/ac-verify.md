# AC-V: proving each acceptance item at HEAD

Read when: the run reaches its first AC verification (bug-resolution, feature-development). Replaces feature-development `references/ac-verify.md` and the AC matrix of bug-resolution `references/evidence-records.md`: both playbooks now use this one method and one matrix format.

AC-V takes the approved acceptance items (feature-development `acceptance.md`; bug-resolution the ticket's expected behaviour plus the go-ahead's rows), the HEAD SHA of each repository and `<run>`, and writes `verification/ac-matrix.md`.

## 1. Proof methods

Choose the method when the item is written, not at verification: the go-ahead sheet shows each item with its method beside it, so the owner judges the proof without opening another file.

| Method | Proves | Supports at most |
|---|---|---|
| `unit` | One function or component, with fakes | confirmed |
| `integration` | Several parts together, one repository, no browser | confirmed |
| `e2e` | The behaviour in the running app, through a browser or the public API | confirmed |
| `reproduction rerun k/N` | Bug only: the reproduction of the go-ahead, rerun unchanged against the fix; the symptom gone in N of N runs | confirmed |
| `capture` | A screenshot or recording at a stated viewport, compared side by side with a frame (design parity) | confirmed for what it shows; deviations need an answer |
| `measurement` | A number against a threshold (time, size, count) | confirmed |
| `read` | Code reading only | probable, never more |

## 2. Before the first item

- **The stack serves HEAD.** Run the local stack from the worktree at HEAD, as the project's environment map says, and record the SHA it serves (a version endpoint, a build stamp, or `git rev-parse HEAD` of the tree it started from). A browser run against a server started from another tree proves nothing about this change. Every server started gets a `process` line, and is stopped by PID or task id when AC-V ends ([R-OPS-01]).
- **One health probe**: the environment map's probe, or a page load and one login. A failure is `X-ENV` (`shared/exceptions.md`), not a failing item.
- **Identities** come from env-var names; a missing variable is `X-INFO`, never a typed value.

## 3. Running the proofs

- **Order**: unit items first (fast, no stack), then integration, then e2e and reproduction reruns, then captures. An item proven by an existing test runs that test with `test_cmd` at HEAD.
- **Browser runs**: the first run of a new spec may be headed, to check it drives the right screen; reruns are headless unless the owner asked to watch. Specs go to the `repro` folder (git-ignored there, or left uncommitted when the folder is tracked) with a copy in `<run>/evidence/`; they become committed tests only when the approved plan says so.
- **Intermittent results**: rerun up to 5 times and record k/N. An item that passes only sometimes is not `confirmed`; it goes back to the fix step with the failing runs as evidence.
- **Team skill** (`ac_verify` bound): prepare the inputs its adapter names, invoke it, and map its verdicts with the adapter's table. A verdict reached by reading code is `probable`; the item becomes `confirmed` only through a check this run executed at HEAD.

## 4. The matrix

```markdown
# AC matrix: <subject> at <repo>@<HEAD short SHA>[, <repo>@<short SHA>]

| ID | Expected | Method | Evidence | Status | D-rows | Note |
|---|---|---|---|---|---|---|
| AC-1 | <the ticket's expected behaviour> | reproduction rerun 5/5 | E-AC-1 (evidence/ac-1-rerun.txt) | confirmed | | |
| AC-2 | <criterion> | unit + e2e | E-AC-2 (evidence/ac-2-unit.txt, evidence/ac-2-e2e.zip) | confirmed | D-1, D-2 | |
| AC-r1 | <adjacent flow the change touches> | e2e | E-AC-r1 (evidence/ac-r1.txt) | confirmed | | |
| AC-p | <parity with the linked frame> | capture | E-AC-p (evidence/ac-p.png) | confirmed | D-5 | |
| D-4 | <design row> | none | answer item 5 (B) | deviation | D-4 | <what differs> |

AC: 4/4 confirmed. Parity: 5/6 by rows, 1 by deviation.
```

- IDs: `AC-n` the ticket's or the approved items; `AC-r<n>` an adjacent flow (regression); `AC-p` design parity, only when a frame is linked; `D-<n>` a design row (feature-development).
- **Met** means `confirmed` at the current HEAD. Each row also gets an `evidence` ledger line with its ID, claim, status, artifact and `kind`.
- A HEAD that moves after a row was proven makes that row stale: rerun it, or only the touched rows when the diff since the proof clearly cannot reach the others (say which).

## 5. When the AC gate fails twice

That is `X-REPEAT` (`shared/exceptions.md`): stop fixing and offer Waive, Defer, Re-plan or Stop, with both attempts as evidence.
