// Every value the kit reads from the environment, in one place. Values come from the process or the user's environment,
// never from a file of the kit: the project's environment.md names the variables, never their values.
import os from 'node:os';
import path from 'node:path';

/** The project id the kit belongs to; the scaffold writes it. */
export const PROJECT = process.env.E2E_PROJECT ?? '{project}';

/** A variable the run cannot go on without: its absence is a blocker to ask about, never a value to guess. */
export function required(name: string): string {
  const value = process.env[name];
  if (!value) throw new Error(`missing env var ${name}: see the project's environment.md (Test identities and roles)`);
  return value;
}

/** The target a run gets when it names none: `build` writes here the map's default target for browser proofs (a
 * deployed test environment, or the local stack), so the README, the runner and the specs agree. */
export const DEFAULT_TARGET = 'http://localhost:3000';
/** The app under test: a local stack from any worktree, or a deployed environment. */
export const BASE_URL = process.env.E2E_BASE_URL ?? DEFAULT_TARGET;
/** The API the helpers call; defaults to the app's own origin. */
export const API_URL = process.env.E2E_API_URL ?? BASE_URL;

/** One id per Playwright invocation, set once by the runner and inherited by its workers. */
process.env.E2E_RUN ??= new Date().toISOString().replace(/[-:.]/g, '').slice(0, 15) + '-' + process.pid;
export const RUN = process.env.E2E_RUN;

/** The origin a saved login belongs to: a login saved on one site is not valid on another. */
export const SITE = new URL(BASE_URL).host.replace(/[^\w.-]/g, '_');

/** Machine-local state, outside the kit and the Vault: login state per site and identity, output per invocation
 * (Playwright empties its output folder when it starts, and several sessions share one kit). */
export const STATE_DIR = process.env.E2E_STATE_DIR ?? path.join(os.tmpdir(), 'eos', 'e2e-kit', PROJECT);
export const OUT_DIR = process.env.E2E_OUT ?? path.join(STATE_DIR, 'out', RUN);
export const statePath = (identity: string) => path.join(STATE_DIR, 'auth', SITE, `${identity}.json`);
/** Where `data.record` writes an invocation's records, so its teardown, or a later one, sweeps them. */
export const madeFile = (run: string = RUN) => path.join(STATE_DIR, 'made', SITE, `${run}.jsonl`);

/** How long a saved login is trusted before the session probe runs again (minutes). */
export const STATE_TTL_MIN = Number(process.env.E2E_STATE_TTL_MIN ?? 45);

/** A prefix for every record a spec creates, so cleanup by tag finds what this run left on a shared environment. */
export const RUN_TAG = process.env.E2E_RUN_TAG ?? `zz-e2e-${RUN}`;
