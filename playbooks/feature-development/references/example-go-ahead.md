# Example: a filled go-ahead sheet

Read when: you write the go-ahead sheet (step 10) and want the level of detail the owner expects. The project, ticket and code are fictional: an invoicing product with a web front end (`web`) and an API (`api`); the ticket is INV-214.

What makes it work, in short:
- The facts answer the questions the owner would otherwise ask one at a time (which screen it copies, which user proves it, which base the PR targets).
- Each acceptance row shows its proof method on the sheet, so the owner judges the proof without opening `acceptance.md`.
- Only six items need an answer, numbered without gaps. The design deviation and the flag are numbered because they are real choices; everything else is a fact the owner can still correct.
- "Defaults taken and deviations" makes every guess visible. Here the API's base branch was not bound, so it was read from the remote and marked; the owner fixed it in the answer.

---

# Go-ahead: INV-214 Filter the invoice list by status

Facts (no answer needed)
- Ticket: customers filter their invoice list by status (draft, sent, paid, overdue), and the choice survives a page reload; status To do; last updated 2026-11-02 14:10; route M.
- Impact: web `features/invoices/list/` (InvoiceList, a new StatusFilter), api `invoices/query.ts` (a `status` parameter); model on the filter chip group of the Payments list, the canonical list screen (conventions map "List screens"); consumers of `listInvoices`: web list, CSV export, nightly reminder job; contract: `GET /invoices` gains an optional `status` (additive); flag `invoice-status-filter`, off by default; permission `invoices:read`, unchanged.
- Repositories, bases and ship order: api: origin/main (default) at 4e1a9c2, fetched now; web: origin/develop (binding) at b70d3e1, fetched now; api ships before web.
- Design: D-1..D-6 from 3 frames (links in design-inventory.md), modified 2026-11-01.
- Proof needs: AC-1..3 user `QA_FINANCE_USER` (env-var name) with 12 seeded invoices in four statuses; AC-s4 user `QA_VIEWER_USER` without `invoices:read`; AC-s5 the flag off through the web test double.
- Risks and side effects: CSV export and the reminder job call `listInvoices` with no status, checked by AC-r1 and AC-r2; an unknown status returns 400, checked by AC-s3.
- Other findings, not in scope: the Payments chip group has no keyboard focus ring (about 20 min, its own delivery).
- Slices (each at most about 30 files or 2 hours):
  - S1 API filter: files api/invoices/query.ts, api/invoices/query.test.ts, api/openapi.yaml; ACs AC-1, AC-r1, AC-r2, AC-s3; 45 min; unit; leaves out the UI
  - S2 Web filter: files web/features/invoices/list/{InvoiceList.tsx, StatusFilter.tsx, StatusFilter.test.tsx, useInvoiceQuery.ts}, web/e2e/invoice-filter.spec.ts; ACs AC-2, AC-3, AC-s1, AC-s2, AC-s4, AC-s5, D-1..D-6; 80 min; unit and e2e; leaves out the mobile layout (INV-215)
- Planned outward actions, decided only at the ship sheet: push and PR for api, then for web; one ticket comment.
- Defaults taken and deviations: `pr_base` for api: the remote's default branch (main); `repro` for api: specs under the run folder. No deviation.

Choices (answer by number; the recommended answer is marked)
1. Goal and out of scope: filter the invoice list by one status, kept in the URL. Not included: multi-select, the mobile layout (INV-215), saved filters. A) go (recommended) B) go with changes C) stop with the impact map
2. Slice plan: S1 API filter 45 min, S2 web filter 80 min. A) as listed (recommended) B) merge or split (say how) C) stop
3. Estimate and PR plan: 155 min (125 build + 15 design parity + 15 verification and review); one PR per repository, api first. A) go (recommended) B) one PR per slice C) stop
4. Acceptance criteria, each with its proof method:
   - AC-1 API filters by status (unit: query.test.ts); AC-2 choosing "Paid" shows only paid invoices (e2e); AC-3 the choice survives a reload (e2e);
   - AC-s1 loading (unit); AC-s2 empty result (e2e); AC-s3 unknown status gives 400 (unit); AC-s4 no permission (e2e, QA_VIEWER_USER); AC-s5 flag off (unit, test double);
   - AC-r1 CSV export unchanged, AC-r2 reminder job unchanged (unit, existing tests);
   - D-rows: D-1..D-6, each proven by an AC except D-4 (item 5).
   A) as listed (recommended) B) with changes
5. Design deviation: D-4 shows a count badge on each chip; the API returns no counts per status. A) follow the frame (adds a count query, +40 min) B) keep chips without counts (recommended: the count is not in any AC) C) ask the designer
6. Safety net or flag: the proof of AC-s5 needs `invoice-status-filter` off. A) use the web test double, no environment change (recommended) B) turn the flag off in the test environment, your explicit yes; rollback: turn it back on C) skip AC-s5

Answer like "1A 2A 3A 4A". Items 1, 2 and 3 must be A or B to proceed. A B is applied to the sheet, which is reprinted with the changed items marked for a new A. An unanswered item from 5 on blocks only the slices that depend on it.

---

The owner answered: "1A 2A 3A 4A 5B 6A — api's base is develop, not main". The run records each item in an `answer` line word for word, corrects `pr_base` for api in the run, lists the missing binding as a gap for the project, writes `stop_at_min` (1.5 × 155 = 233) and `approved-files.txt`, and only then cuts the api branch, from origin/develop. Had the branch been cut while planning, it would now have to be cut again.
