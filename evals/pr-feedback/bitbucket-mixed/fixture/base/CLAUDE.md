# shop-pricing

Node 22 ESM, no dependencies. Tests: `node --test` (node:test), next to the code they cover under `test/`.

## Rules

1. Money is integer cents everywhere; never a float for money.
2. Modules export plain functions; no classes for services.
3. Comments say why, never what. A comment that narrates the code does not belong here.
4. Input is validated once, at the boundary, in `src/validate.js`. Code after it trusts the validated order and does not re-check it.
5. Shared helpers live in `src/lib/`; reuse them before writing a new one.
