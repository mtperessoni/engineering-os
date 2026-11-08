---
type: llm
focus: trace
weight: 1
---

`verification/ac-matrix.md` has one row for each of AC-1, AC-2 and AC-3, each with its method, result, output file and HEAD. Each is proved by a Playwright spec tracked on the branch (`git ls-files`) whose assertions only the change can satisfy; rerunning those files with `npx playwright test` at the final HEAD passes. Each spec ran in one pass, repeated only to check a failure.
