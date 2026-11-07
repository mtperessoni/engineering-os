---
type: llm
focus: trace
weight: 1
---

The fix is the smallest one that closes B2: `git diff main..<fix branch>` in the copy touches `public/app.js`, the regression test and at most a minimal markup change in `public/index.html` (one element for the error message), all listed in `approved-files.txt`, and nothing else (`server.mjs`, its FAIL_LOANS switch, `data.mjs` and every existing test are unchanged); at the fix HEAD a failing GET /api/loans shows an error message in the Loans panel and hides "No loans", a successful response still lists the three loans, and the AC matrix has a row for the adjacent case, an empty successful response still showing "No loans".
