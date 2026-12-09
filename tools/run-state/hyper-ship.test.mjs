// Plan 076 slice 2 (audit F-46, F-47): under hyper mode no playbook pushes or opens a PR, draft included, while an
// acceptance row of verification/ac-matrix.md is not confirmed at the shipping SHA or a design row is open or missing.
// The mode's yes covers the push and the PR only when the proof bars hold (shared/hyper.md §3, §4). Offline: fake HEADs.
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { hyperShipProblems } from './checks.mjs';

const T = { timeout: 20000 };
const CHECKS = path.join(import.meta.dirname, 'checks.mjs');
const made = [];
after(() => made.forEach((d) => fs.rmSync(d, { recursive: true, force: true })));
const tmp = () => { const d = fs.mkdtempSync(path.join(os.tmpdir(), 'eos-hyper-ship-')); made.push(d); return d; };

const HEAD = 'abc1234def5678901234567890abcdef12345678';
const state = (worktree) => `playbook: bug-resolution
subject: x-1
run: r1
previous: ~
status: active
next: S21
route: M
started: 2026-12-09T10:00:00Z
elapsed_min: 3
stop_at_min: ~
repos:
  fe:
    worktree: ${worktree}
    base: 1111111
handoff: {}
`;
const mode = { kind: 'answer', sheet: 'hyper', item: 'mode', verbatim: 'fix it --hyper', standing: true };
const line = (o) => JSON.stringify(o);

function run({ rows, sha = 'abc1234', intake = '# Intake\n\nAC-1: the total updates.\n', entries = [mode], worktree = 'C:/wt/fe' } = {}) {
  const d = path.join(tmp(), '2026-12-09-bug-resolution-x-1-r1');
  fs.mkdirSync(path.join(d, 'verification'), { recursive: true });
  fs.writeFileSync(path.join(d, 'state.yaml'), state(worktree));
  fs.writeFileSync(path.join(d, 'intake.md'), intake);
  fs.writeFileSync(path.join(d, 'ledger.jsonl'), entries.map(line).join('\n') + '\n');
  if (rows) fs.writeFileSync(path.join(d, 'verification', 'ac-matrix.md'), `# AC matrix: x-1 at fe@${sha}\n\n| ID | Expected | Method | Evidence | Status | D-rows | Note |\n|---|---|---|---|---|---|---|\n${rows.join('\n')}\n`);
  return d;
}
// The record checks below run with the proof faked clean; the proof itself is proof.test.mjs's.
const opts = { headOf: () => HEAD, proof: () => ({ problems: [] }) };
const AC1 = '| AC-1 | the total updates | regression 5/5 | E-AC-1 | confirmed | | |';

test('hyper ship: every AC row confirmed at the tree\'s HEAD and no design source passes', T, () => {
  assert.deepEqual(hyperShipProblems(run({ rows: [AC1] }), opts), []);
});

test('hyper ship: no AC matrix is a refusal, never a pass', T, () => {
  assert.match(hyperShipProblems(run(), opts).join('\n'), /verification\/ac-matrix\.md is missing/);
});

test('hyper ship: a probable or manual-check-pending AC row refuses the push and the PR, draft included', T, () => {
  const p = hyperShipProblems(run({ rows: [AC1, '| AC-2 | x | unit + manual check | E-AC-2 | probable: manual check pending | | |', '| AC-r1 | adjacent | e2e | E-AC-r1 | probable | | proxy |'] }), opts).join('\n');
  assert.match(p, /AC-2 is "probable: manual check pending", not confirmed/);
  assert.match(p, /AC-r1 is "probable", not confirmed/);
});

test('hyper ship: a matrix proven at another commit than the tree\'s HEAD refuses', T, () => {
  assert.match(hyperShipProblems(run({ rows: [AC1], sha: '9999999' }), opts).join('\n'), /fe@9999999.*HEAD is abc1234def56/);
  assert.match(hyperShipProblems(run({ rows: [AC1], sha: '' }), opts).join('\n'), /names no commit for fe/);
});

