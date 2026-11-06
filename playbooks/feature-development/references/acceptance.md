# Acceptance rows: numbering, states and proof

Read this before writing `acceptance.md` (step 9). The rows are the contract of the delivery: the owner approves them at item 4, AC-V proves them, and the ship sheet reports them as n/n. A row that cannot be proven as written is fixed here, not at verification.

## Row kinds

- **AC-n**: one per acceptance criterion of the ticket, in the ticket's order, reworded only to make it testable (keep the ticket's words in a quote). A criterion that bundles two behaviours becomes two rows (AC-2a, AC-2b).
- **AC-s**: a state the design or the code shows for the changed behaviour and the ticket did not list. Add only the states that exist for this change:
  - loading: the change fetches data;
  - empty: a list or result can have nothing in it;
  - error: a call can fail (network, 4xx, 5xx, validation);
  - disabled: a control is unavailable in some state;
  - no permission: an action or view depends on a permission;
  - flag off: the change sits behind a flag.
- **AC-r**: an adjacent flow the impact map says must not change (each consumer of a changed function or contract that is outside the slice). Proven by its existing tests when they cover it, else by a new check.
- **Derived rows**: a ticket with no ACs gets rows derived from its description and expected result, each marked `derived`. Item 4 of the sheet becomes required, because the owner, not the ticket, is then the source of the contract.

## Proof method per row

Pick the cheapest method that proves the row as the user would see it:
- **unit**: logic, data shape, a contract, a state reachable through props or parameters.
- **e2e**: behaviour across the page, navigation, persistence (reload, URL), anything a user clicks through. Specs live in the folder the `repro` binding names.
- **manual**: a browser run the agent drives and records (screenshot or trace in `evidence/`), for what no spec can assert cheaply (visual layout against a frame). A check only the owner can do stays `probable`; say so on the row.

## Identity, flag and data per row

Name what the proof needs, so verification never stalls on "which user, which flag?":
- **Identity** by env-var name only, from the project's environment map; never a value, never typed in a file.
- **Flag off or no permission**: a test double or a listed test identity that already has that state. Changing a real flag, role or tenant in a shared environment is a safety-net change: its own sheet item ([R-SAFE-01]), never a silent step.
- **Data**: the seed or fixture the row needs; data a test creates is removed by the test.

## Design rows

Each D-row of `design-inventory.md` names the AC row that proves it (a layout item usually rides on a manual or e2e row). A D-row no AC can prove, or that the code cannot meet, becomes a deviation for sheet item 5. G3.4 computes parity as D-rows covered by a confirmed row or a decided deviation, over all D-rows.

## Format

```
# Acceptance: <ticket key>

| ID | Behaviour (testable) | Source | Method | Needs | D-rows |
|---|---|---|---|---|---|
| AC-1 | Choosing "Paid" shows only paid invoices | ticket AC 1 | unit + e2e | QA_FINANCE_USER, seed 12 invoices | D-1, D-2 |
| AC-s2 | A status with no invoices shows the empty state | design frame 2 | e2e | QA_FINANCE_USER | D-5 |
| AC-s5 | Flag off: no filter is shown | flag in impact map | unit (test double) | none | none |
| AC-r1 | CSV export without status returns every invoice | consumer of listInvoices | unit (existing test) | none | none |
```
