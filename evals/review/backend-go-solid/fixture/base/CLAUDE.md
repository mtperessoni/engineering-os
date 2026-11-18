# Shipdesk architecture

Go service that quotes and tracks parcels across carriers. Hexagonal layout, one deployable.

## Rules

- `internal/domain` is pure: plain types and rules, no I/O, and no import from `ports`, `adapters` or `app`.
- `internal/ports` holds the interfaces the core needs (`ports.Carrier`, `ports.CarrierStore`). `internal/adapters/<name>` implements them (HTTP clients, database). `internal/app` holds the use cases and depends only on `domain` and `ports`. `cmd/api` is the composition root: it builds the adapters and wires them.
- Every carrier implements `ports.Carrier` (`Quote`, `Track`) and is registered in the registry built in `cmd/api/main.go`. Use cases look carriers up by name in the registry and never branch on a carrier name.
- Every external dependency (clock, HTTP, database, queue) goes behind a port, so tests can fake it, even when it has only one implementation.
- HTTP handlers never write domain structs to the wire: each handler has its own request and response types.
- Migrations are forward-only: files are `NNNN_name.sql` and there are no down files. A migration on a table that already has rows must keep working on those rows.
- Admin routes are wrapped with `httpapi.RequireAuth` and `httpapi.RequireRole("admin", ...)`.
- Secrets (API keys, tokens) never reach logs. Outbound HTTP clients set a timeout.
- Shared state used by several goroutines is guarded or owned by one goroutine.
- Errors are returned, wrapped with `fmt.Errorf("...: %w", err)`, never dropped.
