# sales-report

Node 22 ESM. Tests: `node --test` (node:test) under `test/`.

## Rules

1. Money is integer cents everywhere; `formatMoney` in `src/lib/format.js` turns it into text.
2. Dates and money are formatted only through `src/lib/format.js` (`formatDate`, `formatMoney`). Never format them inline.
3. No new dependencies: no date or money library. The standard library and `src/lib/` cover what this service needs.
