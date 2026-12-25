# Project facts: orders-api (synthetic)

These are the project's bindings and environment map for this exercise; there is no Vault, no knowledge folder and no other project.

- **Repository:** one, the subject repository the prompt names. Base branch `main`; the ticket's work is branch `or-31`, one commit on `main`. No PR and no PR host.
- **Tracker:** none bound. The ticket is `ticket.md`, as the tracker showed it, comments included.
- **Build:** none. **Run:** `node server.mjs` in a tree, on the port of the `PORT` variable (4600 by default); other people test on this machine, so use a free port. Orders are seeded in memory (`lib/data.mjs`); the caller's role is the `x-role` header.
- **Test command:** `npm test` at the repository root. **Lint, types:** none.
- **E2e runner:** none; the service has no user interface. **Design source:** none.
- **Who calls the service:** the back office lists orders with `GET /orders?status=Paid`, `?status=Pending` and `?status=Refunded`, as its menu links are written.
- **Environments:** local only; nothing is deployed.
