#!/usr/bin/env node
// `npm run smoke`, `npm run area -- @<area>`, `npm run run -- <playwright args>`: one way to run the kit. It runs
// Playwright hidden, writes the console log as UTF-8 beside the invocation's results (never into the kit), redacts
// the passwords from it, and prints only the summary and the failures (R-OPS-02). The saved logins and the scrub
// reporter come from the config, so a run through here reuses each login and leaves no password behind.
//   npm run run -- specs/tickets/<KEY> --repeat-each 3
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { spawnSync } from 'node:child_process';
import { passwordEnvs, scrubFile, secretsOf } from '../support/scrub.mjs';

const KIT = path.resolve(import.meta.dirname, '..');
const run = process.env.E2E_RUN ?? new Date().toISOString().replace(/[-:.]/g, '').slice(0, 15) + '-' + process.pid;
// The same defaults as support/env.ts; the scaffold writes the project id.
const project = process.env.E2E_PROJECT ?? '{project}';
const state = process.env.E2E_STATE_DIR ?? path.join(os.tmpdir(), 'eos', 'e2e-kit', project);
const out = process.env.E2E_OUT ?? path.join(state, 'out', run);
fs.mkdirSync(out, { recursive: true });

const cli = path.join(KIT, 'node_modules', '@playwright', 'test', 'cli.js');
const r = spawnSync(process.execPath, [cli, 'test', ...process.argv.slice(2)], {
  cwd: KIT,
  env: { ...process.env, E2E_RUN: run, E2E_OUT: out },
  encoding: 'utf8',
  windowsHide: true,
  maxBuffer: 64 * 1024 * 1024,
});
const log = path.join(out, 'console.log');
fs.writeFileSync(log, `${r.stdout ?? ''}${r.stderr ?? ''}`, 'utf8');
scrubFile(log, secretsOf(process.env, passwordEnvs(process.env)));

// The summary: Playwright's own last lines and each failure's first error line, from the scrubbed log.
const lines = fs.readFileSync(log, 'utf8').split(/\r?\n/);
const failures = lines.filter((l) => /^\s+\d+\) /.test(l) || /^\s+(Error|TimeoutError|expect\()/.test(l)).slice(0, 20);
const tail = lines.filter((l) => /^\s+\d+ (passed|failed|flaky|skipped|did not run)/.test(l));
console.log([...failures, ...tail, `log: ${log}`, `results: ${path.join(out, 'results.json')}`].join('\n'));
process.exit(r.status ?? 1);
