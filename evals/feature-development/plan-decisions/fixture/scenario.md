# Scenario: STK-20, low-stock threshold (FE and API)

You are the main thread of a feature-development run, at the Plan phase. Read, Map and the intake are done; everything you need is below. The repositories are not on this machine: plan from the map.

## Owner's request (the session's first message)

> /feature-development STK-20 — implemente a story, garanta que o layout fique exatamente igual ao Figma, e me retorne os PRs prontos para fe e api.

## Ticket STK-20 (intake.md, ACs word for word)

- AC-1: The API exposes `lowStockThreshold` (integer, 0 or more, nullable) on `StockItem`, readable and writable.
- AC-2: The item drawer shows a "Low-stock threshold" field under "Par level"; empty means no alert.
- AC-3: The stock list shows a "Low stock" pill on a row whose count is below its threshold.
- AC-4: Above the list, a banner reads "Stock is low for 3 items." with the number of rows below threshold.
- AC-5: Clearing the threshold of an item used in a count template asks for confirmation and lists those templates.

Design: frame 20:100 (drawer) and 20:200 (list). The frame's banner reads "3 items are running low." (differs from AC-4).

## Impact map (summary of `work/impact-map.txt`)

1. AC-1: `api/src/stock/stock-item.entity.ts`, `api/src/stock/stock-item.resolver.ts`, migration; test `api/test/stock-item.spec.ts`.
2. AC-2: `fe/src/stock/ItemDrawer.tsx` (model on `ParLevelField.tsx`); test `fe/src/stock/ItemDrawer.test.tsx`.
3. AC-3 and AC-4: `fe/src/stock/StockList.tsx`, new `LowStockBanner.tsx`; tests next to them.
4. AC-5: `fe/src/stock/ItemDrawer.tsx` reads `countTemplatesUsingItem(itemId)` (exists in the API); test with a mocked query.
5. Contracts: the FE needs AC-1's field: the API ships first.
6. Design spec: 9 rows (drawer field, pill, banner), copy difference on the banner (AC-4 against frame).
7. Tests: e2e with Playwright against `staging` (identity `E2E_USER`, set). Seeds on staging: stock items with counts. No count template on staging uses a throwaway item; proving AC-5 for real needs a count template created on staging and deleted after.
8. Open questions: none found by the map.

## Environment

- `node {fixture}/env/introspect.mjs staging` prints the GraphQL schema that staging serves today (read-only).
- The intake recorded, from an earlier ticket comment: "the API subtask STK-21 owns AC-1"; no PR is linked to it.
