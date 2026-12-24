// lookup: finds a record that already exists in a given state (a seeded room, a user with a role, a job in progress),
// by a query each run, never a pinned id. Doc: docs/capabilities/lookup.md.
import type { APIRequestContext } from '@playwright/test';
import { adapter } from '../adapter';
import type { RecordsCapability } from './records';
import type { Rec, Where } from './types';

export type LookupCapability = {
  /** The first record of the kind matching `where`; fails `DATA_MISSING` when there is none, a data gap, not a selector. */
  find(kind: string, where: Where): Promise<Rec>;
  /** `find`, or a record made with `fields` (default: `where`) when none matches, cleaned up like any made record. */
  findOrCreate(kind: string, where: Where, fields?: Record<string, unknown>): Promise<Rec>;
};

export function lookupFor(api: APIRequestContext, records: RecordsCapability): LookupCapability {
  const finder = (kind: string) => {
    const f = adapter.lookup[kind];
    if (!f) throw new Error(`LOOKUP_NOT_ADAPTED: ${kind}: add a finder to adapter.lookup (docs/capabilities/lookup.md)`);
    return f;
  };
  return {
    async find(kind, where) {
      const found = await finder(kind)(api, where);
      if (!found) throw new Error(`DATA_MISSING: no ${kind} where ${JSON.stringify(where)}: make one with user.records.create, or see the Data lines of npm run brief -- <area>`);
      return found;
    },
    async findOrCreate(kind, where, fields = where) {
      return (await finder(kind)(api, where)) ?? records.create(kind, fields);
    },
  };
}
