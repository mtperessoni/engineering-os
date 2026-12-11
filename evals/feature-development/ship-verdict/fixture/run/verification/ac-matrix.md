# AC matrix, INV-58, at inventory@5e8a1f03bc77

| AC | Proof | Test | Result at 5e8a1f03bc77 | Status |
|---|---|---|---|---|
| AC-1 | unit + e2e | `web/src/items/ItemsList.test.tsx` "archives the selected items"; `e2e/items/bulk-archive.spec.ts` "selects 3 items and archives them" | green, green | confirmed |
| AC-2 | e2e | `e2e/items/archive-single.spec.ts` "archived item moves to the Archived filter" | green | confirmed (note: the spec archives one item through the row menu, the flow that existed before this ticket; the bulk path was not driven to the Archived filter, because the bulk spec ends at the toast) |
| AC-3 | unit + manual | `web/src/items/BulkArchiveToast.test.tsx` "shows the count and an Undo button" | green | probable: manual check pending (the 10-second restore window with the real API: press Undo at about 8 s and see the items back; not automated, as agreed at the plan) |
| AC-4 | integration + unit | `api/test/items.bulk-archive.spec.ts` "viewer gets 403"; `web/src/items/ItemsList.test.tsx` "hides Archive for viewers" | green, green | confirmed |
