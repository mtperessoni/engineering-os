# API versioning

Read this before changing the public API: routes, request bodies, response
shapes or status codes that clients outside this repository depend on.

## What is public

- Every route mounted in `src/app.ts` is public.
- Field names, status codes and error codes in responses are public.
- Internal helper functions and module internals are not.

## Versions

- The version is carried in the `Accept-Version` header, for example
  `Accept-Version: 2024-06-01`. A request without the header gets the oldest
  supported version.
- A version is a date. We support the three most recent versions.

## Compatible changes (no new version)

- Adding a new route.
- Adding an optional request field.
- Adding a field to a response.
- Adding a new error code to an existing status code, when clients already
  treat unknown codes as failures.

## Breaking changes (new version)

- Removing or renaming a field, route or error code.
- Changing the type or meaning of a field.
- Making an optional request field required.
- Changing the status code of an existing outcome.

## Process

1. Write the change behind the new version date in `src/shared/versions.ts`.
2. Keep the old behaviour for older versions until they leave the support
   window.
3. Add a line to `docs/history.md` under the release date.
4. Announce the removal date to clients at least 90 days ahead.

## Deprecation

- A deprecated route answers with a `Deprecation` header and a `Sunset` header
  holding the removal date.
- Deprecations are listed in the release notes and on the developer portal.

## Errors

- Errors are JSON: `{ "error": "<code>", "message": "<text>" }`.
- Codes are lower snake case and stable. The message may change at any time.

## Testing

- Each supported version has a contract test under `test/contract/`. A change
  to the API is not done until the contract tests for every supported version
  pass.
