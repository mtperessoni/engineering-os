// Plan 085 S2b: a skill declares what it reads either in a "Read on entry" phase table (the older playbooks) or in the
// Know-how lines of the target shape ("Read X when ..."). Both forms are read by tools/playbooks/phase.mjs and by the
// load report of budget.test.mjs; a skill with neither still declares nothing. Offline.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { readsTable, phaseTable } from './phase.mjs';

const T = { timeout: 15000 };
const PHASE = path.join(import.meta.dirname, 'phase.mjs');

const TABLE = '# t\n\n| Phase | Gate | Read on entry |\n|---|---|---|\n| S0 Scope | G2 | `shared/a.md` (start), `shared/b.md §2` |\n| P1 Do | | `references/c.md` |\n';
const KNOW = [
  '# k', '', '## Goal', 'x', '',
  '## Know-how',
  '- Read `references/reproduction.md` when you plan the first attempt, and again when an attempt is not red.',
  '- Read `shared/ac-verify.md` and `shared/design-parity.md §3` when you map criteria to tests.',
  '- Read `assets/go-ahead.md` or `assets/ship.md` when you draft that sheet, and `shared/outward.md` before the first push.',
  '- Run `ledger.mjs --help` before the first ledger line; read `shared/exceptions.md` when the environment is down.',
  '- Keep `references/plain.md` in mind.', // names a path, no condition: not a declared read
  '', '## Example', 'Read `shared/not-here.md` when you are in the example.', '',
].join('\n');

test('the Read on entry table is still read as it was', T, () => {
  const rows = readsTable(TABLE);
  assert.deepEqual(rows.map((r) => r.id), ['S0', 'P1']);
  assert.deepEqual(rows[0].reads.map((r) => [r.rel, r.section]), [['shared/a.md', null], ['shared/b.md', '2']]);
  assert.deepEqual(readsTable(TABLE), phaseTable(TABLE));
});

test('Know-how lines that name a path with a condition declare the reads; a bare path or another section does not', T, () => {
  const rows = readsTable(KNOW);
  assert.equal(rows.length, 1);
  assert.equal(rows[0].id, 'know-how');
  assert.deepEqual(rows[0].reads.map((r) => [r.rel, r.section]), [
    ['references/reproduction.md', null], ['shared/ac-verify.md', null], ['shared/design-parity.md', '3'],
    ['assets/go-ahead.md', null], ['assets/ship.md', null], ['shared/outward.md', null], ['shared/exceptions.md', null],
  ]);
});

// Plan 085 S3: a path with a binding placeholder (`shared/host-<pr_host>.md`) names a file the run picks at run time; it is
// no declared read, since no tool can print or measure it.
test('a Know-how path with a placeholder declares nothing; the real paths on its line still do', T, () => {
  const rows = readsTable('# p\n\n## Know-how\n- Read `shared/host-<pr_host>.md` and `shared/outward.md` before the first PR-host call; `shared/x-{name}.md` when asked.\n');
  assert.deepEqual(rows[0].reads.map((r) => r.rel), ['shared/outward.md']);
});

test('a skill with neither form declares no reads', T, () => {
  assert.equal(readsTable('# x\n\nNo table, no know-how.\n'), null);
  assert.equal(readsTable('# x\n\n## Know-how\n- Keep `references/plain.md` in mind.\n'), null);
  assert.equal(readsTable('# x\n\n## Know-how\n- Nothing to read.\n'), null);
});

test('phase.mjs prints the reads of a Know-how skill, and names the valid ids when the id is unknown', T, () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'eos-knowhow-'));
  try {
    const dir = path.join(root, 'playbooks', 'demo'); fs.mkdirSync(path.join(dir, 'references'), { recursive: true }); fs.mkdirSync(path.join(root, 'playbooks', '_shared'), { recursive: true });
    fs.writeFileSync(path.join(dir, 'SKILL.md'), '---\nname: demo\ndescription: x\n---\n# demo\n\n## Know-how\n- Read `references/r.md` when you start.\n');
    fs.writeFileSync(path.join(dir, 'references', 'r.md'), '# R\nbody of r\n');
    const ok = spawnSync(process.execPath, [PHASE, dir, 'know-how'], { encoding: 'utf8', windowsHide: true });
    assert.equal(ok.status, 0, ok.stderr);
    assert.match(ok.stdout, /^- references\/r\.md: Read `references\/r\.md` when you start\./m, 'the list: path and condition');
    assert.doesNotMatch(ok.stdout, /body of r/, 'never the contents (plan 085: conditional loading)');
    const one = spawnSync(process.execPath, [PHASE, dir, 'references/r.md'], { encoding: 'utf8', windowsHide: true });
    assert.equal(one.status, 0, one.stderr);
    assert.match(one.stdout, /=== references\/r\.md ===\n# R\nbody of r/, 'a listed path prints that one file');
    const bad = spawnSync(process.execPath, [PHASE, dir, 'P9'], { encoding: 'utf8', windowsHide: true });
    assert.equal(bad.status, 2);
    assert.match(bad.stderr, /valid: know-how, or one of its paths: references\/r\.md/);
  } finally { fs.rmSync(root, { recursive: true, force: true }); }
});

test('phase.mjs --help exits 0 and prints its usage, the forms of declared reads included', T, () => {
  const r = spawnSync(process.execPath, [PHASE, '--help'], { encoding: 'utf8', windowsHide: true });
  assert.equal(r.status, 0, r.stderr);
  assert.match(r.stdout, /usage: phase\.mjs <playbook dir or name> <phase id>/);
  assert.match(r.stdout, /Read on entry/);
  assert.match(r.stdout, /Know-how/);
  assert.match(r.stdout, /know-how/);
});

// Plan 085 S2b review round 2: a Know-how line can name a file the run writes (`evidence/G1.md`); only the skill's own
// references and assets and the shared files are reads, so a run output is never listed or measured as one.
test('a Know-how path outside references/, assets/ and shared/ is a run file, not a read', T, () => {
  const rows = readsTable('# p\n\n## Know-how\n- Read `references/evidence-records.md` when writing `evidence/G1.md` or `evidence/final.md`.\n');
  assert.deepEqual(rows[0].reads.map((r) => r.rel), ['references/evidence-records.md']);
});
