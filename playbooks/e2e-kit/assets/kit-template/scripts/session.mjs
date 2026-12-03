#!/usr/bin/env node
// `npm run session -- <identity>`: a saved login the browser tool loads by path (plan 071). It runs the session setup
// through the runner (a fresh saved login is reused, a stale one signs in again, the home tenant is checked), which
// also writes an init script with what a saved login cannot keep (page prep, the sessionStorage keys). It prints the
// target, both paths and the code for the browser tool's run-code action; no value from either file is printed.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';

const name = process.argv[2];
if (!name) {
  console.error('usage: npm run session -- <identity>   (an identity of identities.ts)');
  process.exit(2);
}
const KIT = path.resolve(import.meta.dirname, '..');
const r = spawnSync(process.execPath, [path.join(KIT, 'scripts', 'run.mjs'), '--project=session'], {
  cwd: KIT,
  env: { ...process.env, E2E_SESSION_IDENTITY: name },
  stdio: 'inherit',
  windowsHide: true,
});
if (r.status !== 0) process.exit(r.status ?? 1);

// The same defaults as support/env.ts; the scaffold writes the project id.
const target = process.env.E2E_BASE_URL ?? 'http://localhost:3000';
const project = process.env.E2E_PROJECT ?? '{project}';
const stateDir = process.env.E2E_STATE_DIR ?? path.join(os.tmpdir(), 'eos', 'e2e-kit', project);
const site = new URL(target).host.replace(/[^\w.-]/g, '_');
const state = path.join(stateDir, 'auth', site, `${name}.json`);
const init = state.replace(/\.json$/, '.mcp.js');
for (const f of [state, init]) if (!fs.existsSync(f)) { console.error(`session: ${f} was not written`); process.exit(1); }
console.log([
  `target: ${target}`,
  `state: ${state}`,
  `init: ${init}`,
  'login code, for the browser tool\'s run-code action, before the first navigation:',
  `async (page) => { await page.context().setStorageState(${JSON.stringify(state)}); await page.context().addInitScript({ path: ${JSON.stringify(init)} }); }`,
].join('\n'));
