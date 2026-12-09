# Verify first

Read when: the request is to test an open PR of the ticket that holds the implementation and to complete it too (missing ACs, the design, its review threads).

When the ticket links a design, a Map subagent first writes only item 6, the design spec, because the check measures against it. Then the QA brief of `references/tests.md` §2 runs at the PR's head before the rest of Map, in a detached worktree `<main>-<subject>-<run>-verify` the main thread makes and keeps, with the ACs of `intake.md` in place of the plan, its specs left uncommitted (no tracked file changes before G1.9), and every write to a shared environment intercepted (no plan has answered them yet). A `step` line `tests` records it; its findings, with their files, are an input of the map and plan, which then cover the fixes, and the second Map dispatch keeps item 6 and does not read the design again.
