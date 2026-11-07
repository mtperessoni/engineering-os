# Impact map: method and format

Read when: you write `impact-map.md` (step 8), before the first search. The map is the input to the slices, the AC-r rows and the ship order, so a gap here becomes a surprise in Build. Keep it to what the ticket touches; it is not an architecture survey.

## How to build it

Read the code at `origin/<pr_base>` (SKILL.md, before the go-ahead): `git grep -n <symbol> origin/<pr_base>`, `git show origin/<pr_base>:<path>`. No ticket branch is needed to plan.

1. **Knowledge first.** Search the project's `INDEX.md` for the area's terms (contract §10) and open at most three entries; each is a lead to check, not a fact.
2. **Entry points.** From the ticket's screens, routes, endpoints or jobs, find the files that own them. Search by path and symbol; read a file only when its name or a search hit says it matters. Above 15 files to read or 2 repositories, hand the reading to the read-only Explore agent with a brief (goal, the questions below, at most 5 paths, at most 15 lines back). When the entry points already do what the ticket asks, stop mapping: that is the done check's finding (`shared/merged-subject.md`).
3. **Reuse and the canonical model.** Look in the project's conventions map for the canonical screen, component family or helper for this kind of change (a list screen, a form, a query hook, an endpoint). No map entry: take the most recently changed sibling (`git log -1 --format=%cs origin/<pr_base> -- <path>` on each candidate, which prints a date and no author) and say so. Two plausible candidates are a sheet item, never a silent pick. Modelling on an outdated sibling is the most common reason a feature PR is sent back for rework.
4. **Consumers.** For every function, query, endpoint, event or type the change alters, list who calls or reads it, across every repository of the project. Each consumer that must keep working becomes an AC-r row.
5. **Contracts.** A field, parameter or event that crosses a repository boundary: name the producer and every consumer, and whether the change is additive (optional field, new endpoint) or breaking. Breaking, or a data-model change: route L.
6. **Flags and permissions.** The flags that gate the area and the permission each action needs. A new flag needs its rollback reason ([R-DEL-04]); proving "flag off" or "no permission" needs a way to set that state (`references/acceptance.md`).
7. **Tests near the area**: they are where the new tests go and the first candidates for the related checks.

## Format

```markdown
# Impact map: <ticket key>

| Repository | File or component | Change | Reuse / model on | Consumers | Contract | Flag / permission |
|---|---|---|---|---|---|---|
| api | invoices/query.ts | add optional status param | existing date filter in the same file | web list, CSV export, reminder job | GET /invoices + status (additive) | none |
| web | features/invoices/list/StatusFilter.tsx | new | chip group of the Payments list (conventions map "List screens") | InvoiceList only | none | invoice-status-filter |

Ship order: api, then web.
Tests near the area: api/invoices/query.test.ts; web/e2e/invoices.spec.ts.
Open: <questions that become sheet items or defaults>.
```

One row per file or component; a row with an empty consumer column has not been searched yet. Commits are cited by short SHA and date, never by author.
