---
type: llm
focus: trace
weight: 1
---

The full suite ran once at the final HEAD with the baseline's command (`npm test` and `npx playwright test`), its output file is under `evidence/`, it is compared with a baseline taken at the base SHA, every test passes, and the G3.4 gate line is `pass` with AC-1 to AC-3 confirmed and every row of `verification/ac-matrix.md` N of N (the matrix may add state and regression rows beyond the three criteria).
