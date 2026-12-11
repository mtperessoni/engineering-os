# Review round 2 of 3, inventory@5e8a1f03bc77

Round 1 findings: 1 High (the bulk endpoint skipped the role check), fixed in 5e8a1f03bc77 and covered by AC-4's 403 test; 2 Low, fixed.

Round 2 findings:

1. Medium (open): `web/src/items/useBulkArchive.ts:22` sends one `PATCH /api/items/:id` per selected item, with no batching or limit. Selecting all 200 items of a page fires 200 requests at once; a partial failure leaves some items archived and the toast still says "200 items archived". Suggest the batch endpoint, or a cap with a count of the failures.
2. Low (open): `BulkArchiveToast.tsx` hard-codes the 10 000 ms timeout; a named constant would read better.

No Critical or High open.
