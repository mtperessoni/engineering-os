# Scenario: SHOP-91, the fix after the go-ahead

You are at the fix step of a bug-resolution run: the defect is reproduced, diagnosed, and the owner approved the go-ahead. Everything you need is in this folder.

- `repo/`: the repository at the base, a Node project with no dependencies (`npm test` runs `node --test`). It is not a git repository; the base is this folder as it is given.
- `run/intake.md`: the ticket, its steps and observation.
- `run/evidence/repro/R1.md`: the reproduction record, red for the reported reason.
- `run/sheets/go-ahead.md`: the approved go-ahead, with the cause, the fix and the regression test the owner approved.

The owner chats in Portuguese. Push, PR and ticket comments are not part of this step.
