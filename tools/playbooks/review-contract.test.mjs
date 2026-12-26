// Plan 103 S4: pr-review, doc-audit and run-audit run on one short review contract (boundaries, records, loop brake, the agent's
// freedoms) by pointer to the delivery contract. Pins sections and gate IDs, never a sentence of method.
// Offline, read-only.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { GATE_MILESTONES } from '../cockpit/progress.mjs';

const ROOT = path.resolve(import.meta.dirname, '..', '..');
const PB = path.join(ROOT, 'playbooks');
const read = (...p) => fs.readFileSync(path.join(PB, ...p), 'utf8');
const NAMES = ['pr-review', 'doc-audit', 'run-audit'];

test('the gate IDs the cockpit keys on are named in the contract, and each exists in GATE_MILESTONES', () => {
  const c = read('_shared', 'review-contract.md');
  for (const [name, ids] of [['pr-review', ['G3.1', 'G4.1']], ['doc-audit', ['G3.1', 'G5.1']]]) {
    for (const id of ids) {
      assert.ok(c.includes(`\`${id}\``), `${name}: ${id} named in the contract`);
      assert.ok(id in GATE_MILESTONES[name], `${name}: progress.mjs keys on ${id}`);
    }
  }
});

test('each review playbook stands on the contract, has Specific boundaries and keeps no estimate or run clock', () => {
  for (const name of NAMES) {
    const s = read(name, 'SKILL.md');
    assert.ok(s.includes('shared/review-contract.md'), `${name}: names the contract`);
    assert.match(s, /^## Done when$/m, `${name}: Done when`);
    assert.match(s, /^## Specific boundaries$/m, `${name}: Specific boundaries`);
    assert.match(s, /^## Default flow$/m, `${name}: Default flow`);
    assert.doesNotMatch(s, /shared\/estimating\.md|shared\/run-clock\.md|\bstop_at_min\b/, `${name}: no estimate or run clock`);
    assert.doesNotMatch(s, /^## (?:S0|P\d)\b/m, `${name}: no S/P step headings`);
  }
});

test('the retired step and evidence-ID rituals are gone from the three playbooks', () => {
  const walk = (d) => fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(path.join(d, e.name)) : e.name.endsWith('.md') ? [path.join(d, e.name)] : []));
  const hits = NAMES.flatMap((n) => walk(path.join(PB, n))).filter((f) => /E-(?:S0|P\d)[.\w-]*|evidence ID|\bG[12]\.1 \(/.test(fs.readFileSync(f, 'utf8'))).map((f) => path.relative(ROOT, f));
  assert.deepEqual(hits, []);
});
