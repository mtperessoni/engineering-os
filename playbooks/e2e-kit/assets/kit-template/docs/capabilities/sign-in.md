# sign-in

Read when: a login fails, a saved session is not trusted, or the app's sign-in changed (a new form, a redirect to an identity provider).

A spec never signs in: the `setup` project and `asIdentity` do, once per identity and site, and reuse the saved state while the probe passes ([../login-and-identities.md](../login-and-identities.md)).

## Interface

- `capabilities/sign-in.ts:10`: `signIn(page, who)` fills the identity's credentials from its env vars, waits for the probe (60 s), then lands on the identity's `home` tenant. A refused credential throws `login rejected for <ENV_VAR>`: a blocker for the owner, never retried.
- `capabilities/sign-in.ts:19`: `isSignedIn(page)`, the session probe.

## Adapter

`adapter.signIn` (`capabilities/types.ts:8`):

- `start`: where signing in begins (default `/`).
- `submit(page, { user, password }, who)`: everything from the start page to a submitted sign-in, including a redirect to an identity provider and back.
- `signedIn(page)`: a locator visible only when signed in (a sign-out button, the user's name). The preset matches only sign-out and log-out. An "account" button is never the default, because a sign-in page's "Create account" would pass; pass `signedIn` when the app shows something else.

`formSignIn({ user, password, submit, signedIn })` (`capabilities/presets.ts:7`) covers the app's own form, each field found by label or name. An identity-provider redirect writes its own `submit`: fill the provider's fields, then wait for the app's URL.

## Traps

- **A reload right after sign-in** recreates a socket or a client cache that some screens depend on. Reach the screen through `user.nav.to`, not a second `goto` of the same page.
- **A token the app keeps only in sessionStorage** is not in a saved state. Name its key in `E2E_SESSION_KEYS`, so `support/page-prep.ts` keeps and restores it.
- **A token inside a stored JSON response** (an OAuth response, a mobile wrapper's storage key): `E2E_TOKEN_KEY` names the key, and `authHeaders` reads `access_token` from it.
- **A sign-in port bound to the identity provider.** A front end on another port fails with a redirect or CORS error and never a clear message. The project's `environment.md` names the port.
