// The teardown project: sweeps what a run left behind, found by the run tag every created record carries and by the
// ids `data.record` wrote. Each spec already cleans its own records through the `data` fixture; this catches a spec
// that died before its cleanup, and the records of an earlier invocation that was killed before its own teardown.
// It calls the API with the saved login the setup made, never a new sign-in: a sweep that signed in by password added
// a login to every invocation (plan 067 eval).
import fs from 'node:fs';
import path from 'node:path';
import { test as teardown, type APIRequestContext } from '@playwright/test';
import { RUN, RUN_TAG, madeFile, statePath } from '../support/env';
import { apiAs } from '../api/client';
import { sweep, type Made } from '../capabilities/records';
import { apiHeadersOf } from '../capabilities/tenant';
import { DEFAULT_IDENTITY, identity } from '../identities';

/** The identity whose rights can delete what specs create; the default one unless the catalog says otherwise. */
const SWEEP_IDENTITY = process.env.E2E_SWEEP_IDENTITY ?? DEFAULT_IDENTITY;
/** Another invocation's record file is an orphan only past this age: younger, its run may still be using them. */
const ORPHAN_MIN = 120;

/** Reads a record file another session's teardown may be removing at this moment; a vanished file reads as none. A
 * line that does not parse (half a line from a runner killed while writing) is skipped, never the whole file. */
function readMade(file: string): Made[] | null {
  let text: string;
  try {
    if (file !== madeFile(RUN) && Date.now() - fs.statSync(file).mtimeMs <= ORPHAN_MIN * 60_000) return null;
    text = fs.readFileSync(file, 'utf8');
  } catch {
    return null;
  }
  return text.split('\n').filter(Boolean).flatMap((l) => {
    try {
      return [JSON.parse(l) as Made];
    } catch {
      return [];
    }
  });
}

teardown(`sweep records tagged ${RUN_TAG}`, async ({ playwright }) => {
  if (!fs.existsSync(statePath(SWEEP_IDENTITY))) {
    teardown.info().annotations.push({ type: 'sweep', description: `skipped: no saved login for ${SWEEP_IDENTITY}` });
    return;
  }
  const dir = path.dirname(madeFile());
  const read = (fs.existsSync(dir) ? fs.readdirSync(dir) : []).map((f) => path.join(dir, f)).map((f) => [f, readMade(f)] as const).filter(([, m]) => m !== null);
  const made = read.flatMap(([, m]) => m ?? []);
  // One API per identity that made a record, from its saved login and in its home tenant: a record made in another
  // tenant answers 404 to anyone else. An identity with no saved login keeps its entries for a later sweep.
  const apis = new Map<string, Promise<APIRequestContext | undefined>>();
  const apiOf = (who: string = SWEEP_IDENTITY) => {
    if (!apis.has(who)) {
      const file = statePath(who);
      apis.set(who, fs.existsSync(file) ? apiAs(playwright, file, apiHeadersOf(identity(who))) : Promise.resolve(undefined));
    }
    return apis.get(who)!;
  };
  try {
    const { removed, left } = await sweep(apiOf, RUN_TAG, made);
    // Only what the sweep handled is dropped; what it left stays in this run's file, an orphan for a later sweep.
    for (const [f] of read) fs.rmSync(f, { force: true });
    if (left.length) fs.writeFileSync(madeFile(RUN), left.map((m) => JSON.stringify(m)).join('\n') + '\n');
    teardown.info().annotations.push({ type: 'sweep', description: `${removed} removed, ${left.length} kept` });
  } finally {
    for (const api of apis.values()) await (await api.catch(() => undefined))?.dispose();
  }
});
