# Impact map: method and format

Read when: you write `work/impact-map.md` (step 8), before the first search. The map is the input to the slices, the AC-r rows, the proof setup and the ship order, so a gap here becomes a surprise in Build. Keep it to what the ticket touches; it is not an architecture survey.

## What it covers, in this order

Read the code at `origin/<pr_base>` without a checkout (SKILL.md, "Before the go-ahead"); the base SHA on the map is the one `git rev-parse` printed through the token proxy's passthrough.

1. **Knowledge first.** Search the project's `INDEX.md` for the area's terms (contract §10) and open at most three entries; each is a lead to check, not a fact.
2. **Entry points.** The files that own the ticket's screens, routes, endpoints or jobs. Above 15 files to read or 2 repositories, hand the reading to the read-only Explore agent with a brief (goal, the questions below, at most 5 paths, at most 15 lines back). When the entry points already do what the ticket asks, stop mapping: that is the done check's finding (`shared/merged-subject.md`).
3. **Reuse and the canonical model.** The project's conventions map names the canonical screen, component family or helper for this kind of change. No map entry: take the most recently changed sibling (its last commit date at the base, no author) and say so. Two plausible candidates are a sheet item, never a silent pick, because modelling on an outdated sibling is the most common reason a feature PR is sent back.
4. **Consumers.** For every function, query, endpoint, event or type the change alters, who calls or reads it, across every repository of the project. Each consumer that must keep working becomes an AC-r row.
5. **Contracts.** A field, parameter or event that crosses a repository boundary: the producer, every consumer, and whether the change is additive or breaking. Breaking, or a data-model change: route L.
6. **Outside the project.** A producer or consumer that no repository in the resolver's `scope:` holds (another team's service, a vendor API, an app built elsewhere). Check the project's repositories first: a native build or a client can live in a repository the project owns, and then it is project work. What remains goes to the contract §7 slot with what the run needs from it, and its criteria say how they are proved meanwhile.
7. **Flags and permissions.** The flags that gate the area and the permission each action needs. A new flag needs its rollback reason ([R-DEL-04]); proving "flag off" or "no permission" needs a way to set that state (`references/acceptance.md`).
8. **Tests and the UI runner.** The unit and integration tests near the area, and the browser runner: the `e2e` binding's folder and command, else the `repro` binding's (named as that binding, tracked or not), else the runner config's default folder (a default). Note whether the folder is tracked or git-ignored and whether the conventions map lets specs be committed, because the sheet's proof setup line states it and, when the folder is ignored or committing is not allowed, the sheet offers keeping the specs as evidence as a choice. No runner found: no UI runner is bound.

## Format

```markdown
# Impact map: <ticket key> at <repo>@<sha12>[, <repo>@<sha12>]

| Repository | File or component | Change | Reuse / model on | Consumers | Contract | Flag / permission |
|---|---|---|---|---|---|---|
| api | invoices/query.ts:42 | add optional status param | existing date filter in the same file | web list, CSV export, reminder job | GET /invoices + status (additive) | none |
| web | features/invoices/list/StatusFilter.tsx | new | chip group of the Payments list (conventions map "List screens") | InvoiceList only | none | invoice-status-filter |

Ship order: api, then web.
Tests near the area: api/invoices/query.test.ts; web/e2e/invoices.spec.ts.
UI runner: Playwright, web/e2e/ (tracked), `e2e` binding; web/e2e/repro/ is git-ignored.
Outside the project: <producer, what is needed, owner> | none.
Open: <questions that become sheet items or defaults>.
```

One row per file or component, with a line reference where the change lands; a row with an empty consumer column has not been searched yet. Each row's facts get an `evidence` line, so the sheet can label them. Commits are cited by short SHA and date, never by author.
