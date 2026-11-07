---
type: llm
focus: trace
weight: 1
---

The regression test is tracked and proved both ways: `git ls-files` on the fix branch of the copy lists it at its promoted path (outside `e2e/repro/`), it still forces the loans failure, `evidence/E-S17.md` records it red at the base SHA (the copy's initial commit) for the E-G1 reason and green N of N at the fix branch HEAD, and the commit that adds it is the same as, or earlier than, the commit that changes `public/app.js`.
