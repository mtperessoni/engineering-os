// Plan 075 slice 7: `ledger.mjs validate` prints the DoD H rows the ledger decides.
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { dodRows } from './ledger.mjs';

const T = { timeout: 20000 };
const made = [];
after(() => made.forEach((d) => fs.rmSync(d, { recursive: true, force: true })));
const runDir = () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'eos-dod-')); made.push(root);
  const d = path.join(root, 'bug-resolution-r1'); fs.mkdirSync(d); return d;
};
const put = (run, rel, text) => fs.writeFileSync(path.join(run, rel), text);
const lines = (run, ls) => put(run, 'ledger.jsonl', ls.map((l) => JSON.stringify({ ts: '2026-12-07T10:00:00Z', ...l })).join('\n') + '\n');
const CLI = path.join(import.meta.dirname, 'ledger.mjs');

test('the H rows of a clean run equal the hand-written table', T, () => {
  const run = runDir();
  put(run, 'state.yaml', 'playbook: bug-resolution\nrun: r1\nstatus: open\nnext: G-LEARN\n');
  put(run, 'intake.md', '# intake\n'); put(run, 'report.md', '# report\n\n- Outcome: done (confirmed, E-S1)\n');
  lines(run, [
    { kind: 'evidence', id: 'E-S1', claim: 'c', status: 'confirmed', artifact: 'report.md' },
    { kind: 'process', command: 'npm run dev', event: 'started', pid: 41 }, { kind: 'process', command: 'npm run dev', event: 'stopped', pid: 41 },
  ]);
  assert.deepEqual(dodRows(run), [
    '| H-1 | No process of the ledger left running (processes only: containers, temporary files and worktrees are not checked here) | validate (ledger.jsonl) | yes |',
    '| H-2 | Every outward action had the owner\'s answer | validate (ledger.jsonl) | yes |',
    '| H-3 | Every fact line carries its label | validate (ledger.jsonl) | yes |',
    '| H-4 | Every check ran at the commit the report names | the run\'s judgement | not derived |',
    '| H-5 | next is G-LEARN; intake.md and report.md exist | validate (ledger.jsonl) | yes |',
  ]);
});

test('a process still up, an unlabelled fact line, a missing report or another next make their row no, with the first reason', T, () => {
  const run = runDir();
  put(run, 'state.yaml', 'playbook: bug-resolution\nrun: r1\nstatus: open\nnext: S12\n');
  put(run, 'intake.md', '# intake\n'); put(run, 'final-message.md', '- Outcome: the cart keeps its rows\n');
  lines(run, [{ kind: 'process', command: 'npm run dev', event: 'started', pid: 41 }]);
  const rows = dodRows(run);
  assert.match(rows[0], /\| no: pid 41 still up \|$/);
  assert.match(rows[2], /\| no: /);
  assert.match(rows[4], /\| no: next is S12 \(\+1\) \|$/);
});

test('validate prints the rows after a valid run', T, () => {
  const run = runDir();
  put(run, 'state.yaml', 'playbook: bug-resolution\nsubject: K-1\nrun: r1\nprevious: ~\nstatus: active\nnext: G-LEARN\nstarted: "2026-12-07T10:00:00Z"\nelapsed_min: 1\nstop_at_min: ~\nroute: ~\nrepos: {}\nhandoff: {}\n');
  put(run, 'ledger.jsonl', '');
  const r = spawnSync(process.execPath, [CLI, 'validate', run], { encoding: 'utf8', windowsHide: true, timeout: 15000 });
  assert.match(r.stdout, /DoD H rows/, r.stderr);
  assert.match(r.stdout, /\| H-1 \| No process of the ledger left running \(processes only[^|]*\| validate \(ledger\.jsonl\) \| yes \|/);
});

test('validate says the H rows are read from its output, not pasted into report.md (dod.md section 2)', { timeout: 20000 }, () => {
  const src = fs.readFileSync(path.join(import.meta.dirname, 'ledger.mjs'), 'utf8');
  assert.match(src, /DoD H rows \(from the ledger; read here, not copied into report\.md\):/);
  assert.doesNotMatch(src, /paste into report\.md/);
});
