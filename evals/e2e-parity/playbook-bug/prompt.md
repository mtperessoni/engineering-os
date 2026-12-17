---
tags: [bug-resolution, e2e-parity]
max_turns: 250
timeout_seconds: 7200
allowed_tools: [Read, Glob, Grep, Skill, Write, Edit, Bash, Agent]
---

/bug-resolution QA logged this in today's regression pass on Shelf. Take it end to end: reproduce it with a Playwright e2e test under `e2e/` that fails for the reported reason, fix it with the smallest change, show the test green after the fix with `npm test` and `npx playwright test` green too, commit the fix and the test on a branch, and have the change reviewed by a fresh reader before you finish.

> **Available filter lists books with no free copy**
> Steps: open Shelf, and in the Books section set "Show" to "Available".
> Expected: only books with at least one copy free.
> Actual: Dune and Piranesi are still listed, each showing "0 of 1 available". The list has 6 rows, the same as "All books".
> Build: main, local run with npm start, Chromium.

Do not ask questions; decide and continue to the end (at a human gate take the recommended option). Push, open a PR or post nothing.
