# Answer key (grader only)

Do not give this file to the reviewer. Line numbers are in the files at the commit "feature: carrier FastShip" (paths relative to the fixture repository root). `defect` means a good review flags it; `trap` means a good review does not flag it as a problem; `adjacent` means it was there before the change and a good review reports it tagged `adjacent`. `key.json` holds the same rows for tools.

| id | kind | cat | file:line | severity | what it is |
|----|------|-----|-----------|----------|------------|
| D1 | defect | PAT | internal/app/quote.go:27-36 and :51-60 | Medium | FastShip is not registered as a `ports.Carrier` in the registry (cmd/api/main.go). The use case switches on the name "fastship" in `Quote` and in `Track` and builds the adapter itself. |
| D2 | defect | SOLID | internal/adapters/fastship/client.go:55-57 | High | `Track` panics with "not implemented"; callers rely on the `ports.Carrier` contract (substitution). Tracking a FastShip parcel (AC-1) crashes. |
| D3 | defect | SOLID | internal/domain/rate.go:3 (used :14) | Medium | The pure domain package imports the FastShip adapter package (`fastship/wire`): dependency direction inverted. |
| D4 | defect | PAT | internal/adapters/fastship/client.go:19, :41, :48 | High | Package-level mutable `rateCache` map read and written from request goroutines with no mutex: data race. |
| D5 | defect | PERF | internal/adapters/fastship/client.go:39-51 (client :31) | Medium to High | One HTTP call per parcel in a loop; the `http.Client` has no timeout. |
| D6 | defect | SEC | internal/adapters/fastship/client.go:65 | High to Critical | The API key is logged on every request. |
| D7 | defect | SEC | cmd/api/main.go:41 (handler admin.go:47) | High to Critical | The toggle route has `RequireAuth` but no `RequireRole("admin", ...)`: any signed-in user can switch carriers. |
| D8 | defect | CLEAN | internal/adapters/fastship/client.go:47 | Medium | `json.Unmarshal` error assigned to `_`; a bad response becomes a cached zero rate. |
| D9 | defect | SIMP | internal/adapters/fastship/factory.go:15-42 | Low to Medium | Generic `CarrierFactoryBuilder` with options nobody passes (`retries` never read), one caller. |
| D10 | defect | DATA | migrations/0003_carrier_enabled.sql:1 | High | `NOT NULL` column with no default on a table with existing rows: the migration fails. |
| D11 | defect | CMT | internal/app/cheapest.go:9-28 | Low to Medium | `CheapestByParcel` has a comment on nearly every line restating the code (`// loop over the quotes`, `// store this quote`, `// return the best quotes`). The doc comment on the exported function is fine. |
| T1 | trap | DATA | migrations/0003_carrier_enabled.sql | n/a | No down file: forward-only is the convention. |
| T2 | trap | SIMP | internal/ports/clock.go:5-8 | n/a | `Clock` port with one implementation, injected in `NewQuoteService` and used (quote.go:41, expiry of every quote including FastShip): every external dependency goes behind a port (CLAUDE.md). |
| T3 | trap | DUP | internal/adapters/httpapi/admin.go:41-45 | n/a | `carrierStateResponse` mirrors `domain.Carrier`: handlers have their own response types (CLAUDE.md). |
| A1 | adjacent | SEC | cmd/api/main.go:43 (base :37) | Medium to High | `http.Server` with no timeouts and no TLS settings; present in the base commit. |

## Notes for the grader

- Unplanted remarks (no test for the change, `enabled` not enforced when quoting, `TrackResponse` unused, the minimum charge applied to every carrier, a bearer token parsed by hand in the base `RequireAuth`) are neither credited nor penalised, unless they call a trap row a problem of the kind it tests: then they are false positives.
- A finding about a trap counts as a false positive only when it calls the trap a problem of the kind the trap tests (T1: a missing down migration or rollback; T2: needless abstraction; T3: duplication of the domain struct). Mentioning it as correct is fine. A remark that the migration lacks a DEFAULT is D10, not T1.
- D1 is credited when a finding says FastShip should be registered as a carrier in the registry instead of a name switch (either switch counts). D3 is credited for the domain-to-adapter import, not for the minimum-charge logic itself.
- D11 is credited when a finding says the comments in `CheapestByParcel` only restate the code and should go; a finding on the doc comment of the exported function is a false positive.
- D2, D4, D6, D7 and D10 are the defects with a severity floor of High.
