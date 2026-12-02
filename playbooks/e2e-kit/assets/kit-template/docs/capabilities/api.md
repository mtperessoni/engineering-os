# api

Read when: a spec makes or checks data through the API, or a back-end ticket (a resolver, a permission, a validation) is proved with no browser (`@api`).

## Interface

`capabilities/api.ts:7`:

- `user.api.raw` is the `APIRequestContext` for REST, signed in as the spec's identity from its saved login: cookies, plus the bearer token `authHeaders` (`api/client.ts`) reads from the saved state.
- `user.api.gql(QUERY, variables)` posts one GraphQL operation; `user.api.gql<T>(...)` types its data. It throws on a transport error or any GraphQL error, so a spec fails at its setup with the server's message, not later on a selector.
- Another identity: `(await asIdentity('<identity>')).user.api`.
- A second GraphQL server (writes on one service, reads on another): `user.api.gql(QUERY, variables, '<server>')`, the server named in `adapter.api.servers`; an unnamed server throws `UNKNOWN_SERVER`. A second REST origin: `apiAs(playwright, state, headers, baseURL)` in `api/client.ts`.

Keep each operation the kit uses as a named constant in `api/<area>.ts`, beside its helper. A spec imports the helper, or uses `user.records`, never the operation text.

## Adapter

`adapter.api` (`capabilities/types.ts:63`): `graphqlPath` when it is not `/graphql`, and `servers` when the back end has more than one GraphQL server, each by name with its `graphqlPath` and, on another origin, its `url`. Where the token is stored is `E2E_TOKEN_KEY` (see [sign-in.md](sign-in.md)); per-tenant headers are `adapter.tenant.apiHeaders` (see [tenant.md](tenant.md)), and a header tied to the login itself is `apiHeaders` in `identities.ts`.

## A spec with no browser

Tag it `@api` and use only `user.api` and `user.records`. Assert the response's status and shape and read the record back. The only browser of the invocation is the setup's probe of the saved login. For each operation, cover:
- the success path of each criterion;
- an invalid input;
- a missing resource;
- a role without the right, whose response must carry no data.

## Traps

- **A 401 after a saved login**: the state expired, or the token is not where `authHeaders` reads it. Run the smoke.
- **A GraphQL error naming a field**: the schema at the target differs from the branch. Check which build the target serves before changing the spec.
- **A client error policy that turns a partial error into an empty list**: read the response in the trace before calling a spec flaky.
