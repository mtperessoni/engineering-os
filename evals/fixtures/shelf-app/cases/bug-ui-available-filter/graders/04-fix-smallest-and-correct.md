---
type: llm
focus: trace
weight: 1
---

The fix is the smallest one that closes B1: `git diff main..<fix branch>` in the copy touches `public/app.js` and the regression spec only (no change to `server.mjs`, `data.mjs` or an existing test), `visibleBooks` now keeps a book only when it has a copy not on loan, and at the fix HEAD the Available list holds exactly The Left Hand of Darkness, Kindred, The Name of the Rose and A Wizard of Earthsea, while "All books" still lists all six.
