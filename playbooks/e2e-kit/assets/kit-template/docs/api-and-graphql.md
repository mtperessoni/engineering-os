# API and GraphQL

Read when: a spec makes its data through the API, or a ticket of a back-end service is proved with no browser (`@api`).

## The API from a spec

- The `api` fixture is an `APIRequestContext` signed in as the default identity from its saved state (cookies, and a bearer token when the state holds one; `authHeaders` in `api/client.ts` says where the token is read from and is adapted once per project). Another identity: `(await asIdentity('admin')).api`.
- GraphQL: `await gql<T>(api, QUERY, variables)` posts to `/graphql` (another path as its last argument) and throws on a transport error or any GraphQL error, so a spec fails at its setup with the server's message, not later on a selector.

```ts
const CREATE = `mutation ($input: CreateThingInput!) { createThing(input: $input) { id name } }`;
const { createThing } = await gql<{ createThing: { id: string } }>(api, CREATE, { input: { name: data.name('thing') } });
data.track(() => gql(api, `mutation ($id: ID!) { deleteThing(id: $id) }`, { id: createThing.id }));
```

- Keep each operation the kit uses as a named constant in `api/`, beside its helper; a spec imports the helper, not the operation text.

## A spec with no browser

A back-end ticket (a resolver, a permission, a validation) is proved through the API alone: tag it `@api`, use only `api` or `request`, and assert the response's status, shape and the record read back. It runs in the same project and reuses the same saved logins; the spec opens no page, and the only browser of the invocation is the setup's probe of the saved login. Per endpoint or operation: the success path of each criterion, an invalid input, a missing resource, and a role without the right, whose response must carry no data. A whole kit of this kind, for a service with no screens, is the skill's API-only shape.

## Errors that are not the assertion

A 401 after a saved login: the state expired or the token is not where `authHeaders` reads it; run the smoke. A GraphQL error naming a field: the schema at the target differs from the one the spec was written against, so check which build the target serves before changing the spec.
