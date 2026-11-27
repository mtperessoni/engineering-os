// Teardown steps, run newest first. No imports, so a plain Node test can run it. Each closer is added right after what
// it closes is opened, so a later step that throws leaks nothing; one closer that throws never skips the others.
export type Closer = () => Promise<unknown>;

export function closers(): { add: (c: Closer) => void; run: (label: string) => Promise<void> } {
  const list: Closer[] = [];
  return {
    add: (c) => void list.push(c),
    run: async (label) => {
      for (const c of list.splice(0).reverse()) await c().catch((e) => console.warn(`${label}: ${e}`));
    },
  };
}
