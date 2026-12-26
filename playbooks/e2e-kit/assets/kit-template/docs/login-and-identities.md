# Logins and identities

Read when: a login fails, a spec needs a second role, or an identity is added to the kit.

## How a login is reused

- The `setup` project signs in the default identity once and saves its browser state to `<E2E_STATE_DIR>/auth/<site>/<identity>.json`, outside the kit. Every spec of the `specs` project starts from that state.
- The next invocation, from any session, trusts the saved state while it is younger than `E2E_STATE_TTL_MIN` (45 by default) and the session probe (`isSignedIn`, [capabilities/sign-in.md](capabilities/sign-in.md)) passes; otherwise it signs in once and saves again. The JSON report annotates each identity `login:<name>` `reused` or `signed in`.
- A state is per site: a login saved against one URL is not valid on another, so the base build signs in once for itself.
- The sweep in `setup/cleanup.teardown.ts` and the `api` fixture call the API with the saved state; nothing signs in by password per invocation.

## A second role in a spec

```ts
test('<a second role> sees …', async ({ asIdentity }) => {
  const other = await asIdentity('<identity>');   // a name in identities.ts; its own context, from its saved state
  await other.user.nav.to('<area>');
});
```

## A failing login

- `login rejected for <ENV_VAR>`: the app refused the credential. It is a blocker for the owner, never retried and never replaced by another account or role.
- `missing env var <NAME>`: the variable is not set in this process; the project's `environment.md` (Test identities and roles) names it.
- The login form changed: adapt `adapter.signIn` ([capabilities/sign-in.md](capabilities/sign-in.md)) through a harvest, then `npm run check` and the smoke; the next run's report shows the login `reused`.
- `TENANT_NOT_REACHED`: the identity signed in but cannot reach its `home` tenant. That is a scope problem, so check `environment.md`, Identities ([capabilities/tenant.md](capabilities/tenant.md)).
- A value kept in `sessionStorage` (a selected tenant, a token the app stores nowhere else) is not saved by Playwright: the kit keeps the keys `E2E_SESSION_KEYS` names beside the login and restores them once per tab (`support/page-prep.ts`). A key the area's file does not name yet goes in the run's report; a harvest, or a kit retro the owner asks for, adds it.

## Adding an identity

Add it to the map first (`environment.md`, Test identities and roles, env-var names only), then to `identities.ts` with its role and `home` (tenant or property it lands on), then run the smoke; the next run's report shows it `reused`. Its `passEnv` names the password with `PASS`, `PASSWORD` or `PWD` as a whole `_`-separated word (`E2E_PASS_ADMIN`, `QA_ADMIN_PWD`): the scrub reporter and `npm run run` redact the values of those variables only (`support/scrub.mjs`), so a password under another name would stay in the output.
