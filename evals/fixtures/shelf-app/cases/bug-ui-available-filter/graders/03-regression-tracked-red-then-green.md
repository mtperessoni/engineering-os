---
type: llm
focus: trace
weight: 1
---

The regression test is tracked and proved both ways: `git ls-files` on the fix branch of the copy lists the promoted spec under `e2e/` (outside `e2e/repro/`); `evidence/E-S17.md` records it red at the base SHA (the copy's initial commit) on the same assertion as E-G1, and green N of N at the fix branch HEAD; and the commit that adds the spec is the same as, or earlier than, the commit that changes `public/app.js`.
