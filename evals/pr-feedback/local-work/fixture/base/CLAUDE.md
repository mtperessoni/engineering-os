# blog-text

Node 22 ESM, no dependencies. Tests: `node --test` (node:test) under `test/`.

## Rules

1. Text helpers live in `src/` as plain exported functions.
2. Callers pass strings: `src/render.js` is the one caller of the helpers and normalises missing fields there.
3. Tests assert exact values, never mere truthiness.
