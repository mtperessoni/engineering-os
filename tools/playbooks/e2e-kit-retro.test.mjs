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

test('additive changes apply behind the gates; a change to existing code goes to the owner', T, () => {
  const r = retro();
  assert.match(r, /changes a line of code that exists[^\n]*owner/);
});

test('the retro works in the run\'s kit worktree and merges it into the kit by rebase, logged, without disturbing another session', T, () => {
  const r = retro();
  // Review 1/5: a delete through the junction would empty the kit's install for every session. Plan 078 (A-8): the
  // tool holds the unlink-before-remove order (kit-retro-clone.test.mjs); the retro routes the removal through it. Plan 079:
  // the run works in a worktree of the kit (made by git), so only the close end of the tool applies.
  assert.match(r.split('**Clean up.**')[0], /git -C <kit> worktree add/);
  assert.match(r.split('**Clean up.**')[1], /kit-retro-clone\.mjs" close <kit> <worktree>/);
  assert.match(read('playbooks', 'e2e-kit', 'references', 'architecture.md'), /the run's kit worktree/);
  assert.match(r, /--ff-only/);
  assert.match(r, /\[R-OPS-01\]/);
});

test('a tracked suite, an evaluation and a gap in Core each take their own path', T, () => {
  const r = retro();
  assert.match(r, /tracked suite[^\n]*only the catalog/);
  assert.match(r, /\[R-PROJ-01\]/);
});

test('review 2026-11-27: the retro fits every playbook that reaches it, and its commit has its own exception', T, () => {
  const r = retro();
  // Plan 078: the guards (no gate writes on a shared environment, no file of another session moved), not their wording.
  assert.match(r, /local stack only/);
  assert.match(r, /deployed environment applies only docs, catalog lines/);
  assert.match(r, /differs blocks the merge[^\n]*never move or delete it/);
  // Plan 076: R-SCOPE-01's standing yeses are listed in rules/index.md.
  assert.match(read('rules', 'index.md').split('\n').find((l) => l.startsWith('- **R-SCOPE-01, standing yeses.**')), /[Kk]it retro[^\n]*without a further yes, never to a client repository/);
});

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

// Plan 075 slice 10b: the kit's guides name a component library, an API protocol and one product's domain word only generically.
test('the kit guides name no component library, API protocol or one product\'s domain word', T, () => {
  const refs = path.join(CORE, 'playbooks', 'e2e-kit', 'references');
  const text = (f) => fs.readFileSync(path.join(refs, f), 'utf8');
  // The generic passages stay, so each absence below is checked against text that still covers the trap (review round 4).
  assert.match(text('ui-traps.md'), /offscreen copy/);
  assert.match(text('api-kit.md'), /REST service/);
  assert.match(text('harvest.md'), /Support candidates/);
  assert.match(text('architecture.md'), /## 3\. Logins/);
  assert.doesNotMatch(text('ui-traps.md'), /Ant Design|rc-select|property's or tenant's|Field kit eval, 2026-12-02/);
  assert.doesNotMatch(text('harvest.md'), /property or tenant|tenant, property/);
  for (const f of ['api-kit.md', 'architecture.md']) assert.doesNotMatch(text(f), /GraphQL error|GraphQL client|GraphQL call|BFF/, f);
});