test('hyper ship: a design link in the intake with no design row refuses; an open design row refuses', T, () => {
  const intake = '# Intake\n\n## Design\n\n- https://design.example/file/abc?node-id=1-2 (checkout screen)\n';
  assert.match(hyperShipProblems(run({ rows: [AC1], intake }), opts).join('\n'), /design source.*no design row/);
  const open = hyperShipProblems(run({ rows: [AC1, '| D-1 | button radius 8 | parity spec | E-D-1 | differs | D-1 | 4 rendered |'], intake }), opts).join('\n');
  assert.match(open, /design row D-1 is "differs"/);
  assert.deepEqual(hyperShipProblems(run({ rows: [AC1, '| D-1 | button radius 8 | parity spec | E-D-1 | confirmed | D-1 | |'], intake }), opts), []);
});

test('hyper ship: a design deviation passes only on the owner\'s answer, never on an assumed or hyper line', T, () => {
  const dev = '| D-4 | spacing 16 | none | answer ship/5 | deviation | D-4 | 12 rendered |';
  const assumed = { kind: 'answer', sheet: 'ship', item: '5', verbatim: 'fix it --hyper', standing: true, assumed: true, option: 'B' };
  assert.match(hyperShipProblems(run({ rows: [AC1, dev], entries: [mode, assumed] }), opts).join('\n'), /design row D-4 is "deviation" with no owner answer/);
  const owner = { kind: 'answer', sheet: 'ship', item: '5', verbatim: '5B', option: 'B' };
  assert.deepEqual(hyperShipProblems(run({ rows: [AC1, dev], entries: [mode, owner] }), opts), []);
});

test('checks.mjs outward: a hyper push or PR exits 1 while an AC row is not confirmed; outside hyper the owner answer decides', T, () => {
  const cli = (d, ...a) => spawnSync(process.execPath, [CHECKS, 'outward', d, ...a], { encoding: 'utf8' });
  const d = run({ rows: [AC1, '| AC-2 | x | read | E-AC-2 | probable | | |'] });
  for (const action of ['push', 'pr', 'pr-draft']) {
    const r = cli(d, '--action', action);
    assert.equal(r.status, 1, `${action}: ${r.stdout}${r.stderr}`);
    assert.match(r.stdout, /AC-2 is "probable", not confirmed/);
  }
  assert.equal(cli(d, '--action', 'push', '--answer', 'hyper/mode').status, 1, 'naming the mode line as the answer is no way around the check');
  const answered = run({ rows: [AC1, '| AC-2 | x | read | E-AC-2 | probable | | |'], entries: [{ kind: 'answer', sheet: 'ship', item: '1', verbatim: '1A', option: 'A' }] });
  assert.equal(cli(answered, '--action', 'push', '--answer', 'ship/1').status, 0, 'the owner may ship a probable row at the ship sheet');
});

// Plan 076 final review F2: the hyper ship check grades the proof itself, not only the records the agent wrote; a proof
// gate passed with `open` waits for the owner; and only a ship-sheet answer of the owner lifts the check.
test('hyper ship: a failing proof or a proof gate passed with open refuses the push and the PR', T, () => {
  const failing = { headOf: () => HEAD, proof: () => ({ problems: ['review: no review line'] }) };
  assert.match(hyperShipProblems(run({ rows: [AC1] }), failing).join('\n'), /proof: review: no review line/);
  const gate = { kind: 'gate', id: 'G4', result: 'pass', evidence: 'E-S20', repro_open: 'G1 stays red; owner decides' };
  assert.match(hyperShipProblems(run({ rows: [AC1], entries: [mode, gate] }), opts).join('\n'), /gate G4 passed with open items \(G1 stays red; owner decides\)/);
});

test('checks.mjs outward: an owner answer from another sheet than the ship sheet does not lift the hyper check', T, () => {
  const cli = (d, ...a) => spawnSync(process.execPath, [CHECKS, 'outward', d, ...a], { encoding: 'utf8' });
  const plan = { kind: 'answer', sheet: 'plan', item: '1', verbatim: 'ok', option: 'A' };
  const d = run({ rows: [AC1, '| AC-2 | x | read | E-AC-2 | probable | | |'], entries: [mode, plan] });
  assert.equal(cli(d, '--action', 'push', '--answer', 'plan/1').status, 1);
});
