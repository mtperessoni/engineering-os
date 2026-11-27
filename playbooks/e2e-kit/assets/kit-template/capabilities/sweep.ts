// The teardown's sweep over a set of record kinds. Type imports only, so a plain Node test can run it; `sweep` in
// ./records.ts calls it with the adapter's kinds.
import type { APIRequestContext } from '@playwright/test';
import type { RecordKind } from './types';

/** What `data.record` writes, so a later teardown removes a record a killed run never cleaned. `identity` is who made
 * it (absent in files written before it existed: the sweep identity). */
export type Made = { kind: string; id: string; run: string; identity?: string };

/** The API as an identity, from its saved login and in its home tenant; `undefined` asks for the sweep identity. It
 * resolves to `undefined` when that identity has no saved login. */
export type ApiOf = (identity?: string) => Promise<APIRequestContext | undefined>;

/** Removes every recorded record whose kind is known, with the login of the identity that made it (a record made in
 * another tenant answers 404 to anyone else, and would read as removed), and every record of a kind with `tagged` whose
 * name carries the tag followed by `-` (so run `…-12` never matches run `…-123`). A recorded entry it cannot remove (an
 * unknown kind, no saved login, a `false` or a thrown remove) is returned in `left`, kept for a later sweep; a failing
 * `tagged` search is skipped, never fatal, so the recorded entries are still handled. */
export async function sweepKinds(
  apiOf: ApiOf,
  tag: string,
  made: Made[],
  kinds: Record<string, RecordKind>,
): Promise<{ removed: number; left: Made[] }> {
  let removed = 0;
  const left: Made[] = [];
  const gone = (k: RecordKind, api: APIRequestContext, id: string | number) => k.remove(api, id).catch(() => false);
  // An identity renamed away, a bad state file or an unadapted home makes `apiOf` throw: the entry is kept, never fatal,
  // or every later teardown would fail on the same file.
  const apiFor = (who?: string) => Promise.resolve().then(() => apiOf(who)).catch((e: unknown) => {
    console.warn(`sweep: no API for ${who ?? 'the sweep identity'}: ${e}`);
    return undefined;
  });
  for (const m of made) {
    const k = kinds[m.kind];
    const api = k ? await apiFor(m.identity) : undefined;
    if (k && api && (await gone(k, api, m.id))) removed++;
    else left.push(m);
  }
  const api = await apiFor();
  if (!api) return { removed, left };
  for (const [kind, k] of Object.entries(kinds)) {
    if (!k.tagged) continue;
    const found = await k.tagged(api, `${tag}-`).catch((e: unknown) => {
      console.warn(`sweep: searching ${kind} by tag failed: ${e}`);
      return [];
    });
    for (const r of found) if (await gone(k, api, r.id)) removed++;
  }
  return { removed, left };
}
