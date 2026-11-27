// The teardown's sweep over a set of record kinds. Type imports only, so a plain Node test can run it; `sweep` in
// ./records.ts calls it with the adapter's kinds.
import type { APIRequestContext } from '@playwright/test';
import type { RecordKind } from './types';

/** What `data.record` writes, so a later teardown removes a record a killed run never cleaned. */
export type Made = { kind: string; id: string; run: string };

/** Removes every recorded record whose kind is known, and every record of a kind with `tagged` whose name carries the
 * tag. A recorded entry it cannot remove (an unknown kind, a `false` or a thrown remove) is returned in `left`, kept for
 * a later sweep; a failing `tagged` search is skipped, never fatal, so the recorded entries are still handled. */
export async function sweepKinds(
  api: APIRequestContext,
  tag: string,
  made: Made[],
  kinds: Record<string, RecordKind>,
): Promise<{ removed: number; left: Made[] }> {
  let removed = 0;
  const left: Made[] = [];
  const gone = (k: RecordKind, id: string | number) => k.remove(api, id).catch(() => false);
  for (const m of made) {
    const k = kinds[m.kind];
    if (k && (await gone(k, m.id))) removed++;
    else left.push(m);
  }
  for (const [kind, k] of Object.entries(kinds)) {
    if (!k.tagged) continue;
    const found = await k.tagged(api, tag).catch((e: unknown) => {
      console.warn(`sweep: searching ${kind} by tag failed: ${e}`);
      return [];
    });
    for (const r of found) if (await gone(k, r.id)) removed++;
  }
  return { removed, left };
}
