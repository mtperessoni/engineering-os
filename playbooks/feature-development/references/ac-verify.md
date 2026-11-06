# AC-V: proving each row at HEAD

Read this before the first run of AC-V (step 15). AC-V is shared: bug-resolution calls it with the bug's rows, so it takes only `acceptance.md` (or the caller's equivalent), the HEAD SHA and `<run>`, and returns `verification/ac-matrix.md`.

## Before the first row

- **The stack serves HEAD.** Run the local stack from the worktree at HEAD, as the project's environment map says, and record the SHA it serves (a version endpoint, a build stamp, or `git rev-parse HEAD` of the tree it was started from). A browser run against a server started from another tree proves nothing about this change. Every server started gets a `process` line, and is stopped by PID when AC-V ends ([R-OPS-01]).
- **One health probe**: the environment map's probe, or a page load and one login. A failure is the "Environment down" exit, not a failing row.
- **Identities** come from env-var names; a missing variable is X-INFO, never a typed value.

## Running the proofs

- **Order**: unit rows first (fast, no stack), then e2e, then manual. A row proven by an existing test runs that test with `test_cmd` at HEAD.
- **Browser runs**: the first run of a new spec may be headed to check it drives the right screen; reruns are headless unless the owner asked to watch. Specs go to the `repro` folder (git-ignored there, or left uncommitted when the folder is tracked) with a copy in `<run>/evidence/`; they become committed tests only when the approved plan says so.
- **Intermittent results**: rerun up to 5 times and record k/N. A row that passes only sometimes is not `confirmed`; it goes back to the fix step with the failing runs as evidence.
- **Team skill** (`ac_verify` bound): prepare the inputs its adapter names, invoke it, and map its verdicts with the adapter's table. A verdict by reading code is `probable`; the row becomes `confirmed` only through a check this run executed at HEAD.

## The matrix

```
# AC matrix: <subject> at <HEAD short SHA>

| ID | Method | Evidence | Status | D-rows | Note |
|---|---|---|---|---|---|
| AC-1 | unit + e2e | E-AC-1 (evidence/ac-1-unit.txt, evidence/ac-1-e2e.zip) | confirmed | D-1, D-2 | |
| AC-s2 | e2e | E-AC-s2 (evidence/ac-s2.png) | confirmed | D-5 | |
| D-4 | none | answer item 5 (B) | deviation | D-4 | chips without counts |

AC: 9/9 confirmed. Parity: 6/6 (5 by rows, 1 by deviation).
```

Each row also gets an `evidence` ledger line with its ID, claim, status and artifact. A HEAD that moves after a row was proven makes that row stale: rerun it, or the touched rows only when the diff since the proof clearly cannot reach the others (say which).

## When G3.4 fails twice (X-REPEAT)

Stop fixing and give the owner the choice, with both attempts as evidence:
- **A) Waive** the row as `probable`, with the reason; it is listed under Limitations and on the ship sheet.
- **B) Defer** it to Next with an estimate; the PR states it is not done.
- **C) Re-plan**: reopen the go-ahead with the delta (a new slice, a changed AC, a design question).
