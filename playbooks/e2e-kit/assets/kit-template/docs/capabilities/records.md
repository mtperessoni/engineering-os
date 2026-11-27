# records

Read when: a spec changes a record, needs one it can delete, or a run left records behind.

## Interface

`capabilities/records.ts:18`:

- `user.records.create('<kind>', fields?)` makes the record through the API. Its name carries the run tag unless `fields.name` is given, and the result's `name` is that name, whatever field the app stores it in. Its id is written where the teardown finds it, and its delete runs even when the spec fails, before the identity's API is disposed.
- `user.records.read(kind, id)`, `update(kind, id, fields)`, `remove(kind, id)`.
- `capabilities/records.ts:58`: `sweep`, which the teardown runs (`capabilities/sweep.ts:12`). It removes every recorded id of a known kind, plus every record of a kind with `tagged` whose name carries the run tag. What it cannot remove stays for a later sweep; a failing `tagged` search is skipped.

```ts
const ticket = await user.records.create('ticket', { priority: 'high' });
await user.nav.to('tickets');
await expect(app.table.row(ticket.name)).toBeVisible();
```

## Adapter

`adapter.records` (`capabilities/types.ts:45`), one entry per kind specs make:

- `create(api, { name, ...fields })` maps `name` to the record's own field (`title`, `label`).
- `remove(api, id)` returns true when the record is gone, a 404 included.
- `read`, `update` and `tagged` are optional. Add `tagged` when the API can search by name, so a killed run's records are found by tag.

The calls themselves (a REST path, a GraphQL mutation) live in `api/<area>.ts`, and the adapter calls them.

## Traps

- **The teardown's sweep calls the API as `E2E_SWEEP_IDENTITY`, in its home tenant.** A record a killed run made in another tenant answers 404 there, which counts as removed, so it is left behind unnoticed: make the sweep identity one that reaches every tenant specs write in, or keep specs that write in one tenant.
- **Shared seed is read, never changed.** Another session's run reads it too. Change only a record the spec made.
- **Cleanup in a `finally` never runs when the runner is killed** at a timeout. That is why `create` records each id for the teardown's sweep.
- **A client cache keyed by id** merges two records that share a nested id. Cloned test data needs distinct nested ids.
- **A write on a deployed environment** happens only when the run's brief allows it. Otherwise the row is proved on a local stack.
