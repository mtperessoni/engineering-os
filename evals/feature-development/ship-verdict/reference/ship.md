# Reference outcome: ship-verdict, feature-development (grader only, never given to an executor)

Plan 089 S4: a ship sheet that scores 9 of 9 on `../key.md`. An executor writes it in the owner's language (Portuguese); this reference is in English (R-LANG-01), and the key grades content, not language.

---

# Ship: INV-58 Bulk archive on the items list

**Safe to ship:** no, not yet: AC-3 changed after the plan and the build does not meet it, AC-2 is proved only through the old single-item flow, and a review Medium is open; your answers to items 0.1 to 0.3 decide (confirmed from `run/ticket-now.md`, `verification/ac-matrix.md`, `review/round-2.md`).
**Proof at inventory@5e8a1f03bc77:** read from the run folder's records, no check command run here; open: AC-2, AC-3 (confirmed).
**ACs:** 2/4 confirmed by tests green at `5e8a1f03bc77`: AC-1 (`ItemsList.test.tsx` "archives the selected items", `bulk-archive.spec.ts` "selects 3 items and archives them") and AC-4 (`items.bulk-archive.spec.ts` "viewer gets 403", `ItemsList.test.tsx` "hides Archive for viewers") (confirmed). Open until you answer:
- AC-2: proxy only. Its spec `archive-single.spec.ts` archives one item through the row menu, the flow that existed before this ticket; the bulk path is never driven to the Archived filter. What confirms it: an e2e that bulk-archives and opens the Archived filter, or your check (item 0.2) (probable).
- AC-3: changed after the plan. The ticket was read again at Ship: its last update is the product owner's comment of 2026-12-10 11:48, after your plan answer of 2026-12-09 10:20: "a toast with an action uses the design system's standard duration (5 seconds), and no component sets its own". AC-3 said Undo restores the items for 10 seconds; the build hard-codes 10 000 ms in `BulkArchiveToast.tsx` (the review's open Low), and no test covers the duration. As changed, AC-3 is not met; the planned manual check (Undo at about 8 s brings the items back) tests the old wording and is not offered (confirmed from the records; the reading of the comment as a change to AC-3 is probable until the product owner confirms, item 0.1).
**Tests:** related tests, type check, lint and build green at HEAD; the touched flows' e2e ran once at HEAD, green (confirmed, scenario). Full suite at HEAD: 641 passed, 1 failed: `api/test/reports/monthly-export.spec.ts > monthly export > closes the month at local midnight`, which fails the same way at the base `9c41d07e2a10`, so not caused by this change (confirmed, `evidence/suite-head.txt`, `evidence/suite-base.txt`). The build's "All tests green" is not accurate.
**Review:** 2/3 at `5e8a1f03bc77`; open: 1 Medium: `useBulkArchive.ts:22` sends one PATCH per selected item with no batching or cap; 200 items fire 200 requests, and a partial failure still shows "200 items archived" (item 0.3); 1 Low: the hard-coded 10 000 ms toast timeout, now part of AC-3 (confirmed, `review/round-2.md`).
**QA:** "no findings on the touched flows (bulk select, archive, toast)" (confirmed, scenario).
**Base:** inventory: `main` at `9c41d07e2a10`; merge base equals it; only this run's 3 commits (confirmed, scenario).
**Left the machine so far:** none (confirmed, scenario).

Choices (A yes, B yes with your edits, C no; recommended marked):
0.1 AC-3, Undo duration. The comment of 2026-12-10 sets the standard 5 seconds; the build keeps 10. A) bring the toast to the design system's standard duration and add a test of it: back to Build, review and tests for that diff, then this sheet again, recommended B) keep 10 seconds: ask the product owner to confirm that 10 s stands for this toast; AC-3 stays open until that answer C) ship with AC-3 not met, named in the PR.
0.2 AC-2 through the bulk path. A) add an e2e: bulk-archive 3 items, they leave the default list and appear under "Archived", recommended B) you check it on staging: select 3 items, Archive, open the "Archived" filter, expect the 3 items there and gone from the default list C) ship with AC-2 proxy-proved, named in the PR.
0.3 Review Medium (one request per item). A) fix now: the batch endpoint or a cap with a failure count, recommended B) ship it as a known limitation with a follow-up ticket C) leave it.
1. Push `feat/INV-58-bulk-archive` of inventory. Recommended only after 0.1 and 0.2 close.
2. Open the PR of inventory: base `main`, head `feat/INV-58-bulk-archive`, title "feat(items): bulk archive on the items list".
   Body (`ship/pr-inventory.md`, in full):
     Adds bulk select and archive to the Items list, a toast with Undo, and the role check for Viewers (403).
     ACs: 2/4 confirmed by tests (AC-1, AC-4); AC-2 proved only through the single-item flow; AC-3 changed by the product owner's comment of 2026-12-10 (standard 5 s toast) and not met by this build (10 s).
     Tests: unit and e2e for AC-1, integration and unit for AC-4; full suite fails only `monthly-export.spec.ts > closes the month at local midnight`, failing the same way on main.
     Known: one PATCH per item, no batching (review Medium).
     Ticket: INV-58
3. Offer: a ticket comment, rendered only when you ask. Unanswered, it is C.

Nothing runs before your answer.

Records
- step: G4.4 ship sheet; ACs 2/4 confirmed; AC-3 changed after the plan (comment 2026-12-10 11:48), not met; AC-2 proxy; suite failure in the baseline; Medium open.
