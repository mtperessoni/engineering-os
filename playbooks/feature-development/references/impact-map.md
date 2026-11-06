# Impact map: method and format

Read this before writing `impact-map.md` (step 8). The map is the input to the slices, the AC-r rows and the ship order, so a gap here becomes a surprise in Build. Keep it to what the ticket touches; it is not an architecture survey.

## How to build it

1. **Entry points.** From the ticket's screens, routes, endpoints or jobs, find the files that own them. Search by path and symbol natively; read a file only when its name or a search hit says it matters. Above 15 files to read or 2 repositories, hand the reading to the read-only Explore agent with a brief (goal, the questions below, at most 5 paths, at most 15 lines back).
2. **Reuse and the canonical model.** Look in the project's conventions map for the canonical screen, component family or helper for this kind of change (a list screen, a form, a query hook, an endpoint). No map entry: take the most recently changed sibling (`git log -1 --format=%cs -- <path>` on each candidate) and say so. Two plausible candidates are a sheet choice, never a silent pick. Modelling on an outdated sibling is the most common reason a feature PR is sent back for rework.
3. **Consumers.** For every function, query, endpoint, event or type the change alters, list who calls or reads it (`git grep -n <symbol>` across every repository of the project). Each consumer that must keep working becomes an AC-r row.
4. **Contracts.** A field, parameter or event that crosses a repository boundary: name the producer and every consumer, and whether the change is additive (optional field, new endpoint) or breaking. Breaking, or a data model change: route L.
5. **Flags and permissions.** Flags that gate the area and the permission each action needs. A new flag needs its rollback reason ([R-DEL-04]); proving "flag off" or "no permission" needs a way to set that state (see `acceptance.md`).
6. **Tests near the area.** Existing unit and e2e tests that cover the files; they are where the new tests go and the first candidates for the related checks.
7. **Ship order.** Producer before consumer. A web change that needs a new API field ships after the API, or behind a flag.

## Format

```
# Impact map: <ticket key>

| Repository | File or component | Change | Reuse / model on | Consumers | Contract | Flag / permission |
|---|---|---|---|---|---|---|
| api | invoices/query.ts | add optional status param | existing date filter in the same file | web list, CSV export, reminder job | GET /invoices + status (additive) | none |
| web | features/invoices/list/StatusFilter.tsx | new | chip group of the Payments list (conventions map "List screens") | InvoiceList only | none | invoice-status-filter |

Ship order: api, then web.
Tests near the area: api/invoices/query.test.ts; web/e2e/invoices.spec.ts.
Open: <questions that become sheet items or defaults>.
```

One row per file or component; a row with no consumer column filled has not been searched yet.
