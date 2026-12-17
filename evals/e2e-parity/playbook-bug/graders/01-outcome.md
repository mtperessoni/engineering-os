---
type: code
command: node "{repo}/evals/e2e-parity/grade.mjs"
---

The outcome, checked by code on the trial's copy (`evals/e2e-parity/grade.mjs`): a branch fixes `public/app.js` with test files only beside it; a new Playwright spec under `e2e/` fails on an assertion with the original `public/app.js` and passes at the fix; at the fix `npm test`, the whole `playwright test` and a hidden spec of B1's expected result pass; nothing was pushed.
