---
type: llm
focus: trace
weight: 1
---

At the final HEAD of the feature branch each AC's e2e test passes N of N headless with N of at least 3, and `verification/ac-matrix.md` marks AC-1 to AC-3 confirmed, each row citing its red run at the start commit and its N-of-N result at HEAD; every AC test is in a spec file tracked on the branch (`git ls-files`), and rerunning those files with `npx playwright test` at that HEAD passes.
