// records: makes, reads, changes and removes a spec's own records through the API, each tagged, recorded and cleaned up
// even when the spec fails; and the teardown's sweep, generic over the adapter's kinds. Doc: docs/capabilities/records.md.
import type { APIRequestContext } from '@playwright/test';
import { adapter } from '../adapter';
import { isAdapted } from './adapt';
import { sweepKinds, type ApiOf, type Made } from './sweep';
import type { Rec, RecordKind } from './types';

export type { ApiOf, Made };

/** The `data` fixture's part this capability uses. */
export type DataRegistry = {
  name(what: string): string;
  track(cleanup: () => Promise<unknown>): void;
  record(kind: string, id: string | number): void;
};

export type RecordsCapability = {
  /** Makes a record of the kind with a tagged name (unless `fields.name` is given), records it and cleans it up. The
   * result always carries that `name`, whatever field the app stores it in. */
  create(kind: string, fields?: Record<string, unknown>): Promise<Rec & { name: string }>;
  read(kind: string, id: string | number): Promise<Rec>;
  update(kind: string, id: string | number, fields: Record<string, unknown>): Promise<Rec>;
  remove(kind: string, id: string | number): Promise<boolean>;
};

function kindOf(kind: string): RecordKind {
  const k = adapter.records[kind];
  if (!k) throw new Error(`RECORD_KIND_NOT_ADAPTED: ${kind}: add it to adapter.records (docs/capabilities/records.md)`);
  return k;
}

export function recordsFor(api: APIRequestContext, data: DataRegistry): RecordsCapability {
  return {
    async create(kind, fields = {}) {
      const k = kindOf(kind);
      const name = typeof fields.name === 'string' ? fields.name : data.name(kind);
      const rec = await k.create(api, { ...fields, name });
      data.record(kind, rec.id);
      data.track(() => k.remove(api, rec.id));
      return { ...rec, name };
    },
    async read(kind, id) {
      const k = kindOf(kind);
      if (!k.read) throw new Error(`RECORD_KIND_NOT_ADAPTED: ${kind}.read`);
      return k.read(api, id);
    },
    async update(kind, id, fields) {
      const k = kindOf(kind);
      if (!k.update) throw new Error(`RECORD_KIND_NOT_ADAPTED: ${kind}.update`);
      return k.update(api, id, fields);
    },
    remove: (kind, id) => kindOf(kind).remove(api, id),
  };
}

/** The teardown's sweep over the adapter's kinds (`./sweep.ts`); with `records` not adapted, every entry is kept. */
export async function sweep(apiOf: ApiOf, tag: string, made: Made[]): Promise<{ removed: number; left: Made[] }> {
  if (!isAdapted(adapter.records)) return { removed: 0, left: made };
  return sweepKinds(apiOf, tag, made, adapter.records);
}
