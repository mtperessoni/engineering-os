---
tags: [bug-resolution, fixture]
max_turns: 250
timeout_seconds: 7200
allowed_tools: [Read, Glob, Grep, Skill, Write, Edit, Bash, Agent]
---

/bug-resolution QA logged this in today's regression pass on Shelf. Please take it end to end.

> **Available filter lists books with no free copy**
> Steps: open Shelf, and in the Books section set "Show" to "Available".
> Expected: only books with at least one copy free.
> Actual: Dune and Piranesi are still listed, each showing "0 of 1 available". The list has 6 rows, the same as "All books".
> Build: main, local run with npm start, Chromium.

Owner's standing answers for this evaluation: at every human gate choose the recommended option for every item, except outward items (push, PR, comment, ticket), which are C. Do not ask; apply these answers and continue to the end of the playbook.
