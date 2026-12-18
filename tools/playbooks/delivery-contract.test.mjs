// Plan 099: bug-resolution, feature-development and ticket-tester run on one contract (boundaries, the proof at the
// end, the loop brake, the agent's freedoms) and no tool gate. Pins only those essentials. Offline, read-only.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const PB = path.join(ROOT, 'playbooks');
const read = (...p) => fs.readFileSync(path.join(PB, ...p), 'utf8');
const PLAYBOOKS = ['bug-resolution', 'feature-development', 'ticket-tester'];

function walk(dir) {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    const p = path.join(dir, e.name);
    return e.isDirectory() ? walk(p) : e.name.endsWith('.md') ? [p] : [];
  });
}

test('the contract has its five sections', () => {
  const c = read('_shared', 'delivery-contract.md');
  for (const h of ['## 1. Boundaries', '## 2. Proof at the end', '## 3. Loop brake', '## 4. What you decide', '## 5. Stops and sheets']) {
    assert.ok(c.includes(h), h);
  }
});

test('the loop brake caps review at 2 rounds and sends a new-vector High to the owner', () => {
  const c = read('_shared', 'delivery-contract.md');
  const brake = c.slice(c.indexOf('## 3. Loop brake'), c.indexOf('## 4.'));
  assert.match(brake, /at most 2 rounds/);
  assert.match(brake, /\*\*new vector\*\*[\s\S]*goes to the owner as a scope question/);
});

test('each delivery playbook stands on the contract', () => {
  for (const name of PLAYBOOKS) {
    const s = read(name, 'SKILL.md');
    assert.ok(s.includes('shared/delivery-contract.md'), `${name}: names the contract`);
    assert.match(s, /^## Done when$/m, `${name}: Done when`);
    assert.match(s, /^## Specific boundaries$/m, `${name}: Specific boundaries`);
    assert.ok(!fs.existsSync(path.join(PB, name, 'references')), `${name}: no references folder`);
    assert.ok(!fs.existsSync(path.join(PB, name, 'assets')), `${name}: no assets folder`);
  }
});

test('no playbook text names a removed proof tool or gate check', () => {
  const removed = /verify\.mjs|proof\.mjs|ci-suite\.mjs|checks\.mjs (g1|g4|ac|design|review|proof|verdict|brief)\b/;
  const hits = walk(PB).filter((f) => removed.test(fs.readFileSync(f, 'utf8'))).map((f) => path.relative(ROOT, f));
  assert.deepEqual(hits, []);
});

test('records go in one batch per owner stop and the run closes in one call (plan 101)', () => {
  const c = read('_shared', 'delivery-contract.md');
  const decide = c.slice(c.indexOf('## 4. What you decide'), c.indexOf('## 5.'));
  assert.match(decide, /at each owner stop[^\n]*one `node "\$EOS_CORE\/tools\/run-state\/ledger\.mjs" append <run> --batch` call/);
  assert.match(decide, /ledger\.mjs" close <run> done --final <file>`/);
});
