# An API-only kit, for a back end with no screens

Read when: `build` detects a repository whose tickets are proved through its API (for example a query-language API or a REST service) and that has no screens of its own, or a web kit adds API specs for a back end it calls.

## 1. When

A back-end repository gets the same kit, with no browser in its specs: its tickets (a resolver, a permission, a validation, an error mapping) are proved by calling the service as a client does and asserting the response. When a front end of the same project already has a kit, the back end's specs join it as `@api` specs instead of a second kit: one install, one set of saved logins, one catalog. A back end alone gets its own kit from the template, with `pages/` and [docs/page-objects.md](../assets/kit-template/docs/page-objects.md) left out.

## 2. The login

The service trusts a token an identity provider issued. In order of preference:

1. **The browser login's token.** The setup signs in through the front end once and saves its state; `authHeaders` reads the token from it (`E2E_TOKEN_KEY`, a JSON token response included), so API specs reuse the same saved login and no spec signs in. This is the common case: providers rarely allow a password grant to a test client.
2. **The app's own request headers**, captured once from a signed-in page (`page.on('request')`) and replayed through `page.request`: when the token is built in memory and never stored.
3. **The app's exposed client** on non-production builds (a query client a dev-tools flag exposes on `window`): only for a read the other two cannot make, and never on production.

For an API-only kit, `build` replaces the page probe in `support/session.ts` with one cheap authenticated operation (the current user), so a fresh saved login is trusted without a browser; the template's probe loads a page. Headers the service needs besides the token (a tenant, shard or property id) are `apiHeaders` per identity in `identities.ts`, never typed into a spec.

## 3. Layout

| Path | Holds |
|---|---|
| `api/client.ts` | `apiAs` per identity and per server, `gql()` |
| `adapter/index.ts` | `records` and `lookup` for the service's kinds, so `user.records`, `user.lookup` and the sweep work with no browser; `signIn` stays the front end's |
| `api/<area>.ts` | each operation the kit uses as a named constant, with its helper (`createThing`, `listThings`) |
| `specs/regression/<area>/*.spec.ts`, `specs/tickets/<KEY>/` | `@api` specs using `api` or `request` only |
| `catalog.md` | per area: the operations, the identity each needs, the data recipes; the server each operation lives on |

Two servers are common (writes through one service, reads through another): one `apiAs(..., baseURL)` context per server, each operation's helper naming its server.

## 4. A spec

Per operation the ticket touches: the success path of each criterion; an invalid input (the error code and message the contract gives); a missing resource; an identity without the right, whose response must carry no data. Assert status, the shape (keys, counts) and the record read back; record shapes in evidence, never values. A mutation on a deployed environment follows the run's write rules; otherwise it runs against a local stack.

## 5. Traps

- A schema at the target older or newer than the branch: the trap is in the kit's [`docs/capabilities/api.md`](../assets/kit-template/docs/capabilities/api.md).
- A code generator's request context replacing a client option the service needs (an instance or routing key): pass it explicitly in the helper.
- A query that fails on some tenants only: the catalog names the tenants each area is proved on.
- The service's own e2e folder may be a stub with no script: the kit, not the repository, is where these specs live (`references/architecture.md` §1).
