# Example: a filled go-ahead sheet

Read when: you write the go-ahead sheet (step 10) and want the level of detail the owner expects. The project, ticket and code are fictional: an invoicing product with a web front end (`web`) and an API (`api`), both in the project; a mobile app built by another team in a repository outside the project. The ticket is INV-214.

What makes it work, in short:
- The facts answer the questions the owner would otherwise ask one at a time (which screen it copies, which user proves it, which base the PR targets, where the specs go), and each fact line ends with its label and evidence ID: each risk its own, the slice lines and the defaults too.
- Every criterion the user sees in the web UI is proved by an e2e spec named on the sheet, written and run red before the change; the API and job criteria keep unit tests.
- The mobile criterion is not planned as web work and not dropped: it sits in "Outside the project", the impact map having checked the project's repositories first.
- Only six items need an answer, numbered without gaps; everything else is a fact the owner can still correct.
- "Defaults taken and deviations" makes every guess visible. Here the API's base branch was not bound, so it was read from the remote and marked; the owner fixed it in the answer.

---

# Go-ahead: INV-214 Filter the invoice list by status

Facts (no answer needed)
- Ticket: customers filter their invoice list by status (draft, sent, paid, overdue), the choice survives a page reload, and the mobile app offers the same filter; status To do; last updated 2026-11-02 14:10; route M (confirmed, E-S0.5).
- Impact: web `features/invoices/list/InvoiceList.tsx:31` and a new `StatusFilter.tsx`; api `invoices/query.ts:42` gains a `status` parameter; model on the filter chip group of the Payments list, the canonical list screen (conventions map "List screens"); consumers of `listInvoices`: web list, CSV export, nightly reminder job; flag `invoice-status-filter`, off by default; permission `invoices:read`, unchanged (confirmed, E-P1.8-1).
  - Contract `GET /invoices`: today returns every invoice of the account, paged, with no status filter, `api/invoices/query.ts:42-58`; S1 adds an optional `status` (additive) (confirmed, E-P1.8-1).
- Repositories, bases and ship order: api: origin/main (default) at 4e1a9c27d0b3, fetched now; web: origin/develop (binding) at b70d3e1f9a42, fetched now; api ships before web (confirmed, E-P1.8-2).
- Design: D-1..D-6 from 3 frames (links in work/design-inventory.md), modified 2026-11-01 (confirmed, E-P1.7).
- Proof setup: Playwright from the `e2e` binding, specs in `web/e2e/` (tracked), command `npm run e2e -- <spec>` (confirmed, E-P1.8-3).
  - Planned, no result yet: each spec will run red at its slice's start commit before the change, then 3 of 3 headless at the final HEAD; Playwright and `web/e2e/` as above (confirmed, E-P1.8-3).
- Proof needs: AC-2, AC-3, AC-s2 user `QA_FINANCE_USER` (env-var name) with 12 seeded invoices in four statuses; AC-s4 user `QA_VIEWER_USER` without `invoices:read`; AC-s5 the flag off through the web test double (confirmed, E-P1.9).
- Outside the project: the mobile app's invoice list, owner Mobile team; it needs only the additive `status` parameter, live after S1; meanwhile the ticket's mobile criterion moves to a sibling ticket (item 1); state: no repository of this project holds it (confirmed, E-P1.8-4).
- Risks and side effects: CSV export and the reminder job call `listInvoices` with no status, checked by AC-r1 and AC-r2 (probable, E-P1.8-1: read at the base, proved in S1); an unknown status returns 400, checked by AC-s3 (probable, E-P1.8-1).
- Other findings, not in scope: the Payments chip group has no keyboard focus ring (about 20 min, its own delivery) (confirmed, E-P1.8-5).
- Slices (each within one slice of [R-DEL-01]):
  - S1 API filter: files api/invoices/query.ts, api/invoices/query.test.ts, api/openapi.yaml (hand-written, not generated); ACs AC-1, AC-r1, AC-r2, AC-s3; 45 min; unit; leaves out the UI (confirmed, E-P1.8-1)
  - S2 Web filter: files web/features/invoices/list/{InvoiceList.tsx, StatusFilter.tsx, StatusFilter.test.tsx, useInvoiceQuery.ts}, web/e2e/invoice-filter.spec.ts; ACs AC-2, AC-3, AC-s1, AC-s2, AC-s4, AC-s5, D-1..D-6; 90 min; unit and e2e; leaves out the mobile app (confirmed, E-P1.8-1)
- Planned outward actions, decided only at the ship sheet: push and PR for api, then for web; one ticket comment (confirmed, E-S0.4: tracker and pr_host bound).
- Defaults taken and deviations: `pr_base` for api: the remote's default branch (main), because api has no `pr_base` binding (confirmed, E-S0.4); deviation: AC-s5 is shown in the UI but proved by a unit test with a test double, because turning the shared flag off is a safety-net change (item 6) (confirmed, E-P1.8-1: the flag gates the filter); no other deviation.

Choices (answer by number; the recommended answer is marked)
1. Goal and out of scope: filter the web invoice list by one status, kept in the URL. Not included: multi-select, saved filters, and the mobile app's filter (outside the project; I draft a sibling ticket for the Mobile team at the ship sheet). A) go (recommended) B) go with changes C) stop with the impact map
2. Slice plan: S1 API filter 45 min, S2 web filter 90 min. A) as listed (recommended) B) merge or split (say how) C) stop
3. Estimate and PR plan: 165 min (135 build + 15 design parity + 15 verification and review); one PR per repository, api first. A) go (recommended) B) one PR per slice C) stop
4. Acceptance criteria, each with its proof method:
   - AC-1 API filters by status (unit: query.test.ts); AC-2 choosing "Paid" shows only paid invoices (e2e: web/e2e/invoice-filter.spec.ts); AC-3 the choice survives a reload (e2e: same spec);
   - AC-s1 loading (e2e: same spec, the list request held back by a route so the test sees the loading state); AC-s2 empty result (e2e, a status with no invoices); AC-s3 unknown status gives 400 (unit); AC-s4 no permission (e2e, QA_VIEWER_USER); AC-s5 flag off (unit, test double; see item 6);
   - AC-r1 CSV export unchanged, AC-r2 reminder job unchanged (unit, existing tests);
   - D-rows: D-1..D-6, each proven by an AC except D-4 (item 5).
   A) as listed (recommended) B) with changes
5. Design deviation: D-4 shows a count badge on each chip; the API returns no counts per status. A) follow the frame (adds a count query, +40 min) B) keep chips without counts (recommended: the count is not in any AC) C) ask the designer
6. Safety net or flag: the proof of AC-s5 needs `invoice-status-filter` off. A) use the web test double, no environment change (recommended) B) turn the flag off in the test environment, your explicit yes; rollback: turn it back on C) skip AC-s5

Answer like "1A 2A 3A 4A". Items 1, 2 and 3 must be A or B to proceed. A B is applied to the sheet, which is reprinted with the changed items marked for a new A. An unanswered item from 5 on blocks only the slices that depend on it.

---

The owner answered: "1A 2A 3A 4A 5B 6A — api's base is develop, not main". The run records each item in an `answer` line word for word, corrects `pr_base` for api in the run, reads the new base SHA with `git rev-parse origin/develop` through the passthrough, lists the missing binding as a gap for the project, writes `stop_at_min` (1.5 × 165 = 248) and `approved-files.txt`, and only then cuts the api branch, from origin/develop. In S2, `invoice-filter.spec.ts` is written first and run at the slice's start commit, where AC-2 fails on "expected 3 rows, got 12" and AC-3 on the missing `status` in the URL; only then does `StatusFilter.tsx` change.
