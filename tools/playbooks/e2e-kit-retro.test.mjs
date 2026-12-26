// Tests for plan 068 D13: every run that proves through a bound e2e kit ends with a Kit retro that adds to the kit
// what the run lacked (docs, catalog lines, page objects, adapter sections, a regression spec), behind the kit's
// gates, so each run leaves the next one faster. Offline: reads the playbook and rule files only.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';

const T = { timeout: 20000 };
const CORE = path.resolve(import.meta.dirname, '..', '..');
const read = (...p) => fs.readFileSync(path.join(CORE, ...p), 'utf8');
const retro = () => read('playbooks', 'e2e-kit', 'references', 'retro.md');

test('the template ships the log the retro and the harvest append to, and keeps installs and output out of the kit git', T, () => {
  const T2 = path.join(CORE, 'playbooks', 'e2e-kit', 'assets', 'kit-template');
  const log = fs.readFileSync(path.join(T2, 'harvest-log.md'), 'utf8');
  assert.match(log, /^# Harvest log/m);
  assert.match(log, /retro/);
  const ignore = fs.readFileSync(path.join(T2, '.gitignore'), 'utf8').split(/\r?\n/);
  for (const p of ['node_modules/', '.env', 'test-results/', 'playwright-report/']) assert.ok(ignore.includes(p), p);
});

test('the kit template check prints cross-ticket imports, fixed-time waits and an untracked ticket folder, and exits 0', T, () => {
  const kit = fs.mkdtempSync(path.join(os.tmpdir(), 'e2e-kit-harvest-'));
  try {
    const git = (...a) => spawnSync('git', ['-C', kit, ...a], { encoding: 'utf8', windowsHide: true });
    fs.mkdirSync(path.join(kit, 'scripts'));
    for (const k of ['A-1', 'B-2']) fs.mkdirSync(path.join(kit, 'specs', 'tickets', k), { recursive: true });
    fs.copyFileSync(path.join(CORE, 'playbooks', 'e2e-kit', 'assets', 'kit-template', 'scripts', 'check-kit.mjs'), path.join(kit, 'scripts', 'check-kit.mjs'));
    fs.writeFileSync(path.join(kit, 'catalog.md'), '# Catalog\n');
    fs.writeFileSync(path.join(kit, 'specs', 'tickets', 'B-2', 'helper.ts'), "export const wait = () => new Promise((r) => setTimeout(r, 2000));\n");
    fs.writeFileSync(path.join(kit, 'specs', 'tickets', 'A-1', 'a.spec.ts'), "import { wait } from '../B-2/helper';\nawait wait();\n");
    git('init', '-q');
    git('add', 'scripts', 'catalog.md', 'specs/tickets/B-2');
    const r = spawnSync(process.execPath, [path.join(kit, 'scripts', 'check-kit.mjs')], { encoding: 'utf8', windowsHide: true });
    assert.equal(r.status, 0, r.stderr);
    assert.match(r.stdout, /harvest: specs.tickets.A-1.a\.spec\.ts:1: imports another ticket folder \(B-2\)/);
    assert.match(r.stdout, /harvest: specs.tickets.B-2.helper\.ts:1: fixed-time wait/);
    assert.match(r.stdout, /harvest: specs\/tickets\/A-1: ticket folder not tracked/);
    assert.doesNotMatch(r.stdout, /B-2: ticket folder not tracked/);
  } finally {
    fs.rmSync(kit, { recursive: true, force: true });
  }
});
