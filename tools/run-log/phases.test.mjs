// Plan 075 slice 7: the ledger's gate times are printed as report.md's phase rows, from the story derivation.
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { phaseRows } from './story.mjs';

const T = { timeout: 20000 };
const at = (m) => new Date(Date.parse('2026-12-07T10:00:00Z') + m * 60000).toISOString();
const ENTRIES = [
  { kind: 'gate', id: 'G1', result: 'pass', ts: at(12), summary: 'Reproduction red 3 of 3' },
  { kind: 'gate', id: 'G2', result: 'waiting', ts: at(20), summary: 'Plan made' },
  { kind: 'gate', id: 'G2', result: 'pass', ts: at(31), summary: 'Plan approved' },
  { kind: 'gate', id: 'G4', result: 'fail', ts: at(50) },
  { kind: 'gate', id: 'G-DOD', result: 'pass', ts: at(60), summary: 'closed' },
];
const TABLE = [
  '| Phase | Minutes | What it produced |', '|---|---|---|',
  '| G1 | 12 | Reproduction red 3 of 3 |', '| G2 | 19 | Plan approved |', '| G4 | 19 | Gate G4 failed |',
];

test('phaseRows: one row per gate (its last line), minutes since the previous gate or the start, closing gates left out', T, () => {
  assert.deepEqual(phaseRows(ENTRIES, '2026-12-07T10:00:00Z'), TABLE);
  assert.deepEqual(phaseRows([], '2026-12-07T10:00:00Z'), []);
});

test('log.mjs phases <run> prints the rows of the run\'s ledger, no Vault needed', T, () => {
  const run = fs.mkdtempSync(path.join(os.tmpdir(), 'eos-phases-'));
  after(() => fs.rmSync(run, { recursive: true, force: true }));
  fs.writeFileSync(path.join(run, 'state.yaml'), 'playbook: bug-resolution\nstarted: "2026-12-07T10:00:00Z"\n');
  fs.writeFileSync(path.join(run, 'ledger.jsonl'), ENTRIES.map((e) => JSON.stringify(e)).join('\n') + '\n');
  const r = spawnSync(process.execPath, [path.join(import.meta.dirname, 'log.mjs'), 'phases', run], { encoding: 'utf8', windowsHide: true, timeout: 15000, env: { ...process.env, EOS_VAULT: '' } });
  assert.equal(r.status, 0, r.stderr);
  assert.equal(r.stdout.trim().split('\n').join('\n'), TABLE.join('\n'));
});
