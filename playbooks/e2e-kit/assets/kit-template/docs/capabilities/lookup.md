# lookup

Read when: a spec needs a record that already exists in a given state (a seeded room, a user with a role, a job in progress), or a run meets `DATA_MISSING`.

## Interface

`capabilities/lookup.ts:8`:

- `user.lookup.find('<kind>', where)` returns the first record matching `where`. When none matches it throws `DATA_MISSING`: a data gap to report, never a selector to fix.
- `user.lookup.findOrCreate('<kind>', where, fields?)` returns the found record, or makes one with `user.records.create` (cleaned up like any made record).

```ts
const ticket = await user.lookup.find('ticket', { title: 'Badge broken #162', status: 'Open' });
```

## Adapter

`adapter.lookup` (`capabilities/types.ts:59`): one finder per kind, `(api, where) => record | undefined`. A finder queries each run. The area's Data section (`npm run brief -- <area>`, `areas/<tag>.md`) names which kinds exist and which must be made.

A slot that holds one active record at a time (a room with one open job, a seat, a calendar hour) gets a finder that honours `{ free: true }`: `user.lookup.find('<slot kind>', { free: true })` returns a slot with no active record, and the record kind's `create` uses it by default (see [records.md](records.md), Traps).

## Traps

- **A pinned id** breaks when the environment regenerates its data (daily, per deploy). Find by a query each run.
- **A status predicate**: a cancelled record may still carry a completion date. Check the status field, not a date.
- **Hunting by hand.** Paging through an environment for a record that fits cost a past run 10 minutes for one row. When the area's Data section says the kind is missing, make it with `user.records.create`.
