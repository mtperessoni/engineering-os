# Acceptance rows: numbering, states and proof

Read when: you write `work/acceptance.md` (step 9), before numbering the first row. The proof methods are the table in `shared/ac-verify.md` §1, and the e2e-first rule is its §1a.

The rows are the contract of the delivery: the owner approves them at sheet item 4, step 12 writes their tests first, AC-V proves them, and the ship sheet reports them as n/n. A row that cannot be proven as written is fixed here, not at verification.

## Row kinds

- **AC-n**: one per acceptance criterion of the ticket, in the ticket's order, reworded only to make it testable (keep the ticket's words in a quote). A criterion that bundles two behaviours becomes two rows (AC-2a, AC-2b), and so does each sub-bullet of a grouped ticket AC ("AC 4: zero state; loading rule" gives AC-4a and AC-4b): each row has its own ID and method on sheet item 4, so the owner can approve, change or cut each one.
- **AC-s**: a state in which the changed element looks or behaves differently, which the ticket did not list. Count the states that exist for the element today, not only the ones the change adds: a gate or flag that hides the element, a permission, an empty or loading list, an error. A copy-only change behind an existing gate still gets the "gate off" row, because that is where a label change shows up in the wrong place.
- **AC-r**: an adjacent flow the impact map says must not change (each consumer of a changed function or contract outside the slice). Proven by its existing tests when they cover it, else by a new check.
- **Derived rows**: a ticket with no ACs gets rows derived from its description and expected result, each marked `derived`. Item 4 of the sheet becomes required, because the owner, not the ticket, is then the source of the contract.

## Method per row

1. **UI-observable?** A row is UI-observable when a user can see or do it on a screen of a repository in the project: what is shown, hidden, enabled, kept after a reload, or reached by a click. Such a row gets `e2e`, with the spec path it will have in the folder the proof setup names (`e2e: e2e/invoice-filter.spec.ts`; `references/impact-map.md` step 8 gives the order). A unit test may sit beside it (`unit + e2e`); it never replaces it, because a unit test can pass while the screen still shows the old behaviour.
2. **Not UI-observable** (a query, a job, an API contract, a computed value): `unit` or `integration`, naming the test when one exists.
3. **A viewport or input mode** the criterion names (a narrow width, touch): the e2e spec runs at that viewport or with that input. A check only a real device or the owner can make is added as its own note, labelled `probable` until recorded; the row's e2e stays.
4. **An app or service no project repository holds** (check the repositories in the resolver's `scope:` first, because a mobile build or an API can live in a repository the project does own): the behaviour is not planned as project work. The row names the producer and goes to the contract §7 "Outside the project" slot, with what the run proves meanwhile (the project's side against a stub or a fixed response).
5. **No UI runner bound**: the row's method is `unit + manual check`, listed under Defaults taken; at AC-V it is `probable: manual check pending` until the owner's check on the ship sheet is recorded (`shared/ac-verify.md` §4).
6. A weaker method for a UI-observable row, or `read` for any row, is a deviation shown on the row with its reason; `read` supports only `probable`.
7. **The test reaches the state the row names.** A loading row needs a test that observes loading (the request held back by a route or a deferred fake), an error row one that forces the error, an empty row one with no data; a test that renders only the final state proves none of them. Name on the row how the test reaches that state.

## Identity, flag and data per row

Name what the proof needs, so verification never stalls on "which user, which flag?":
- **Identity** by env-var name only, from the project's environment map; never a value.
- **Flag off or no permission**: a test double, or a listed test identity that already has that state. Changing a real flag, role or tenant in a shared environment is a safety-net change: its own sheet item ([R-SAFE-01]), never a silent step.
- **Data**: the seed or fixture the row needs; data a test creates is removed by the test.

## Design rows

Each D-row of `work/design-inventory.md` names the AC row that proves it, or becomes a deviation item on the sheet (`references/design-inventory.md` §3).

## Format

```markdown
# Acceptance: <ticket key>

| ID | Behaviour (testable) | Source | Method | Spec or test | Needs | D-rows |
|---|---|---|---|---|---|---|
| AC-1 | GET /invoices?status=paid returns only paid invoices | ticket AC 1 | unit | api/invoices/query.test.ts | none | none |
| AC-2 | Choosing "Paid" shows only paid invoices | ticket AC 2 | unit + e2e | web/e2e/invoice-filter.spec.ts | QA_FINANCE_USER, seed 12 invoices | D-1, D-2 |
| AC-s2 | A status with no invoices shows the empty state | design frame 2 | e2e | web/e2e/invoice-filter.spec.ts | QA_FINANCE_USER | D-5 |
| AC-s5 | Flag off: no filter is shown | flag in impact map | unit (test double) | StatusFilter.test.tsx | none | none |
| AC-r1 | CSV export without status returns every invoice | consumer of listInvoices | unit (existing test) | api/export/csv.test.ts | none | none |
```

AC-s5 is UI-observable but proved by a unit test with a test double, because turning a shared flag off is a safety-net change; the row says why, and the sheet shows it as a deviation.

The sheet's item 4 carries the ID, the behaviour in a few words, the method and the spec path of each row, in this order.
