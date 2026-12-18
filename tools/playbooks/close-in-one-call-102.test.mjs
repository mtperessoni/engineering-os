// Plan 102 item 1: the playbooks on the shared Finish path close with `ledger.mjs close`, in at most one batch, with no gate
// at Finish, no mandatory Finish snapshot and no closer subagent required. Offline, read-only.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const T = { timeout: 10000 };
const CORE = path.resolve(import.meta.dirname, '..', '..');
const P = path.join(CORE, 'playbooks');
const read = (...rel) => fs.readFileSync(path.join(P, ...rel), 'utf8');
const walk = (dir) => fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(path.join(dir, e.name)) : e.name.endsWith('.md') ? [path.join(dir, e.name)] : []));
const FOLDERS = ['pr-review', 'alert-resolution', 'doc-audit', 'run-audit'];

test('Finish closes with ledger.mjs close and writes no G-DOD, G-LEARN or Finish snapshot line', T, () => {
  const dod = read('_shared', 'dod.md');
  assert.match(dod, /ledger\.mjs" close <run> <done\|partial\|abandoned> --final <file>/);
  assert.match(dod, /no gate line is written at Finish/);
  assert.doesNotMatch(dod, /append the \*\*G-DOD\*\* line|append `E-Finish-snap`/);
  assert.match(read('_shared', 'closer-brief.md'), /\(optional, plan 102\)/);
  assert.match(read('_shared', 'closer-brief.md'), /ledger\.mjs" close/);
  assert.match(read('_shared', 'run-records.md'), /Per owner stop[^\n]*ledger.mjs"? close/);
});

test('the four playbooks that use the shared Finish never close a run by hand', T, () => {
  for (const d of FOLDERS) for (const f of walk(path.join(P, d))) {
    const text = fs.readFileSync(f, 'utf8');
    const rel = path.relative(CORE, f);
    assert.doesNotMatch(text, /value of `E-Finish-snap`/, `${rel}: a mandatory Finish snapshot`);
    assert.doesNotMatch(text, /G-DOD|G-LEARN/, `${rel}: a Finish gate`);
    assert.doesNotMatch(text, /`next: END`[^\n]*written before the status|set `status:` and `next: END`/, `${rel}: closes by hand`);
  }
  assert.match(read('pr-review', 'references', 'finding-and-refuting.md'), /ledger.mjs"? close <run> partial --final/);
  assert.match(read('alert-resolution', 'references', 'stale-runs.md'), /ledger.mjs"? close <run> abandoned --final/);
  assert.match(read('doc-audit', 'SKILL.md'), /ledger.mjs"? close/);
  assert.match(read('run-audit', 'SKILL.md'), /ledger.mjs"? close/);
});
