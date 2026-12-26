// Plan 085 S7c: doc-audit, run-audit, alert-resolution, housekeeping and cron in the target shape. Structure and guards only
// (outcome-contract §6): the frontmatter trigger, the five contract pieces in order, each hard limit's mechanism named, the
// stops, every Know-how read present on disk, and the lanes and gates the cockpit reads. No sentence of method is pinned.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { knowHowRows } from './phase.mjs';
import { phasesOf } from '../cockpit/sources/core.mjs';

const T = { timeout: 5000 };
const CORE = path.resolve(import.meta.dirname, '..', '..');
const skill = (pb) => fs.readFileSync(path.join(CORE, 'playbooks', pb, 'SKILL.md'), 'utf8');
// plan 103: doc-audit and run-audit are on the lean model (shared/review-contract.md): Specific boundaries and a Default flow, no Stops section.
const LEAN = new Set(['doc-audit', 'run-audit']);
const section = (text, name) => text.split(new RegExp(`^## ${name}\\r?$`, 'm'))[1]?.split(/^## /m)[0] ?? '';

// The mechanism each playbook's hard limits name: a tool that refuses, or the guard that holds the limit.
const SKILLS = {
  'doc-audit': ['checks.mjs files', 'tools/doc-audit/check.mjs'],
  'run-audit': ['checks.mjs labels', 'calibrate.mjs --final'],
  'alert-resolution': ['scan.mjs" act', 'tools/hooks/guard.mjs'],
  housekeeping: ['prune.mjs apply', 'compress.mjs apply'],
  cron: ['validateJob', 'tools/cron/runner.mjs'],
};

for (const [pb, mechanisms] of Object.entries(SKILLS)) {
  test(`${pb}: the description says what it produces, when to use it and the neighbour that takes a near miss`, T, () => {
    const head = /^---\r?\n([\s\S]*?)\r?\n---/.exec(skill(pb))?.[1] ?? '';
    assert.match(head, new RegExp(`^name: ${pb}$`, 'm'));
    assert.match(head, /Use when/);
    assert.match(head, /Do not use when/);
  });

  test(`${pb}: the contract comes first, in order, with Know-how and an Example after it`, T, () => {
    const heads = skill(pb).split(/\r?\n/).filter((l) => /^## /.test(l)).map((l) => l.slice(3).trim());
    const at = (h) => heads.indexOf(h);
    if (LEAN.has(pb)) {
      for (const h of ['Done when', 'Specific boundaries', 'Gotchas', 'Default flow', 'Know-how', 'Example']) assert.ok(at(h) >= 0, `${pb}: ## ${h}`);
      assert.ok(at('Done when') < at('Specific boundaries') && at('Specific boundaries') < at('Gotchas') && at('Gotchas') < at('Default flow'), `${pb}: contract order`);
      assert.ok(skill(pb).includes('shared/review-contract.md'), `${pb}: names the review contract`);
      return;
    }
    for (const h of ['Done when', 'Hard limits', 'Gotchas', 'Stops', 'Know-how', 'Example']) assert.ok(at(h) >= 0, `${pb}: ## ${h}`);
    assert.ok(at('Done when') < at('Hard limits') && at('Hard limits') < at('Gotchas') && at('Gotchas') < at('Stops'), `${pb}: contract order`);
    assert.match(skill(pb), /\*\*Goal\.\*\*/);
  });

  test(`${pb}: each hard limit's mechanism is named, and every Know-how read exists`, T, () => {
    const limits = section(skill(pb), LEAN.has(pb) ? 'Specific boundaries' : 'Hard limits');
    for (const m of mechanisms) assert.ok(limits.includes(m), `${pb}: ${m}`);
    for (const r of knowHowRows(skill(pb))?.[0].reads ?? []) {
      const file = r.rel.startsWith('shared/') ? path.join(CORE, 'playbooks', '_shared', r.rel.slice(7)) : path.join(CORE, 'playbooks', pb, r.rel);
      assert.ok(fs.existsSync(file), `${pb}: ${r.rel}`);
    }
    assert.ok(!fs.existsSync(path.join(CORE, 'playbooks', pb, 'references', 'phases')), `${pb}: no phase files`);
  });
}

test('the owner-run playbooks keep one standing stop and ignore --hyper; the audits keep their sheets', T, () => {
  for (const pb of ['alert-resolution', 'housekeeping', 'cron']) assert.match(section(skill(pb), 'Stops'), /ignores `--hyper`/, pb);
  for (const pb of ['doc-audit', 'run-audit']) assert.match(section(skill(pb), 'Default flow'), /G3\.1/, pb);
  assert.match(section(skill('run-audit'), 'Default flow'), /first read/i);
});

test('the cockpit draws the audits\' lanes and finds each gate the ledger records in its lane', T, () => {
  const phases = phasesOf(CORE);
  // plan 103: one lane per item of the Default flow; G3.1 and G5.1 (the gates progress.mjs reads) are named in the flow items
  assert.deepEqual(phases['doc-audit'].lanes.map((l) => l.key), ['P1', 'P2', 'P3', 'P4', 'P5', 'P6', 'P7']);
  assert.match(section(skill('doc-audit'), 'Default flow'), /\(G5\.1\)/);
  assert.deepEqual(phases['run-audit'].lanes.map((l) => l.key), ['P1', 'P2', 'P3', 'P4', 'P5']);
});

test('housekeeping keeps its proof order, its protected list and every candidate class', T, () => {
  const text = skill('housekeeping');
  assert.ok(text.indexOf('**Map (read-only).**') < text.indexOf('**Snapshot and health.**') && text.indexOf('**Snapshot and health.**') < text.indexOf('**Clean**'));
  assert.match(text, /## Protected: never a candidate/);
  for (const n of [2, 4, 5, 6, 7, 8, 9, 10]) assert.match(text, new RegExp(`^\\| C${n} \\|`, 'm'), `C${n}`);
});
