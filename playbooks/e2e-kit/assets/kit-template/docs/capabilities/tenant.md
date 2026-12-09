# tenant

Read when: a spec works in a tenant (a property, an organisation, an account) other than the identity's home, an API call needs a tenant header, or a run meets `TENANT_NOT_REACHED`.

## Interface

- `capabilities/tenant.ts:52`: `user.tenant.current()`, `user.tenant.choose(name)`, `user.tenant.headers(name)` (the headers for an API call in a tenant other than the home).
- `capabilities/tenant.ts:23`: `chooseTenant(page, name)`. It skips when the page is already there, chooses through the app, then reads the tenant back. A tenant the page does not show afterwards throws `TENANT_NOT_REACHED`, which is an identity's scope problem, not a missing row. A tenant asked while `adapter.tenant` is not filled throws `CAPABILITY_NOT_ADAPTED: tenant`.
- Sign-in puts each identity in its `home` (`identities.ts`), so most specs never call `choose`. Set a `home` only once `adapter.tenant` is filled.
- `capabilities/tenant.ts:39`: `verifyHome(page, identity)`. The setup runs it after the default identity's sign-in. It reads the tenant again for up to 15 s, because a single-page app shows it after the load event. A page still not in the identity's home then throws `TENANT_MISMATCH` (`capabilities/headers.ts:23`), naming the identity, the tenant it landed in and its home, instead of a missing row after a long wait.
- `capabilities/tenant.ts:17`: `apiHeadersOf(identity)`. Each identity's `api` carries its home tenant's headers, then its own `apiHeaders` from `identities.ts`, which win on a clash (`capabilities/headers.ts:17`). Asking for a tenant's headers while `adapter.tenant` is not filled throws `CAPABILITY_NOT_ADAPTED: tenant`, so a call never goes quietly to the default tenant.

## Adapter

`adapter.tenant` (`capabilities/types.ts:18`):

- `current(page)`: the tenant the page shows now (a header label, a URL segment, a stored key).
- `choose(page, name)`: the app's own picker or switcher.
- `apiHeaders(name)`: headers the back end needs per tenant, besides the token. This is the one home of a tenant header; `identities.ts` `apiHeaders` holds only a header tied to the login itself (a shard).

An app with no tenants uses `singleTenant()` (`capabilities/presets.ts:22`).

## Traps

- **A selected tenant kept in sessionStorage** is lost by a saved state. Name the key in `E2E_SESSION_KEYS`; `support/page-prep.ts` restores it once per tab.
- **A picker whose search matches its own "results for" heading first.** Search a short, unique part of the name, then click the listed item, never the first text match.
- **A back end that needs a tenant or shard header** besides the token: `apiHeaders`, never typed into a spec.
- **`user.records`, `user.lookup` and `user.api` act in the identity's home tenant**, even after `user.tenant.choose`. A spec that writes in another tenant uses an identity whose `home` is that tenant (`asIdentity`), so its records and the teardown's sweep act there; a record made through `choose` lands in the home and the screen shows no row.
- **A tenant missing from the picker** is the identity's scope (`environment.md`, Identities), never a reason to switch accounts.
- **A switch that needs a reload** to refetch its data. Make the reload part of `choose`, so every spec gets it.
