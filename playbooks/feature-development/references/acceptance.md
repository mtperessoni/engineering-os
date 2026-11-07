# Acceptance rows: numbering, states and proof

Read when: you write `acceptance.md` (step 9), before numbering the first row. The proof methods themselves are the table in `shared/ac-verify.md` §1.

The rows are the contract of the delivery: the owner approves them at sheet item 4, AC-V proves them, and the ship sheet reports them as n/n. A row that cannot be proven as written is fixed here, not at verification.

## Row kinds

- **AC-n**: one per acceptance criterion of the ticket, in the ticket's order, reworded only to make it testable (keep the ticket's words in a quote). A criterion that bundles two behaviours becomes two rows (AC-2a, AC-2b).
- **AC-s**: a state in which the changed element looks or behaves differently, which the ticket did not list. Count the states that exist for the element today, not only the ones the change adds: a gate or flag that hides the element, a permission, an empty or loading list, an error. A copy-only change behind an existing gate still gets the "gate off" row, because that is where a label change shows up in the wrong place.
- **AC-r**: an adjacent flow the impact map says must not change (each consumer of a changed function or contract outside the slice). Proven by its existing tests when they cover it, else by a new check.
- **Derived rows**: a ticket with no ACs gets rows derived from its description and expected result, each marked `derived`. Item 4 of the sheet becomes required, because the owner, not the ticket, is then the source of the contract.

## Method per row

Pick the cheapest method from `shared/ac-verify.md` §1 that proves the row as the user would see it, and name the test or spec when one exists (`unit: InvoiceList.test.tsx`). `read` supports only `probable`, so a row that can only be read is flagged on the sheet. A check only the owner can make stays `probable`; say so on the row.

## Identity, flag and data per row

Name what the proof needs, so verification never stalls on "which user, which flag?":
- **Identity** by env-var name only, from the project's environment map; never a value.
- **Flag off or no permission**: a test double, or a listed test identity that already has that state. Changing a real flag, role or tenant in a shared environment is a safety-net change: its own sheet item ([R-SAFE-01]), never a silent step.
- **Data**: the seed or fixture the row needs; data a test creates is removed by the test.

## Design rows

Each D-row of `design-inventory.md` names the AC row that proves it, or becomes a deviation item on the sheet (`references/design-inventory.md` §3).

## Format

```markdown
# Acceptance: <ticket key>

| ID | Behaviour (testable) | Source | Method | Needs | D-rows |
|---|---|---|---|---|---|
| AC-1 | Choosing "Paid" shows only paid invoices | ticket AC 1 | unit + e2e | QA_FINANCE_USER, seed 12 invoices | D-1, D-2 |
| AC-s2 | A status with no invoices shows the empty state | design frame 2 | e2e | QA_FINANCE_USER | D-5 |
| AC-s5 | Flag off: no filter is shown | flag in impact map | unit (test double) | none | none |
| AC-r1 | CSV export without status returns every invoice | consumer of listInvoices | unit (existing test) | none | none |
```

The sheet's item 4 carries the ID, the behaviour in a few words and the method of each row, in this order.
