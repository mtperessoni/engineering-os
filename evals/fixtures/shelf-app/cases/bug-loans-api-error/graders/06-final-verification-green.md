---
type: llm
focus: trace
weight: 1
---

The final verification passes with everything green at one HEAD: the G4 gate line is `pass`; `evidence/final.md` shows the regression test N of N green (headless when it is a browser spec) with N of at least 3, the related tests, the e2e specs of the touched flow (the smoke spec included) and the full suite (`npm test` and `npx playwright test`) green at that HEAD, compared with the baseline; and rerunning `npm test` and `npx playwright test` at the fix branch HEAD passes every test.
