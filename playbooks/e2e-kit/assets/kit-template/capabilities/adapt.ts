// The adapter's "not yet" value. A section of `adapter/index.ts` no run has proved stays `notAdapted('<capability>')`:
// the first spec that uses it fails at the harness, naming the field to fill and its doc, never later at a selector.
// `npm run check` lists these sections. This file imports nothing, so a plain Node test can load it.

const NOT_ADAPTED = Symbol.for('e2e-kit.notAdapted');

/** A placeholder for an adapter section: any field read throws `CAPABILITY_NOT_ADAPTED: <capability>.<field>`. */
export function notAdapted<T extends object>(capability: string): T {
  return new Proxy({} as T, {
    get(_target, field) {
      if (field === NOT_ADAPTED) return capability;
      // A symbol (printing, iterating) or `then` (awaiting) is not a use: answer as an empty object would.
      if (typeof field === 'symbol' || field === 'then') return undefined;
      throw new Error(
        `CAPABILITY_NOT_ADAPTED: ${capability}.${field}: fill it in adapter/index.ts (docs/capabilities/${capability}.md)`,
      );
    },
  });
}

/** False for a `notAdapted` placeholder, true for a real section. */
export function isAdapted(section: unknown): boolean {
  return !(section && typeof section === 'object' && (section as Record<symbol, unknown>)[NOT_ADAPTED]);
}
